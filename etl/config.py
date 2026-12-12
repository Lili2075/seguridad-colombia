"""
Configuración central del ETL.

Todo lo que define "qué tan inseguro" es un municipio está aquí, para que la
metodología sea transparente y se pueda ajustar sin tocar el resto del código.
"""
from pathlib import Path

# --- Rutas -----------------------------------------------------------------
RAIZ = Path(__file__).resolve().parent.parent
DIR_RAW = RAIZ / "data" / "raw"            # descargas originales (caché)
DIR_PROCESSED = RAIZ / "data" / "processed"  # resultados intermedios (CSV)
SALIDA_WEB = RAIZ / "web" / "data" / "municipios.json"

# --- API de datos abiertos (Socrata / SODA) ------------------------------------
# Portal oficial: https://www.datos.gov.co
SOCRATA_BASE = "https://www.datos.gov.co/resource"

# Delitos publicados por el Ministerio de Defensa / Policía Nacional (SIEDCO).
# Cada entrada: id del dataset, peso en el índice, filtro SoQL opcional.
#
# Pesos: reflejan la gravedad del delito para un visitante.
#   - homicidio y secuestro: riesgo para la vida  -> peso alto
#   - lesiones personales: violencia física        -> peso medio
#   - hurto a personas: el riesgo más frecuente para turistas -> peso base
DELITOS = {
    "homicidio": {
        "id": "m8fd-ahd9",
        "nombre": "Homicidio",
        "peso": 10.0,
        "url_info": "https://www.datos.gov.co/d/m8fd-ahd9",
    },
    "secuestro": {
        "id": "d7zw-hpf4",
        "nombre": "Secuestro",
        "peso": 4.0,  # poco frecuente: pesa menos para no amplificar 1 solo caso
        "url_info": "https://www.datos.gov.co/d/d7zw-hpf4",
    },
    "lesiones": {
        "id": "jr6v-i33g",
        "nombre": "Lesiones personales",
        "peso": 2.0,
        "url_info": "https://www.datos.gov.co/d/jr6v-i33g",
    },
    "hurto_personas": {
        "id": "4rxi-8m8d",
        "nombre": "Hurto a personas",
        "peso": 3.0,  # el delito que más sufren los turistas
        "url_info": "https://www.datos.gov.co/d/4rxi-8m8d",
    },
}

# Ubicación de cada municipio en el mapa:
# - Principal: cabecera municipal (el casco urbano) del DIVIPOLA del DANE (xaxy-8nri),
#   tipo_centro_poblado 'CM' (cabecera) o 'ANM' (área no municipalizada).
# - Respaldo: kqut-4h4r (MinTIC). Sus coordenadas son el centro del territorio, que en
#   municipios grandes queda lejos del pueblo (Leticia ~75 km); solo se usa si falta la cabecera.
DATASET_CABECERAS = "xaxy-8nri"
DATASET_COORDENADAS = "kqut-4h4r"

# Proyecciones de población municipal del DANE (post COVID-19, 2020-2035).
URL_POBLACION_DANE = (
    "https://www.dane.gov.co/files/censo2018/proyecciones-de-poblacion/"
    "Municipal/DCD-area-proypoblacion-Mun-2020-2035-ActPostCOVID-19.xlsx"
)

# --- Metodología ------------------------------------------------------------------
# Ventana de análisis: últimos N meses completos con datos.
MESES_VENTANA = 12

# Suavizado bayesiano: los municipios muy pequeños tienen tasas que saltan mucho
# (1 homicidio en 2.000 habitantes = 50 por 100 mil). Se "encoge" la tasa hacia
# el promedio nacional como si el municipio tuviera esta población extra.
POBLACION_PRIOR = 20_000

# El índice se expresa en "veces el promedio nacional" (1.0 = promedio de Colombia).
UMBRAL_AMARILLO = 0.75  # desde 75 % del promedio nacional -> amarillo
UMBRAL_ROJO = 1.50      # 50 % o más por encima del promedio -> rojo

# Regla absoluta que fuerza ROJO aunque el índice no lo haga.
# 40 homicidios por 100 mil: ~1,5 veces el promedio nacional (~26)
# y 4 veces el umbral de 10 por 100 mil que la OMS considera "epidémico".
REGLA_ROJO_TASA_HOMICIDIO = 40.0

# Municipios con menos población que esto se marcan como "baja confianza".
POBLACION_BAJA_CONFIANZA = 10_000
