"""
Descarga una sola vez los límites de comunas desde OpenStreetMap y los guarda en data/geo/.

Ejecutar:  python -m etl.limites_osm

Los límites casi nunca cambian, así que el archivo se guarda en el repositorio y la
actualización mensual no depende de que el servidor de OpenStreetMap responda.
Datos © colaboradores de OpenStreetMap, licencia ODbL (se cita en la app).
"""
from __future__ import annotations

import json
import re

import requests

from . import config

OVERPASS = "https://overpass-api.de/api/interpreter"

# ciudad -> (nombre del municipio en OSM, nivel administrativo de las comunas)
CIUDADES = {
    "bucaramanga": ("Bucaramanga", "8"),
}


def _unir_anillos(tramos: list[list[tuple[float, float]]]) -> list[list[tuple[float, float]]]:
    """Une los tramos (ways) de una relación en anillos cerrados."""
    pendientes = [t[:] for t in tramos if len(t) > 1]
    anillos = []
    while pendientes:
        anillo = pendientes.pop(0)
        cambio = True
        while anillo[0] != anillo[-1] and cambio:
            cambio = False
            for i, t in enumerate(pendientes):
                if t[0] == anillo[-1]:
                    anillo += t[1:]
                elif t[-1] == anillo[-1]:
                    anillo += t[::-1][1:]
                elif t[-1] == anillo[0]:
                    anillo = t[:-1] + anillo
                elif t[0] == anillo[0]:
                    anillo = t[::-1][:-1] + anillo
                else:
                    continue
                pendientes.pop(i)
                cambio = True
                break
        if anillo[0] == anillo[-1] and len(anillo) >= 4:
            anillos.append(anillo)
    return anillos


def _simplificar(anillo: list[tuple[float, float]], paso: float = 0.00015) -> list[list[float]]:
    """Quita puntos muy cercanos entre sí (~15 m) para que el archivo pese menos."""
    salida = [anillo[0]]
    for p in anillo[1:-1]:
        if abs(p[0] - salida[-1][0]) > paso or abs(p[1] - salida[-1][1]) > paso:
            salida.append(p)
    salida.append(anillo[-1])
    return [[round(x, 5), round(y, 5)] for x, y in salida]


def comunas(nombre: str, nivel: str) -> dict:
    consulta = f"""[out:json][timeout:180];
area["name"="{nombre}"]["boundary"="administrative"]["admin_level"="6"]->.a;
rel(area.a)["boundary"="administrative"]["admin_level"="{nivel}"];
out geom;"""
    r = requests.post(OVERPASS, data={"data": consulta}, timeout=240,
                      headers={"User-Agent": "tranqui-etl/1.0"})
    r.raise_for_status()
    features = []
    for rel in r.json()["elements"]:
        nombre_comuna = rel["tags"].get("name", "")
        m = re.match(r"Comuna\s+(\d+)\s*-\s*(.+)", nombre_comuna)
        if not m:
            continue
        externos = [[(p["lon"], p["lat"]) for p in w["geometry"]]
                    for w in rel["members"] if w["type"] == "way" and w.get("role") in ("outer", "")]
        anillos = _unir_anillos(externos)
        if not anillos:
            print(f"  ! sin polígono cerrado: {nombre_comuna}")
            continue
        features.append({
            "type": "Feature",
            "properties": {"cod": m.group(1).zfill(2), "nombre": m.group(2).strip()},
            "geometry": {"type": "MultiPolygon", "coordinates": [[_simplificar(a)] for a in anillos]},
        })
    features.sort(key=lambda f: f["properties"]["cod"])
    return {"type": "FeatureCollection", "fuente": "© colaboradores de OpenStreetMap (ODbL)",
            "features": features}


def main() -> None:
    carpeta = config.RAIZ / "data" / "geo"
    carpeta.mkdir(parents=True, exist_ok=True)
    for clave, (nombre, nivel) in CIUDADES.items():
        datos = comunas(nombre, nivel)
        destino = carpeta / f"{clave}_comunas.geojson"
        destino.write_text(json.dumps(datos, ensure_ascii=False), encoding="utf-8")
        print(f"{clave}: {len(datos['features'])} comunas -> {destino.relative_to(config.RAIZ)}")


if __name__ == "__main__":
    main()
