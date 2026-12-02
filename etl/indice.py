"""
Cálculo del índice de inseguridad y clasificación en semáforo.

Pasos:
1. Tasa por 100.000 habitantes de cada delito.
2. Suavizado bayesiano: los municipios pequeños se acercan al promedio nacional.
3. Cada tasa se divide por la tasa nacional  -> "veces el promedio nacional".
   Así un delito muy frecuente (hurto) no aplasta a uno grave (homicidio).
4. Índice = promedio ponderado de esas razones.  1.0 = promedio de Colombia.
5. Semáforo por umbrales del índice + reglas absolutas que fuerzan rojo.
"""
from __future__ import annotations

import pandas as pd

from . import config

VERDE, AMARILLO, ROJO = "verde", "amarillo", "rojo"


def calcular(base: pd.DataFrame) -> pd.DataFrame:
    """`base` debe tener: cod_muni, poblacion y una columna casos_<delito> por delito."""
    df = base.copy()
    poblacion_total = df["poblacion"].sum()
    k = config.POBLACION_PRIOR
    suma_pesos = sum(d["peso"] for d in config.DELITOS.values())

    df["indice"] = 0.0
    for clave, d in config.DELITOS.items():
        casos = df[f"casos_{clave}"]
        tasa_nac = casos.sum() / poblacion_total * 100_000
        df[f"tasa_{clave}"] = casos / df["poblacion"] * 100_000
        df[f"tasa_suav_{clave}"] = (casos + k * tasa_nac / 100_000) / (df["poblacion"] + k) * 100_000
        df[f"razon_{clave}"] = df[f"tasa_suav_{clave}"] / tasa_nac
        df["indice"] += d["peso"] * df[f"razon_{clave}"]
    df["indice"] /= suma_pesos

    df["nivel"] = VERDE
    df.loc[df["indice"] >= config.UMBRAL_AMARILLO, "nivel"] = AMARILLO
    df.loc[df["indice"] >= config.UMBRAL_ROJO, "nivel"] = ROJO

    # Regla absoluta, fácil de explicar: "aquí la tasa de homicidio es muy alta"
    regla_hom = df["tasa_suav_homicidio"] >= config.REGLA_ROJO_TASA_HOMICIDIO
    df.loc[regla_hom, "nivel"] = ROJO

    def razones(fila) -> list[str]:
        r = []
        if fila["indice"] >= config.UMBRAL_ROJO:
            r.append("indice_alto")
        elif fila["indice"] >= config.UMBRAL_AMARILLO:
            r.append("indice_medio")
        if fila["tasa_suav_homicidio"] >= config.REGLA_ROJO_TASA_HOMICIDIO:
            r.append("homicidio_alto")
        return r

    df["razones"] = df.apply(razones, axis=1)
    df["percentil"] = df["indice"].rank(pct=True)
    df["baja_confianza"] = df["poblacion"] < config.POBLACION_BAJA_CONFIANZA
    return df
