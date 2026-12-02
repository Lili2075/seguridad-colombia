"""
Detalle por zona dentro de las ciudades (función de Tranqui Plus).

Ejecutar:  python -m etl.ciudades

Bogotá: delitos por localidad de la Secretaría de Seguridad (OAIEE, datos del año en
curso) + población por localidad de la Secretaría de Planeación. Se calcula el mismo
índice que a nivel nacional, pero comparando cada localidad con el promedio de Bogotá.

Medellín: los datos abiertos por barrio (MEData) solo llegan hasta noviembre de 2023,
así que no se publican hasta conseguir datos actualizados (ver README).
"""
from __future__ import annotations

import csv
import io
import json
from collections import defaultdict
from datetime import datetime, timezone

import requests

from . import config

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
    print("Bogotá: descargando localidades y población...")
    datos = bogota()
    (salida / "bogota.json").write_text(json.dumps(datos, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    conteo = defaultdict(int)
    for f in datos["features"]:
        conteo[f["properties"]["nivel"]] += 1
    m = datos["meta"]
    print(f"  {len(datos['features'])} localidades | {dict(conteo)} | {m['anio']}, meses 1 a {m['mes_fin']}")


if __name__ == "__main__":
    main()
