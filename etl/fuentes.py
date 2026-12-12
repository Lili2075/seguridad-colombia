"""
Descarga de datos desde las fuentes oficiales.

- datos.gov.co (API Socrata/SODA): delitos y coordenadas de municipios.
- DANE: proyecciones de población municipal.
"""
from __future__ import annotations

import os
import time
from datetime import date

import pandas as pd
import requests

from . import config

SESION = requests.Session()
SESION.headers["User-Agent"] = "seguridad-colombia-etl/1.0"

# Un "app token" de Socrata es opcional pero recomendable: sin él la API
# limita el número de peticiones por IP. Se configura en el archivo .env
_token = os.getenv("SOCRATA_APP_TOKEN")
if _token:
    SESION.headers["X-App-Token"] = _token


def socrata(dataset_id: str, params: dict, intentos: int = 4) -> list[dict]:
    """Hace una consulta SoQL a datos.gov.co y devuelve la lista de filas."""
    url = f"{config.SOCRATA_BASE}/{dataset_id}.json"
    params = {"$limit": 50_000, **params}
    for intento in range(1, intentos + 1):
        try:
            r = SESION.get(url, params=params, timeout=120)
            r.raise_for_status()
            return r.json()
        except requests.RequestException as e:
            if intento == intentos:
                raise RuntimeError(f"Fallo consultando {dataset_id}: {e}") from e
            espera = 2 ** intento
            print(f"  ! error ({e}); reintento en {espera}s")
            time.sleep(espera)
    return []


def ultima_fecha(dataset_id: str) -> date:
    fila = socrata(dataset_id, {"$select": "max(fecha_hecho) as ultima"})[0]
    return date.fromisoformat(fila["ultima"][:10])


def delitos_por_municipio(dataset_id: str, desde: date, hasta: date) -> pd.DataFrame:
    """Suma de casos por municipio entre dos fechas (inclusive).

    La agregación se hace en el servidor (GROUP BY), así solo viajan
    ~1.100 filas en lugar de cientos de miles de registros.
    """
    filas = socrata(dataset_id, {
        "$select": "cod_muni, sum(cantidad) as casos",
        "$where": f"fecha_hecho between '{desde.isoformat()}T00:00:00' "
                  f"and '{hasta.isoformat()}T23:59:59'",
        "$group": "cod_muni",
    })
    df = pd.DataFrame(filas, columns=["cod_muni", "casos"])
    df["cod_muni"] = df["cod_muni"].astype(str).str.zfill(5)
    df["casos"] = pd.to_numeric(df["casos"], errors="coerce").fillna(0).astype(int)
    return df


def _numero_coma(serie: pd.Series) -> pd.Series:
    """El DANE publica decimales con coma ("-75,523505")."""
    return pd.to_numeric(serie.astype(str).str.replace(",", ".", regex=False), errors="coerce")


def coordenadas_municipios() -> pd.DataFrame:
    """Ubicación (lat/lon) de la cabecera de cada municipio.

    Nombres y lista de municipios: kqut-4h4r. Coordenadas: cabecera municipal del DANE
    (xaxy-8nri); si un municipio no la tiene, se deja el centro del territorio de kqut-4h4r.
    """
    filas = socrata(config.DATASET_COORDENADAS, {
        "$select": "divipola_municipio, municipio, departamento, "
                   "max(latitud_municipio) as lat, max(longitud_municipio) as lon",
        "$group": "divipola_municipio, municipio, departamento",
    })
    df = pd.DataFrame(filas).rename(columns={"divipola_municipio": "cod_muni"})
    df["cod_muni"] = df["cod_muni"].astype(str).str.zfill(5)
    df["lat"] = pd.to_numeric(df["lat"], errors="coerce")
    df["lon"] = pd.to_numeric(df["lon"], errors="coerce")
    df = df.drop_duplicates("cod_muni")

    cab = pd.DataFrame(socrata(config.DATASET_CABECERAS, {
        "$select": "codigo_municipio, latitud, longitud",
        "$where": "tipo_centro_poblado in ('CM','ANM')",
    }), columns=["codigo_municipio", "latitud", "longitud"])
    cab["cod_muni"] = cab["codigo_municipio"].astype(str).str.zfill(5)
    cab["lat_cab"] = _numero_coma(cab["latitud"])
    cab["lon_cab"] = _numero_coma(cab["longitud"])
    cab = cab.dropna(subset=["lat_cab", "lon_cab"]).drop_duplicates("cod_muni")

    df = df.merge(cab[["cod_muni", "lat_cab", "lon_cab"]], on="cod_muni", how="left")
    usa_cabecera = df["lat_cab"].notna()
    df.loc[usa_cabecera, "lat"] = df.loc[usa_cabecera, "lat_cab"]
    df.loc[usa_cabecera, "lon"] = df.loc[usa_cabecera, "lon_cab"]
    print(f"  {int(usa_cabecera.sum())} en su cabecera (DANE), {int((~usa_cabecera).sum())} con el centro del territorio")
    df = df.dropna(subset=["lat", "lon"])
    return df[["cod_muni", "municipio", "departamento", "lat", "lon"]]


def poblacion_municipal(anio: int) -> pd.DataFrame:
    """Población total proyectada por el DANE para cada municipio y año."""
    config.DIR_RAW.mkdir(parents=True, exist_ok=True)
    archivo = config.DIR_RAW / "dane_poblacion_municipal.xlsx"
    if not archivo.exists():
        print("  descargando proyecciones de población del DANE...")
        r = SESION.get(config.URL_POBLACION_DANE, timeout=300)
        r.raise_for_status()
        archivo.write_bytes(r.content)

    # La fila 9 de la hoja es el encabezado: DP, DPNOM, MPIO, DPMP, AÑO, ÁREA, Población
    df = pd.read_excel(archivo, header=None, skiprows=9, usecols=range(7),
                       dtype={0: str, 2: str})
    df.columns = ["cod_depto", "depto", "cod_muni", "nombre", "anio", "area", "poblacion"]
    df = df[(df["area"] == "Total") & (pd.to_numeric(df["anio"], errors="coerce") == anio)]
    df["cod_muni"] = df["cod_muni"].astype(str).str.zfill(5)
    df = df[["cod_muni", "poblacion"]].astype({"poblacion": int})
    # Algunas áreas no municipalizadas aparecen con población 0: no se puede calcular tasa
    return df[df["poblacion"] > 0]
