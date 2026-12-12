"""Pruebas del cálculo del índice con datos inventados (no necesitan internet).

Ejecutar:  python -m pytest
"""
import pandas as pd

from etl import indice


def _base(filas):
    return pd.DataFrame(filas, columns=[
        "cod_muni", "poblacion",
        "casos_homicidio", "casos_secuestro", "casos_lesiones", "casos_hurto_personas",
    ])


def test_municipio_promedio_queda_en_1():
    # Dos municipios idénticos: ambos son exactamente el promedio nacional.
    df = indice.calcular(_base([
        ["00001", 100_000, 25, 1, 180, 500],
        ["00002", 100_000, 25, 1, 180, 500],
    ]))
    assert df["indice"].round(6).tolist() == [1.0, 1.0]
    assert set(df["nivel"]) == {"amarillo"}


def test_homicidio_alto_fuerza_rojo():
    df = indice.calcular(_base([
        ["00001", 1_000_000, 600, 0, 1000, 3000],   # 60 por 100 mil
        ["00002", 1_000_000, 100, 10, 2000, 6000],
        ["00003", 1_000_000, 100, 10, 2000, 6000],
    ]))
    fila = df.set_index("cod_muni").loc["00001"]
    assert fila["nivel"] == "rojo"
    assert "homicidio_alto" in fila["razones"]


def test_pueblo_pequeno_no_se_dispara_por_un_caso():
    # 1 homicidio en 1.500 habitantes = 67 por 100 mil "crudo",
    # pero el suavizado lo acerca al promedio y NO debe quedar rojo.
    df = indice.calcular(_base([
        ["00001", 1_500, 1, 0, 2, 5],
        ["00002", 2_000_000, 500, 20, 3600, 10000],
    ]))
    fila = df.set_index("cod_muni").loc["00001"]
    assert fila["tasa_homicidio"] > 60
    assert fila["nivel"] != "rojo"
    assert bool(fila["baja_confianza"]) is True


def test_municipio_tranquilo_es_verde():
    df = indice.calcular(_base([
        ["00001", 500_000, 5, 0, 200, 400],          # muy por debajo
        ["00002", 500_000, 150, 5, 1200, 4000],
        ["00003", 500_000, 150, 5, 1200, 4000],
    ]))
    assert df.set_index("cod_muni").loc["00001", "nivel"] == "verde"


def test_ciudad_localidad_sin_reportes_queda_sin_datos():
    from etl import ciudades
    zonas = [
        {"poblacion": 100_000, "casos": {"homicidio": 10, "lesiones": 200, "hurto_personas": 1000}},
        {"poblacion": 100_000, "casos": {"homicidio": 40, "lesiones": 600, "hurto_personas": 5000}},
        {"poblacion": 3_000, "casos": {"homicidio": 0, "lesiones": 0, "hurto_personas": 0}},
    ]
    ciudades._clasificar(zonas)
    assert zonas[1]["nivel"] == "rojo"
    assert zonas[1]["indice"] > zonas[0]["indice"]
    assert zonas[2]["nivel"] == "sin_datos"


def test_limites_une_tramos_en_un_anillo_cerrado():
    from etl.limites_osm import _unir_anillos
    # Cuadrado partido en tres tramos, uno de ellos al revés
    tramos = [[(0, 0), (1, 0)], [(1, 1), (1, 0)], [(1, 1), (0, 1), (0, 0)]]
    anillos = _unir_anillos(tramos)
    assert len(anillos) == 1
    assert anillos[0][0] == anillos[0][-1]
    assert set(anillos[0]) == {(0, 0), (1, 0), (1, 1), (0, 1)}


def test_coordenadas_con_coma_decimal():
    import pandas as pd
    from etl.fuentes import _numero_coma
    assert _numero_coma(pd.Series(["-75,523505", "5,261945", "4.6"])).tolist() == [-75.523505, 5.261945, 4.6]
