# Tranqui: mapa de seguridad para viajeros

Mapa de semáforo (rojo, amarillo, verde) por municipio de Colombia y por localidad en
Bogotá, calculado con **datos oficiales** de la Policía Nacional, el DANE, MinTIC y la
Secretaría de Seguridad de Bogotá. Funciona en computador y celular, en español, inglés,
portugués y francés, y usa el GPS para decirte en qué zona estás.

```
seguridad-colombia/
├── etl/                  ← Python: descarga datos oficiales y calcula el índice
│   ├── config.py         ← pesos, umbrales y fuentes (toda la metodología aquí)
│   ├── fuentes.py        ← conexión a la API de datos.gov.co y al DANE
│   ├── indice.py         ← cálculo del índice y del semáforo
│   ├── main.py           ← mapa nacional:  python -m etl.main
│   ├── ciudades.py       ← detalle por zona (Bogotá, Bucaramanga):  python -m etl.ciudades
│   └── limites_osm.py    ← baja una vez los límites de comunas:  python -m etl.limites_osm
├── web/                  ← la app Tranqui (HTML + JavaScript + mapa Leaflet)
│   ├── index.html
│   ├── app.js            ← mapa, GPS, búsqueda, SOS, guía, pantalla Plus
│   ├── i18n.js           ← textos en 4 idiomas (para agregar uno, copia el bloque "en")
│   ├── config.js         ← beta gratis, lista de espera y precios
│   ├── styles.css        ← colores de marca, adaptado a celular
│   └── data/             ← generado por el ETL (lo que lee la app)
├── data/processed/       ← CSV de auditoría con todos los cálculos
├── tests/                ← pruebas automáticas del cálculo
└── .vscode/              ← configuración lista para Visual Studio Code
```

---

## Paso a paso en Visual Studio Code

> Usa **Visual Studio Code** (gratis, liviano), no "Visual Studio" (el IDE grande de .NET).
> Descarga: https://code.visualstudio.com

### 1. Instala lo necesario (una sola vez)

1. **Python 3.11 o superior**: https://www.python.org/downloads
   En el instalador marca **"Add python.exe to PATH"**.
2. **Visual Studio Code**.
3. (Opcional) **Git**: https://git-scm.com, para guardar versiones de tu código.

### 2. Pon el proyecto en una ruta corta

Windows tiene un límite de 260 caracteres en las rutas y algunas librerías fallan
si la carpeta está muy "profunda". Copia la carpeta `seguridad-colombia` a:

```
C:\proyectos\seguridad-colombia
```

### 3. Abre el proyecto

VS Code → **File > Open Folder…** → elige `C:\proyectos\seguridad-colombia`.
Si aparece *"Do you trust the authors?"*, responde **Yes**.
Abajo a la derecha VS Code ofrecerá instalar las **extensiones recomendadas**
(Python, Pylance, debugpy): acepta.

### 4. Crea el entorno virtual e instala librerías

Abre la terminal: **Terminal > New Terminal** (o `Ctrl + ñ`) y ejecuta:

```powershell
python -m venv .venv
```
```powershell
.venv\Scripts\Activate.ps1
```
```powershell
pip install -r requirements.txt
```

Si PowerShell bloquea `Activate.ps1`, ejecuta una vez
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y repite.
Debes ver `(.venv)` al inicio de la línea de la terminal.

Luego: `Ctrl + Shift + P` → **Python: Select Interpreter** → elige el de `.venv`.

### 5. Obtén tu token de la API (recomendado, gratis)

La API de datos.gov.co funciona sin token, pero con token no te limitan las peticiones.

1. Entra a https://www.datos.gov.co y crea una cuenta (botón *Ingresar / Sign in*).
2. Ve a tu perfil → **Developer Settings** → **Create New App Token**.
3. Copia el **App Token** (no el "secret").
4. En el proyecto, copia `.env.example` como `.env` y pega el token:
   ```
   SOCRATA_APP_TOKEN=tu_token_aqui
   ```
   El archivo `.env` está en `.gitignore`: nunca se sube a GitHub.

### 6. Descarga los datos y calcula el semáforo

Opción A, con el botón: panel **Run and Debug** (`Ctrl + Shift + D`) → elige
**"1. Actualizar datos (ETL)"** → ▶.

Opción B, en la terminal:
```powershell
python -m etl.main
```

Verás algo así (la primera vez tarda 1 o 2 minutos porque baja el Excel del DANE):
```
Ventana de análisis: 2025-11-01 a 2026-10-31
  1121 municipios con población
Descargando Homicidio (m8fd-ahd9)...   13,994 casos
...
Listo. Semáforo: {'amarillo': 579, 'verde': 339, 'rojo': 203}
```

### 7. Abre el mapa

`Ctrl + Shift + P` → **Tasks: Run Task** → **"2. Abrir mapa web"**, o en la terminal:
```powershell
python -m http.server 8000 --directory web
```
Abre http://localhost:8000 en el navegador.

**Para probarlo en tu celular:** conecta el celular a la misma red Wi‑Fi, busca la IP de tu
computador con `ipconfig` (por ejemplo 192.168.1.20) y abre `http://192.168.1.20:8000`.
El botón de GPS **solo funciona con HTTPS** (o en `localhost`). Para probar el GPS en el
celular, publica el proyecto en GitHub (ver la sección "Subir a GitHub y publicar el mapa en internet").

### 8. Corre las pruebas

```powershell
python -m pytest
```
O en VS Code: ícono del matraz (**Testing**) → ▶.

---

## Subir a GitHub y publicar el mapa en internet

El proyecto ya trae `.github/workflows/publicar.yml`, que hace todo solo:
corre las pruebas, publica la carpeta `web/` con HTTPS y **actualiza los datos el día 5 de cada mes**.

### A. Subir el proyecto (una sola vez, desde VS Code)

1. Abre la carpeta `seguridad-colombia` en VS Code.
2. Barra izquierda → ícono **Source Control** (tres circulitos unidos por líneas), o `Ctrl + Shift + G`.
3. Pulsa **Publish Branch** (o *Publish to GitHub*).
4. Si te pide iniciar sesión en GitHub: **Allow** → se abre el navegador → inicia sesión → **Authorize Visual Studio Code**.
5. VS Code pregunta el tipo de repositorio: elige **Publish to GitHub public repository**
   (GitHub Pages gratis requiere que sea público). Deja el nombre `seguridad-colombia`.
6. Listo: tu código queda en `https://github.com/Lili2075/seguridad-colombia`.

### B. Activar GitHub Pages (una sola vez, en github.com)

1. Abre `https://github.com/Lili2075/seguridad-colombia`.
2. **Settings** (arriba a la derecha) → menú izquierdo **Pages**.
3. En **Build and deployment → Source** elige **GitHub Actions**.
4. Pestaña **Actions** → **Publicar mapa** → **Run workflow** → **Run workflow**.
5. Cuando aparezca el círculo verde (1 o 2 minutos), tu app estará en:
   **https://lili2075.github.io/seguridad-colombia/**

Abre esa dirección en tu celular: ahí el botón de GPS sí funciona, porque tiene HTTPS.
En Chrome (Android) o Safari (iPhone) puedes usar **"Agregar a pantalla de inicio"** para
tenerla como una app.

### C. (Opcional) Token de la API para la actualización automática

GitHub → tu repositorio → **Settings → Secrets and variables → Actions → New repository secret**.
Nombre: `SOCRATA_APP_TOKEN`, valor: tu token de datos.gov.co.

### Día a día

Cada vez que cambies algo en VS Code: **Source Control** → escribe un mensaje corto
(por ejemplo "cambio colores") → **Commit** → **Sync Changes**. A los 2 minutos
el cambio está publicado.

---

## Cómo funciona la API (lo que hace `etl/fuentes.py`)

datos.gov.co usa la plataforma **Socrata**. Cada conjunto de datos tiene un ID
(por ejemplo `m8fd-ahd9`) y se consulta con una URL y un lenguaje parecido a SQL llamado **SoQL**:

```
https://www.datos.gov.co/resource/m8fd-ahd9.json
    ?$select=cod_muni, sum(cantidad) as casos
    &$where=fecha_hecho between '2025-11-01T00:00:00' and '2026-10-31T23:59:59'
    &$group=cod_muni
```

Pégala en el navegador y verás el JSON. Lo importante: **la suma se hace en el servidor**,
así que en vez de bajar cientos de miles de registros solo llegan unas 1.100 filas.

| Parámetro | Para qué sirve | Ejemplo |
|---|---|---|
| `$select` | columnas o agregaciones | `cod_muni, sum(cantidad)` |
| `$where` | filtrar | `departamento = 'ANTIOQUIA'` |
| `$group` | agrupar | `cod_muni` |
| `$order` | ordenar | `casos DESC` |
| `$limit` | máximo de filas (por defecto 1000) | `50000` |

Documentación oficial de SoQL: https://dev.socrata.com/docs/queries/

### Datasets que usa el proyecto

| Dato | ID | Publica | Campos clave |
|---|---|---|---|
| Homicidio | `m8fd-ahd9` | MinDefensa / Policía (SIEDCO) | fecha_hecho, cod_muni, arma_medio, cantidad |
| Secuestro | `d7zw-hpf4` | MinDefensa / Policía | fecha_hecho, cod_muni, tipo_delito, cantidad |
| Lesiones personales | `jr6v-i33g` | MinDefensa / Policía | fecha_hecho, cod_muni, cantidad |
| Hurto a personas | `4rxi-8m8d` | MinDefensa / Policía | fecha_hecho, cod_muni, cantidad |
| Ubicación de cabeceras | `xaxy-8nri` | DANE (DIVIPOLA) | codigo_municipio, tipo_centro_poblado ('CM'), latitud, longitud |
| Lista de municipios (y respaldo de ubicación) | `kqut-4h4r` | MinTIC (DIVIPOLA) | divipola_municipio, latitud, longitud |
| Población | Excel del DANE | DANE, proyecciones 2020‑2035 | MPIO, AÑO, Población |
| Delitos Bucaramanga | `x46e-abhz` | Alcaldía de Bucaramanga | fecha_hecho, num_com, barrios_hecho, rango_horario, delito_solo |
| Población Bucaramanga | `kn95-8dei` | Alcaldía de Bucaramanga | a_o, comunas_poligonos, barrio_poligono, personas |

Ficha de cada dataset: `https://www.datos.gov.co/d/<ID>`. Los datos de delitos se
actualizan cada mes; vuelve a correr el ETL una vez al mes.

---

## Metodología (por qué los colores son confiables)

1. **Tasas, no conteos:** casos por cada 100.000 habitantes (población DANE del año).
2. **Suavizado bayesiano:** un pueblo de 2.000 habitantes con 1 homicidio daría
   50 por 100 mil. Se le suma una "población de referencia" de 20.000 al promedio nacional
   para que un solo caso no lo vuelva rojo. Además se marca como *baja confianza*.
3. **Cada delito se compara con su promedio nacional**, para que el hurto (muy frecuente)
   no aplaste al homicidio (muy grave).
4. **Índice** = promedio ponderado: homicidio ×10, secuestro ×4, hurto ×3, lesiones ×2.
   `1.0` significa "igual al promedio de Colombia".
5. **Semáforo:** verde < 0.75, amarillo 0.75 a 1.5, rojo ≥ 1.5. También es **rojo**
   cualquier municipio con más de 40 homicidios por 100 mil.

Todo esto se ajusta en `etl/config.py`. Cada corrida guarda un CSV en
`data/processed/` con todos los números, para auditar o explicar cualquier color.

### Limitaciones conocidas (dilas en la app)
- **Nivel municipal:** salvo Bogotá (por localidad) y Bucaramanga (por comuna), cada ciudad tiene
  un solo color aunque haya barrios muy distintos.
- **GPS aproximado:** hoy el GPS busca el centro de municipio más cercano. Cerca de un
  límite puede mostrar el municipio vecino (ej. sur de Medellín → Itagüí).
- **Subregistro:** muchos hurtos no se denuncian. Las ciudades con más denuncias pueden
  parecer peores de lo que son frente a zonas rurales.

---

## Tranqui: Parada 1 (en curso)

Ya funciona:
- **Marca Tranqui** (logo, colores, tipografía) y **4 idiomas** con selector.
- **Bogotá por localidad** (función Plus, gratis durante la beta): datos del año en curso de la
  Secretaría de Seguridad, comparados con el promedio de Bogotá. El GPS detecta la localidad exacta
  (punto en polígono).
- **Bucaramanga por comuna** (Plus, gratis en beta): delitos de los últimos 12 meses de la Alcaldía,
  población por comuna y límites de OpenStreetMap (guardados en `data/geo/`). Cada comuna muestra
  además **qué parte de los delitos ocurre de noche** y los **3 barrios con más denuncias**.
- **SOS** (gratis): llamar al 123, compartir ubicación y **frases en español con audio**.
- **Guía anti-estafas** por tipo de riesgo.
- **Pantalla Plus** con precios y botón de lista de espera (ver `web/config.js`).

Para activar la lista de espera: crea un formulario gratuito (Google Forms o Tally) y pega su
enlace en `listaEsperaUrl` dentro de `web/config.js`.

Falta para cobrar (necesita cuentas a tu nombre): **cuentas de usuario** (Supabase o Firebase) y
**pasarela de pagos** (Wompi, Mercado Pago o PayU). Cuando estén, `betaPlusGratis` pasa a `false`.

**Medellín:** los datos abiertos por barrio de MEData llegan solo hasta noviembre de 2023, así que no
se publican. Para conseguir datos actualizados, envía un **derecho de petición** (Ley 1755 de 2015) a
la Secretaría de Seguridad y Convivencia de Medellín pidiendo los hurtos y homicidios por barrio o con
coordenadas, de los últimos 12 meses, en formato CSV.

## Siguientes pasos recomendados

1. **Polígonos municipales del DANE (MGN)** para pintar áreas en vez de círculos y para
   que el GPS sepa exactamente en qué municipio estás (punto en polígono).
2. **Más ciudades por zona:** Medellín, Cali, Barranquilla, Cartagena y Santa Marta no publican
   datos actuales por barrio. Se piden con los derechos de petición de la carpeta `documentos/`.
   Cuando lleguen, se agrega una función por ciudad en `etl/ciudades.py`, igual que Bucaramanga.
3. **Capa de advertencias de viaje** (EE. UU., Reino Unido, Canadá) y **Alertas Tempranas**
   de la Defensoría del Pueblo para zonas rurales.
4. **App nativa** (Play Store y App Store): envolver esta web con Capacitor, o migrar a
   React Native o Flutter cuando quieras notificaciones.

## Aviso legal
Esta herramienta es una guía informativa basada en denuncias oficiales; no garantiza la
seguridad de ningún lugar. Muestra siempre la fuente y la fecha de corte de los datos.
