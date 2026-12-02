"""
Pipeline completo:  python -m etl.main

1. Detecta el último mes completo con datos.
2. Descarga delitos (últimos 12 meses), población y coordenadas.
3. Calcula el índice y el semáforo.
4. Escribe web/data/municipios.json (lo que consume la app) y un CSV de auditoría.
"""
from __future__ import annotations

import json
from calendar import monthrange
from datetime import date, datetime, timezone

from dotenv import load_dotenv

load_dotenv()  # carga SOCRATA_APP_TOKEN del archivo .env, si existe

from . import config, fuentes, indice  # noqa: E402


def ventana_analisis() -> tuple[date, date]:
    """Últimos N meses completos, tomando el dataset de homicidios como referencia."""
    ultima = fuentes.ultima_fecha(config.DELITOS["homicidio"]["id"])
    fin_mes = monthrange(ultima.year, ultima.month)[1]
    if ultima.day < fin_mes - 2:  # mes incompleto -> usar el mes anterior
        y, m = (ultima.year, ultima.month - 1) if ultima.month > 1 else (ultima.year - 1, 12)
    else:
        y, m = ultima.year, ultima.month
    hasta = date(y, m, monthrange(y, m)[1])
    m_ini = m - config.MESES_VENTANA + 1
    y_ini = y
    while m_ini <= 0:
        m_ini += 12
        y_ini -= 1
    return date(y_ini, m_ini, 1), hasta


def main() -> None:
    desde, hasta = ventana_analisis()
    print(f"Ventana de análisis: {desde} a {hasta}")

    print("Descargando coordenadas (DIVIPOLA)...")
    base = fuentes.coordenadas_municipios()
    print(f"  {len(base)} municipios con coordenadas")

    print(f"Cargando población DANE {hasta.year}...")
    pob = fuentes.poblacion_municipal(hasta.year)
    base = base.merge(pob, on="cod_muni", how="inner")
    print(f"  {len(base)} municipios con población")

    for clave, d in config.DELITOS.items():
        print(f"Descargando {d['nombre']} ({d['id']})...")
        casos = fuentes.delitos_por_municipio(d["id"], desde, hasta)
        sin_cruce = casos[~casos["cod_muni"].isin(base["cod_muni"])]["casos"].sum()
        print(f"  {casos['casos'].sum():,} casos | {sin_cruce:,} sin municipio válido")
        base = base.merge(casos.rename(columns={"casos": f"casos_{clave}"}),
                          on="cod_muni", how="left")
        base[f"casos_{clave}"] = base[f"casos_{clave}"].fillna(0).astype(int)

    resultado = indice.calcular(base)

    # --- CSV completo para auditar los números ---
    config.DIR_PROCESSED.mkdir(parents=True, exist_ok=True)
    csv = config.DIR_PROCESSED / f"indice_municipios_{hasta:%Y%m}.csv"
    resultado.sort_values("indice", ascending=False).to_csv(csv, index=False, encoding="utf-8-sig")

    # --- JSON liviano para la app ---
    municipios = []
    for _, f in resultado.iterrows():
        municipios.append({
            "cod": f["cod_muni"],
            "nombre": f["municipio"],
            "depto": f["departamento"],
            "lat": round(float(f["lat"]), 5),
            "lon": round(float(f["lon"]), 5),
            "poblacion": int(f["poblacion"]),
            "nivel": f["nivel"],
            "indice": round(float(f["indice"]), 2),
            "percentil": round(float(f["percentil"]) * 100, 1),
            "razones": f["razones"],
            "baja_confianza": bool(f["baja_confianza"]),
            "casos": {k: int(f[f"casos_{k}"]) for k in config.DELITOS},
            "tasas": {k: round(float(f[f"tasa_{k}"]), 1) for k in config.DELITOS},
        })

    salida = {
        "meta": {
            "generado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "periodo": {"desde": desde.isoformat(), "hasta": hasta.isoformat()},
            "delitos": {k: {"nombre": d["nombre"], "peso": d["peso"], "fuente": d["url_info"]}
                        for k, d in config.DELITOS.items()},
            "umbrales": {
                "indice_amarillo": config.UMBRAL_AMARILLO,
                "indice_rojo": config.UMBRAL_ROJO,
                "tasa_homicidio_rojo": config.REGLA_ROJO_TASA_HOMICIDIO,
            },
            "tasas_nacionales": {
                k: round(resultado[f"casos_{k}"].sum() / resultado["poblacion"].sum() * 100_000, 1)
                for k in config.DELITOS
            },
            "fuentes": [
                "Policía Nacional / MinDefensa vía datos.gov.co (SIEDCO)",
                "DANE - Proyecciones de población municipal 2020-2035",
                "MinTIC - DIVIPOLA georreferenciado (kqut-4h4r)",
            ],
        },
        "municipios": municipios,
    }
    config.SALIDA_WEB.parent.mkdir(parents=True, exist_ok=True)
    config.SALIDA_WEB.write_text(json.dumps(salida, ensure_ascii=False, allow_nan=False), encoding="utf-8")

    conteo = resultado["nivel"].value_counts().to_dict()
    print(f"\nListo. Semáforo: {conteo}")
    print(f"  App:       {config.SALIDA_WEB}")
    print(f"  Auditoría: {csv}")


if __name__ == "__main__":
    main()
