"""
Detalle por zona dentro de las ciudades (función de Tranqui Plus).

Ejecutar:  python -m etl.ciudades

Bogotá: delitos por localidad de la Secretaría de Seguridad (OAIEE, datos del año en
curso) + población por localidad de la Secretaría de Planeación. Se calcula el mismo
índice que a nivel nacional, pero comparando cada localidad con el promedio de Bogotá.

Bucaramanga: delitos por comuna y barrio de la Alcaldía (datos.gov.co x46e-abhz, con hora
del hecho) + proyección de población por comuna (kn95-8dei) + límites de comunas de
OpenStreetMap guardados en data/geo/ (python -m etl.limites_osm). Últimos 12 meses completos.

Medellín: los datos abiertos por barrio (MEData) solo llegan hasta noviembre de 2023,
así que no se publican hasta conseguir datos actualizados (ver README).
"""
from __future__ import annotations

import csv
import io
import json
from collections import defaultdict
import re
from datetime import datetime, timedelta, timezone

import requests

from . import config, fuentes

SESION = requests.Session()
SESION.headers["User-Agent"] = "tranqui-etl/1.0"

BOGOTA_CAPA = "https://oaiee.scj.gov.co/agc/rest/services/Tematicos_Pub/CifrasSCJ/MapServer/0"
BOGOTA_POBLACION = (
    "https://datosabiertos.bogota.gov.co/dataset/85bf790d-84d1-4eda-bd6f-40af62e71d95/"
    "resource/37e58cb3-c870-4608-8c37-ce45db0eb7c1/download/osb_demografia-poblacion-localidad.csv"
)

# Prefijo del campo en la capa de Bogotá -> delito del índice
CAMPOS_BOGOTA = {"homicidio": "CMH", "lesiones": "CMLP", "hurto_personas": "CMHP"}
PESOS = {"homicidio": 10.0, "lesiones": 2.0, "hurto_personas": 3.0}


def _anio_mas_reciente(campos: list[str]) -> int:
    """La capa tiene columnas CMH18CONT ... CMH26CONT: toma el año más alto."""
    anios = [int(c[3:5]) for c in campos if c.startswith("CMH") and c.endswith("CONT") and c[3:5].isdigit()]
    return 2000 + max(anios)


def bogota() -> dict:
    meta = SESION.get(f"{BOGOTA_CAPA}?f=json", timeout=120).json()
    nombres_campos = [f["name"] for f in meta["fields"]]
    anio = _anio_mas_reciente(nombres_campos)
    yy = str(anio)[2:]
    campos = ["CMIULOCAL", "CMNOMLOCAL", "CMMES"] + [f"{p}{yy}CONT" for p in CAMPOS_BOGOTA.values()]

    geo = SESION.get(f"{BOGOTA_CAPA}/query", timeout=180, params={
        "where": "1=1", "outFields": ",".join(campos), "returnGeometry": "true",
        "outSR": "4326", "maxAllowableOffset": "0.0004", "f": "geojson",
    }).json()

    # Población del año de los datos, sumando sexos y edades
    texto = SESION.get(BOGOTA_POBLACION, timeout=300).content.decode("utf-8-sig")
    poblacion: dict[str, int] = defaultdict(int)
    for fila in csv.DictReader(io.StringIO(texto), delimiter=";" if ";" in texto[:300] else ","):
        if fila["ANO"] == str(anio) and fila["CODIGO_LOCALIDAD"] not in ("0", ""):
            poblacion[fila["CODIGO_LOCALIDAD"].zfill(2)] += int(float(fila["POBLACION"]))

    zonas = []
    for f in geo["features"]:
        p = f["properties"]
        cod = str(p["CMIULOCAL"]).zfill(2)
        if cod == "99" or poblacion.get(cod, 0) == 0:
            continue  # "Sin localización"
        casos = {k: int(p.get(f"{pref}{yy}CONT") or 0) for k, pref in CAMPOS_BOGOTA.items()}
        zonas.append({"cod": cod, "nombre": p["CMNOMLOCAL"], "poblacion": poblacion[cod],
                      "casos": casos, "geometry": f["geometry"], "periodo": p.get("CMMES")})

    _clasificar(zonas)
    meses = 10  # la capa publica enero a octubre; se lee del texto del periodo si cambia
    texto_periodo = next((z["periodo"] for z in zonas if z["periodo"]), "") or ""
    if "-" in texto_periodo:
        fin = texto_periodo.split("-")[1][:3].lower()
        orden = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
        if fin in orden:
            meses = orden.index(fin) + 1

    return {
        "type": "FeatureCollection",
        "meta": {
            "ciudad": "Bogotá D.C.",
            "corto": "Bogotá",
            "cod_muni": "11001",
            "unidad": "localidad",
            "anio": anio,
            "mes_fin": meses,  # datos de enero hasta este mes (1-12); la app lo traduce
            "generado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "fuentes": [
                "Secretaría Distrital de Seguridad, Convivencia y Justicia (OAIEE) - Delitos de alto impacto por localidad",
                "Secretaría Distrital de Planeación - Población por localidad",
            ],
            "pesos": PESOS,
        },
        "features": [{
            "type": "Feature",
            "geometry": z["geometry"],
            "properties": {k: z[k] for k in ("cod", "nombre", "poblacion", "casos", "tasas",
                                              "indice", "nivel", "riesgo_principal")},
        } for z in zonas],
    }


# --- Bucaramanga ---
BGA_DELITOS = "x46e-abhz"
BGA_POBLACION = "kn95-8dei"
DELITOS_BGA = {  # delito_solo en la fuente -> delito del índice
    "HOMICIDIO": "homicidio", "FEMINICIDIO": "homicidio",
    "LESIONES PERSONALES": "lesiones", "HURTO PERSONAS": "hurto_personas",
}
HORAS_NOCHE = set(range(18, 24)) | set(range(1, 6))  # 6 p. m. a 6 a. m.; la hora 0 se omite
# porque muchos registros sin hora conocida quedan anotados a las 00:00.


def _num(texto) -> int:
    return int(float(str(texto or "0").replace(",", "")))


def bucaramanga() -> dict:
    hasta = fuentes.ultima_fecha(BGA_DELITOS)
    # Último mes completo: si el dato más reciente no es fin de mes, se recorta al mes anterior
    if (hasta + timedelta(days=1)).day != 1:
        hasta = hasta.replace(day=1) - timedelta(days=1)
    desde = (hasta.replace(day=1) - timedelta(days=330)).replace(day=1)  # 12 meses
    lista = ", ".join(f"'{d}'" for d in DELITOS_BGA)
    donde = (f"fecha_hecho between '{desde.isoformat()}T00:00:00' and '{hasta.isoformat()}T23:59:59' "
             f"and delito_solo in ({lista})")
    total = "sum(cantidad_unica::number) as n"

    casos: dict[str, dict[str, int]] = defaultdict(lambda: {d: 0 for d in PESOS})
    for f in fuentes.socrata(BGA_DELITOS, {"$select": f"num_com, delito_solo, {total}",
                                           "$where": donde, "$group": "num_com, delito_solo"}):
        casos[str(f.get("num_com", "")).zfill(2)][DELITOS_BGA[f["delito_solo"]]] += _num(f["n"])

    noche, con_hora = defaultdict(int), defaultdict(int)
    for f in fuentes.socrata(BGA_DELITOS, {"$select": f"num_com, rango_horario_orden, {total}",
                                           "$where": donde, "$group": "num_com, rango_horario_orden"}):
        hora = _num(f.get("rango_horario_orden"))
        if hora == 0:
            continue
        cod = str(f.get("num_com", "")).zfill(2)
        con_hora[cod] += _num(f["n"])
        if hora in HORAS_NOCHE:
            noche[cod] += _num(f["n"])

    barrios: dict[str, list] = defaultdict(list)
    for f in fuentes.socrata(BGA_DELITOS, {"$select": f"num_com, barrios_hecho, {total}",
                                           "$where": donde, "$group": "num_com, barrios_hecho",
                                           "$order": "n desc"}):
        nombre = (f.get("barrios_hecho") or "").strip()
        cod = str(f.get("num_com", "")).zfill(2)
        if nombre and nombre not in ("NO DISPONIBLE", "BUCARAMANGA") and len(barrios[cod]) < 3:
            barrios[cod].append([nombre.title(), _num(f["n"])])

    # Población: proyección más reciente por comuna ("01. NORTE" -> "01")
    filas = fuentes.socrata(BGA_POBLACION, {"$limit": 5000})
    anio_pob = max(f["a_o"] for f in filas)
    poblacion: dict[str, int] = defaultdict(int)
    for f in filas:
        m = re.match(r"(\d+)\.", f.get("comunas_poligonos", ""))
        if f["a_o"] == anio_pob and m:
            poblacion[m.group(1).zfill(2)] += _num(f.get("personas"))

    limites = json.loads((config.RAIZ / "data" / "geo" / "bucaramanga_comunas.geojson").read_text(encoding="utf-8"))
    zonas = []
    for f in limites["features"]:
        cod = f["properties"]["cod"]
        if not poblacion.get(cod):
            continue
        zonas.append({"cod": cod, "nombre": f["properties"]["nombre"], "poblacion": poblacion[cod],
                      "casos": casos[cod], "geometry": f["geometry"],
                      "noche_pct": round(100 * noche[cod] / con_hora[cod]) if con_hora[cod] >= 30 else None,
                      "barrios_top": barrios[cod]})
    _clasificar(zonas)

    return {
        "type": "FeatureCollection",
        "meta": {
            "ciudad": "Bucaramanga",
            "corto": "Bucaramanga",
            "cod_muni": "68001",
            "unidad": "comuna",
            "periodo": {"desde": desde.isoformat(), "hasta": hasta.isoformat()},
            "generado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "fuentes": [
                "Alcaldía de Bucaramanga - Información delictiva (datos.gov.co)",
                f"Alcaldía de Bucaramanga - Proyección de población por comuna {anio_pob}",
                "Límites de comunas: © colaboradores de OpenStreetMap",
            ],
            "pesos": PESOS,
        },
        "features": [{
            "type": "Feature",
            "geometry": z["geometry"],
            "properties": {k: z[k] for k in ("cod", "nombre", "poblacion", "casos", "tasas", "indice",
                                              "nivel", "riesgo_principal", "noche_pct", "barrios_top")},
        } for z in zonas],
    }


def _clasificar(zonas: list[dict]) -> None:
    """Mismo método del índice nacional, comparando con el promedio de la ciudad."""
    pob_total = sum(z["poblacion"] for z in zonas)
    k = 20_000  # suavizado para localidades pequeñas (La Candelaria ~20 mil hab.)
    tasa_ciudad = {d: sum(z["casos"][d] for z in zonas) / pob_total for d in PESOS}
    for z in zonas:
        razones, tasas = {}, {}
        for d, peso in PESOS.items():
            tasas[d] = round(z["casos"][d] / z["poblacion"] * 100_000, 1)
            suav = (z["casos"][d] + k * tasa_ciudad[d]) / (z["poblacion"] + k)
            razones[d] = suav / tasa_ciudad[d] if tasa_ciudad[d] else 1.0
        z["tasas"] = tasas
        z["indice"] = round(sum(PESOS[d] * razones[d] for d in PESOS) / sum(PESOS.values()), 2)
        z["nivel"] = ("rojo" if z["indice"] >= config.UMBRAL_ROJO
                      else "amarillo" if z["indice"] >= config.UMBRAL_AMARILLO else "verde")
        z["riesgo_principal"] = max(razones, key=razones.get)
        if sum(z["casos"].values()) == 0:  # p. ej. Sumapaz (rural): sin reportes en el año
            z["nivel"], z["riesgo_principal"] = "sin_datos", None


def main() -> None:
    salida = config.RAIZ / "web" / "data" / "ciudades"
    salida.mkdir(parents=True, exist_ok=True)
    for clave, funcion in (("bogota", bogota), ("bucaramanga", bucaramanga)):
        print(f"{clave}: descargando zonas y población...")
        datos = funcion()
        (salida / f"{clave}.json").write_text(json.dumps(datos, ensure_ascii=False, allow_nan=False),
                                              encoding="utf-8")
        conteo = defaultdict(int)
        for f in datos["features"]:
            conteo[f["properties"]["nivel"]] += 1
        print(f"  {len(datos['features'])} zonas | {dict(conteo)}")


if __name__ == "__main__":
    main()
