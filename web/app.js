// SafeTrip Colombia: mapa de semáforo de seguridad por municipio.
// Datos generados por el ETL de Python (etl/main.py) en data/municipios.json

const COLORES = { rojo: "#dc2626", amarillo: "#f59e0b", verde: "#16a34a" };
const estado = {
  idioma: localStorage.getItem("idioma") || (navigator.language.startsWith("es") ? "es" : "en"),
  meta: null,
  municipios: [],
  capas: { rojo: L.layerGroup(), amarillo: L.layerGroup(), verde: L.layerGroup() },
  seleccionado: null,
  marcadorUsuario: null,
};
const t = () => TEXTOS[estado.idioma];

// --- Mapa base (OpenStreetMap, gratuito) ---
const mapa = L.map("mapa", { zoomControl: false, preferCanvas: true })
  .setView([4.6, -74.1], 6);
L.control.zoom({ position: "topright" }).addTo(mapa);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(mapa);
Object.values(estado.capas).forEach((c) => c.addTo(mapa));

// --- Utilidades ---
const fmt = (n, dec = 0) =>
  n.toLocaleString(estado.idioma === "es" ? "es-CO" : "en-US",
    { minimumFractionDigits: dec, maximumFractionDigits: dec });

const titulo = (s) => s.toLowerCase().replace(/(^|[\s.(-])\p{L}/gu, (c) => c.toUpperCase());

function distanciaKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function masCercano(pos) {
  let mejor = null, dMin = Infinity;
  for (const m of estado.municipios) {
    const d = distanciaKm(pos, m);
    if (d < dMin) { dMin = d; mejor = m; }
  }
  return { municipio: mejor, km: dMin };
}

// --- Marcadores ---
function radio(poblacion) {
  return Math.max(4, Math.min(22, Math.sqrt(poblacion) / 45));
}

function dibujarMarcadores() {
  for (const m of estado.municipios) {
    const c = L.circleMarker([m.lat, m.lon], {
      radius: radio(m.poblacion),
      color: "#fff", weight: 1,
      fillColor: COLORES[m.nivel], fillOpacity: 0.85,
    });
    c.bindTooltip(() => `${titulo(m.nombre)} · ${t()[m.nivel]}`);
    c.on("click", () => mostrarPanel(m));
    m.marcador = c;
    estado.capas[m.nivel].addLayer(c);
  }
}

// --- Panel de detalle ---
function mostrarPanel(m, prefijo = "") {
  estado.seleccionado = m;
  const tx = t(), meta = estado.meta;
  const filas = Object.keys(meta.delitos).map((k) => {
    const tasa = m.tasas[k], nac = meta.tasas_nacionales[k];
    const alto = tasa > nac * 1.5 ? "alto" : "";
    return `<tr><td>${tx.crimes[k]}</td>
      <td class="num">${fmt(m.casos[k])}</td>
      <td class="num ${alto}">${fmt(tasa, 1)}</td>
      <td class="num">${fmt(nac, 1)}</td></tr>`;
  }).join("");

  const razones = m.razones.filter((r) => tx[`reason_${r}`])
    .map((r) => `<div class="aviso">${tx[`reason_${r}`]}</div>`).join("");

  const panel = document.getElementById("panel");
  panel.innerHTML = `
    ${prefijo}
    <div class="panel-cab">
      <div><h2>${titulo(m.nombre)}</h2><small>${titulo(m.depto)}</small></div>
      <button class="cerrar" aria-label="${tx.close}">×</button>
    </div>
    <span class="insignia ${m.nivel}">${tx[m.nivel]}</span>
    <p class="resumen">${tx.timesNational(fmt(m.indice, 2))}<br>
      ${tx.population}: ${fmt(m.poblacion)}</p>
    ${razones}
    ${m.baja_confianza ? `<div class="aviso">${tx.lowConfidence}</div>` : ""}
    <table>
      <thead><tr><th>${tx.crime}</th><th class="num">${tx.cases}</th>
        <th class="num">${tx.rate}</th><th class="num">${tx.national}</th></tr></thead>
      <tbody>${filas}</tbody>
    </table>
    <p class="pie">${tx.period(meta.periodo.desde, meta.periodo.hasta)}<br>${tx.source}</p>`;
  panel.querySelector(".cerrar").onclick = cerrarPanel;
  panel.classList.remove("oculto");
  document.body.classList.add("panel-abierto");
}

function cerrarPanel() {
  estado.seleccionado = null;
  document.getElementById("panel").classList.add("oculto");
  document.body.classList.remove("panel-abierto");
}

function irA(m, prefijo) {
  mapa.flyTo([m.lat, m.lon], Math.max(mapa.getZoom(), 10), { duration: 0.8 });
  mostrarPanel(m, prefijo);
}

// --- Geolocalización (GPS del celular) ---
function ubicarme() {
  if (!navigator.geolocation) return alert(t().geoError);
  navigator.geolocation.getCurrentPosition((p) => {
    const pos = { lat: p.coords.latitude, lon: p.coords.longitude };
    if (estado.marcadorUsuario) estado.marcadorUsuario.remove();
    estado.marcadorUsuario = L.circleMarker([pos.lat, pos.lon], {
      radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1,
    }).addTo(mapa);
    const { municipio, km } = masCercano(pos);
    const aviso = km > 60 ? `<div class="aviso">${t().geoOutside}</div>` : "";
    mapa.flyTo([pos.lat, pos.lon], 11);
    mostrarPanel(municipio, `${aviso}<small>${t().youAreIn}</small>`);
  }, () => alert(t().geoError), { enableHighAccuracy: true, timeout: 15000 });
}

// --- Búsqueda ---
function configurarBusqueda() {
  const lista = document.getElementById("lista-municipios");
  const porEtiqueta = new Map();
  for (const m of estado.municipios) {
    const etiqueta = `${titulo(m.nombre)}, ${titulo(m.depto)}`;
    porEtiqueta.set(etiqueta.toLowerCase(), m);
    lista.insertAdjacentHTML("beforeend", `<option value="${etiqueta}">`);
  }
  const input = document.getElementById("buscar");
  input.addEventListener("change", () => {
    const m = porEtiqueta.get(input.value.trim().toLowerCase());
    if (m) { irA(m); input.blur(); }
  });
}

// --- Idioma ---
function aplicarIdioma() {
  const tx = t();
  document.documentElement.lang = estado.idioma;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = tx[el.dataset.i18n]; });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = tx[el.dataset.i18nPlaceholder];
  });
  document.getElementById("btn-idioma").textContent = estado.idioma === "en" ? "ES" : "EN";
  if (estado.meta) document.getElementById("info-contenido").innerHTML = tx.infoHtml(estado.meta, tx.crimes);
  if (estado.seleccionado) mostrarPanel(estado.seleccionado);
}

// --- Inicio ---
async function iniciar() {
  aplicarIdioma();
  const r = await fetch("data/municipios.json");
  const datos = await r.json();
  estado.meta = datos.meta;
  estado.municipios = datos.municipios;
  // Rojos encima: se dibujan de último
  const orden = { verde: 0, amarillo: 1, rojo: 2 };
  estado.municipios.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  dibujarMarcadores();
  configurarBusqueda();
  aplicarIdioma();

  document.getElementById("btn-ubicacion").onclick = ubicarme;
  document.getElementById("btn-info").onclick = () => document.getElementById("dlg-info").showModal();
  document.getElementById("btn-idioma").onclick = () => {
    estado.idioma = estado.idioma === "en" ? "es" : "en";
    localStorage.setItem("idioma", estado.idioma);
    aplicarIdioma();
  };
  document.querySelectorAll("#leyenda input[type=checkbox]").forEach((cb) => {
    cb.onchange = () => {
      const capa = estado.capas[cb.dataset.nivel];
      cb.checked ? capa.addTo(mapa) : capa.remove();
    };
  });
}

iniciar().catch((e) => {
  console.error(e);
  document.getElementById("panel").innerHTML =
    "No se pudieron cargar los datos. Ejecuta primero: python -m etl.main";
  document.getElementById("panel").classList.remove("oculto");
});
