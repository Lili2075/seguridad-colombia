// Tranqui: mapa de seguridad para viajeros.
// Datos: data/municipios.json (python -m etl.main) y data/ciudades/*.json (python -m etl.ciudades)

const CFG = window.TRANQUI || {};
const COLORES = { rojo: "#e0412f", amarillo: "#f2a516", verde: "#1e9e5a", sin_datos: "#8aa0a6" };
const ZOOM_CIUDAD = 10;
// Ciudades con detalle por zona (archivos en data/ciudades/, generados por python -m etl.ciudades)
const CIUDADES = ["bogota", "bucaramanga"];

function idiomaInicial() {
  try { const g = localStorage.getItem("idioma"); if (TEXTOS[g]) return g; } catch (e) {}
  const nav = (navigator.language || "en").slice(0, 2);
  return TEXTOS[nav] ? nav : "en";
}

const estado = {
  idioma: idiomaInicial(),
  meta: null,
  municipios: [],
  capas: { rojo: L.layerGroup(), amarillo: L.layerGroup(), verde: L.layerGroup() },
  ciudades: [],        // [{datos, capa, cod, centro}] ciudades con detalle por zona
  vista: null,         // qué muestra el panel: {tipo, dato}
  tab: "mapa",
  marcadorUsuario: null,
  ultimaPos: null,
};
const t = () => TEXTOS[estado.idioma];
const plusVisible = () => CFG.betaPlusGratis === true;

// --- Mapa base (OpenStreetMap) ---
const mapa = L.map("mapa", { zoomControl: false, preferCanvas: true }).setView([4.6, -74.1], 6);
L.control.zoom({ position: "topright" }).addTo(mapa);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(mapa);
Object.values(estado.capas).forEach((c) => c.addTo(mapa));

// --- Utilidades ---
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const locale = () => ({ es: "es-CO", en: "en-US", pt: "pt-BR", fr: "fr-FR" }[estado.idioma]);
const fmt = (n, dec = 0) => Number(n).toLocaleString(locale(), { minimumFractionDigits: dec, maximumFractionDigits: dec });
const titulo = (s) => String(s).toLowerCase().replace(/(^|[\s.(-])\p{L}/gu, (c) => c.toUpperCase());
const mes = (anio, m) => new Date(anio, m - 1, 1).toLocaleString(locale(), { month: "long" });
const periodoMeses = (anio, fin) => `${mes(anio, 1)} – ${mes(anio, fin)} ${anio}`;
const insignia = (nivel) => `<span class="insignia ${nivel}"><svg><use href="#f-${nivel}"/></svg>${esc(t()[nivel])}</span>`;

function distanciaKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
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
// Punto dentro de polígono (ray casting) para saber en qué localidad estás
function dentro(lon, lat, geom) {
  const polis = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  return polis.some((poly) => {
    let c = false;
    const anillo = poly[0];
    for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
      const [xi, yi] = anillo[i], [xj, yj] = anillo[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  });
}

// --- Municipios ---
function dibujarMarcadores() {
  for (const m of estado.municipios) {
    const c = L.circleMarker([m.lat, m.lon], {
      radius: Math.max(4, Math.min(22, Math.sqrt(m.poblacion) / 45)),
      color: "#fff", weight: 1, fillColor: COLORES[m.nivel], fillOpacity: 0.85,
    });
    c.bindTooltip(() => `${esc(titulo(m.nombre))} · ${esc(t()[m.nivel])}`);
    c.on("click", () => mostrar({ tipo: "municipio", dato: m }));
    m.marcador = c;
    estado.capas[m.nivel].addLayer(c);
  }
}

// --- Ciudades por zona: localidades de Bogotá, comunas de Bucaramanga (Plus) ---
function dibujarCiudad(datos) {
  if (!plusVisible()) return;
  const ciudad = { datos, cod: datos.meta.cod_muni };
  ciudad.capa = L.geoJSON(datos, {
    style: (f) => ({
      color: "#0b2530", weight: 1.2, fillColor: COLORES[f.properties.nivel],
      fillOpacity: f.properties.nivel === "sin_datos" ? 0.08 : 0.42,
      dashArray: f.properties.nivel === "sin_datos" ? "4 4" : null,
    }),
    onEachFeature: (f, capa) => {
      capa.bindTooltip(() => `${esc(f.properties.nombre)} · ${esc(t()[f.properties.nivel])}`, { sticky: true });
      capa.on("click", () => mostrar({ tipo: "zona", dato: f.properties, ciudad }));
    },
  });
  ciudad.centro = ciudad.capa.getBounds().getCenter();
  estado.ciudades.push(ciudad);
}

function actualizarCapasPorZoom() {
  const cerca = mapa.getZoom() >= ZOOM_CIUDAD;
  let visible = null;
  for (const c of estado.ciudades) {
    const m = estado.municipios.find((x) => x.cod === c.cod);
    if (cerca) {
      c.capa.addTo(mapa);
      if (m) estado.capas[m.nivel].removeLayer(m.marcador);
    } else {
      c.capa.remove();
      if (m && !estado.capas[m.nivel].hasLayer(m.marcador)) estado.capas[m.nivel].addLayer(m.marcador);
    }
    if (mapa.getBounds().contains(c.centro)) visible = c;
  }
  const pista = document.getElementById("pista");
  if (visible && cerca) pista.textContent = t().plusBeta;
  else if (visible && mapa.getZoom() >= 8) pista.textContent = t().zoomHint(visible.datos.meta.corto);
  else pista.textContent = "";
}
mapa.on("zoomend moveend", actualizarCapasPorZoom);

// --- Panel ---
function filasDelitos(casos, tasas, ref, claves) {
  const tx = t();
  return claves.map((k) => {
    const alto = tasas[k] > ref[k] * 1.5 ? "alto" : "";
    return `<tr><td>${esc(tx.crimes[k])}</td><td class="num">${fmt(casos[k])}</td>
      <td class="num ${alto}">${fmt(tasas[k], 1)}</td><td class="num">${fmt(ref[k], 1)}</td></tr>`;
  }).join("");
}

function htmlMunicipio(m, prefijo) {
  const tx = t(), meta = estado.meta;
  const razones = m.razones.filter((r) => tx[`reason_${r}`]).map((r) => `<div class="aviso">${esc(tx[`reason_${r}`])}</div>`).join("");
  return `${prefijo || ""}
    <div class="panel-cab"><div><h2>${esc(titulo(m.nombre))}</h2><small>${esc(titulo(m.depto))}</small></div>
      <button class="cerrar" data-cerrar aria-label="${esc(tx.close)}">×</button></div>
    ${insignia(m.nivel)}
    <p class="resumen">${tx.timesNational(fmt(m.indice, 2))}<br>${esc(tx.population)}: ${fmt(m.poblacion)}</p>
    ${razones}${m.baja_confianza ? `<div class="aviso">${esc(tx.lowConfidence)}</div>` : ""}
    <table><thead><tr><th>${esc(tx.crime)}</th><th class="num">${esc(tx.cases)}</th><th class="num">${esc(tx.rate)}</th><th class="num">${esc(tx.national)}</th></tr></thead>
    <tbody>${filasDelitos(m.casos, m.tasas, meta.tasas_nacionales, Object.keys(meta.delitos))}</tbody></table>
    ${estado.ciudades.some((c) => c.cod === m.cod) ? `<p><button class="enlace" data-zoom-ciudad="${esc(m.cod)}">${esc(tx.zoomHint(titulo(m.nombre)))} →</button></p>` : ""}
    <p class="pie">${esc(tx.period(meta.periodo.desde, meta.periodo.hasta))}<br>${esc(tx.source)}</p>`;
}

const mesAnio = (iso) => { const [a, m] = iso.split("-").map(Number); return `${mes(a, m)} ${a}`; };

function htmlZona(p, ciudad, prefijo) {
  const tx = t(), meta = ciudad.datos.meta, nombreCiudad = meta.corto;
  const claves = Object.keys(p.casos);
  const feats = ciudad.datos.features.map((f) => f.properties);
  const pob = feats.reduce((s, f) => s + f.poblacion, 0);
  const ref = Object.fromEntries(claves.map((k) => [k, feats.reduce((s, f) => s + f.casos[k], 0) / pob * 100000]));
  const periodo = meta.periodo ? `${mesAnio(meta.periodo.desde)} – ${mesAnio(meta.periodo.hasta)}` : periodoMeses(meta.anio, meta.mes_fin);
  const barrios = (p.barrios_top || []).length
    ? `<h3>${esc(tx.topBarrios)}</h3><ol class="barrios">${p.barrios_top.map(([b, n]) => `<li>${esc(b)} <small>(${fmt(n)})</small></li>`).join("")}</ol>` : "";
  return `${prefijo || ""}
    <div class="panel-cab"><div><h2>${esc(p.nombre)}</h2><small>${esc(meta.ciudad)} · <span class="etiqueta-plus">${esc(tx.plusBeta)}</span></small></div>
      <button class="cerrar" data-cerrar aria-label="${esc(tx.close)}">×</button></div>
    ${insignia(p.nivel)}
    ${p.nivel === "sin_datos" ? "" : `<p class="resumen">${tx.timesCity(fmt(p.indice, 2), esc(nombreCiudad))}<br>
      ${esc(tx.mainRisk)}: <b>${esc(tx.crimes[p.riesgo_principal])}</b><br>${esc(tx.population)}: ${fmt(p.poblacion)}</p>`}
    ${p.noche_pct != null ? `<div class="aviso">🌙 ${esc(tx.night(p.noche_pct))}</div>` : ""}
    <table><thead><tr><th>${esc(tx.crime)}</th><th class="num">${esc(tx.cases)}</th><th class="num">${esc(tx.rate)}</th><th class="num">${esc(nombreCiudad)}</th></tr></thead>
    <tbody>${filasDelitos(p.casos, p.tasas, ref, claves)}</tbody></table>
    ${barrios}
    <p class="pie">${esc(tx.periodCity(periodo))}<br>${meta.fuentes.map(esc).join("<br>")}</p>`;
}

function htmlSOS() {
  const tx = t();
  const frases = FRASES_ES.map((f, i) => `<div class="frase"><div><b>${esc(f)}</b>${tx.phrases ? `<small>${esc(tx.phrases[i])}</small>` : ""}</div>
    <button class="play" data-hablar="${i}" aria-label="▶ ${esc(f)}">▶</button></div>`).join("");
  return `<div class="panel-cab"><h2>${esc(tx.sosTitle)}</h2><button class="cerrar" data-cerrar aria-label="${esc(tx.close)}">×</button></div>
    <div class="lista">
      <a class="accion" href="tel:123"><span class="ico" style="background:var(--rojo)">123</span><span><b>${esc(tx.call123)}</b><small>${esc(tx.call123Sub)}</small></span></a>
      <button class="accion" data-compartir><span class="ico" style="background:var(--tqd)">📍</span><span><b>${esc(tx.share)}</b><small id="msg-compartir">${esc(tx.shareSub)}</small></span></button>
      <div class="accion desactivada"><span class="ico" style="background:var(--orq)">★</span><span><b>${esc(tx.checkin)}</b><small>${esc(tx.checkinSub)}</small></span></div>
    </div>
    <h3 style="margin-top:16px">${esc(tx.phrasesTitle)}</h3><small style="color:var(--suave)">${esc(tx.phrasesSub)}</small>
    ${frases}`;
}

function htmlGuia() {
  const tx = t();
  return `<div class="panel-cab"><h2>${esc(tx.guideTitle)}</h2><button class="cerrar" data-cerrar aria-label="${esc(tx.close)}">×</button></div>
    <p class="resumen">${esc(tx.guideSub)}</p>
    <div class="lista">${tx.scams.map(([a, b]) => `<div class="estafa"><b>${esc(a)}</b><p>${esc(b)}</p></div>`).join("")}</div>
    <p class="pie">${esc(tx.disclaimer)}</p>`;
}

function htmlPlus() {
  const tx = t(), p = CFG.precios || {};
  const cta = CFG.listaEsperaUrl
    ? `<a class="btn plus" href="${esc(CFG.listaEsperaUrl)}" target="_blank" rel="noopener">${esc(tx.waitlist)}</a>`
    : `<div class="aviso">${esc(tx.soon)}</div>`;
  return `<div class="panel-cab"><h2>${esc(tx.plusTitle)}</h2><button class="cerrar" data-cerrar aria-label="${esc(tx.close)}">×</button></div>
    <ul class="check">${tx.plusFeatures.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
    <div class="lista">
      <div class="precio"><span>${esc(tx.pass7)}</span><b>US$${fmt(p.pase7, 2)}</b></div>
      <div class="precio mejor"><span>${esc(tx.pass30)}<br><small style="color:var(--orq)">${esc(tx.best)}</small></span><b>US$${fmt(p.pase30, 2)}</b></div>
      <div class="precio"><span>${esc(tx.year)}</span><b>US$${fmt(p.anual, 2)}</b></div>
      ${cta}
    </div>
    <div class="aviso" style="margin-top:14px"><b>${esc(tx.hostCta)}</b><br>${esc(tx.hostSub)}</div>`;
}

function mostrar(vista) {
  estado.vista = vista;
  const panel = document.getElementById("panel");
  const v = vista;
  panel.innerHTML =
    v.tipo === "municipio" ? htmlMunicipio(v.dato, v.prefijo) :
    v.tipo === "zona" ? htmlZona(v.dato, v.ciudad, v.prefijo) :
    v.tipo === "sos" ? htmlSOS() : v.tipo === "guia" ? htmlGuia() : htmlPlus();
  panel.classList.remove("oculto");
  panel.scrollTop = 0;
  document.body.classList.add("panel-abierto");
  estado.tab = ["sos", "guia", "plus"].includes(v.tipo) ? v.tipo : "mapa";
  dibujarTabs();
}

function cerrarPanel() {
  estado.vista = null;
  estado.tab = "mapa";
  document.getElementById("panel").classList.add("oculto");
  document.body.classList.remove("panel-abierto");
  dibujarTabs();
}

function irA(m, prefijo) {
  mapa.flyTo([m.lat, m.lon], Math.max(mapa.getZoom(), 10), { duration: 0.8 });
  mostrar({ tipo: "municipio", dato: m, prefijo });
}

// --- Pestañas ---
function dibujarTabs() {
  const tx = t();
  const tabs = [["mapa", "i-mapa"], ["sos", "i-sos"], ["guia", "i-guia"], ["plus", "i-plus"]];
  document.getElementById("tabbar").innerHTML = tabs.map(([k, ico]) =>
    `<button class="t-${k}" data-tab="${k}" aria-current="${estado.tab === k}"><svg><use href="#${ico}"/></svg>${esc(tx.tabs[k])}</button>`).join("");
}

// --- Ubicación ---
function obtenerUbicacion() {
  return new Promise((ok, mal) => {
    if (!navigator.geolocation) return mal(new Error("sin geolocalización"));
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      mal, { enableHighAccuracy: true, timeout: 15000 });
  });
}

async function ubicarme() {
  try {
    const pos = await obtenerUbicacion();
    estado.ultimaPos = pos;
    if (estado.marcadorUsuario) estado.marcadorUsuario.remove();
    estado.marcadorUsuario = L.circleMarker([pos.lat, pos.lon], { radius: 8, color: "#fff", weight: 3, fillColor: "#0a7c78", fillOpacity: 1 }).addTo(mapa);
    mapa.flyTo([pos.lat, pos.lon], 12);
    const prefijo = `<small>${esc(t().youAreIn)}</small>`;
    // ¿Está dentro de una zona de una ciudad con detalle? (punto en polígono, exacto)
    for (const ciudad of estado.ciudades) {
      const zona = ciudad.datos.features.find((f) => dentro(pos.lon, pos.lat, f.geometry));
      if (zona) return mostrar({ tipo: "zona", dato: zona.properties, ciudad, prefijo });
    }
    const { municipio, km } = masCercano(pos);
    const aviso = km > 60 ? `<div class="aviso">${esc(t().geoOutside)}</div>` : "";
    mostrar({ tipo: "municipio", dato: municipio, prefijo: aviso + prefijo });
  } catch (e) {
    alert(t().geoError);
  }
}

async function compartirUbicacion() {
  const msg = document.getElementById("msg-compartir");
  try {
    const pos = estado.ultimaPos || await obtenerUbicacion();
    estado.ultimaPos = pos;
    const url = `https://maps.google.com/?q=${pos.lat.toFixed(5)},${pos.lon.toFixed(5)}`;
    if (navigator.share) {
      await navigator.share({ title: "Tranqui", text: t().share, url });
    } else {
      await navigator.clipboard.writeText(url);
      if (msg) msg.textContent = t().shared;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return;
    if (msg) msg.textContent = t().geoError;
  }
}

function hablar(i) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(FRASES_ES[i]);
  u.lang = "es-CO";
  const voz = speechSynthesis.getVoices().find((v) => v.lang.startsWith("es"));
  if (voz) u.voice = voz;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

// --- Búsqueda ---
function configurarBusqueda() {
  const lista = document.getElementById("lista-municipios");
  const porEtiqueta = new Map();
  for (const m of estado.municipios) {
    const etiqueta = `${titulo(m.nombre)}, ${titulo(m.depto)}`;
    porEtiqueta.set(etiqueta.toLowerCase(), m);
    lista.insertAdjacentHTML("beforeend", `<option value="${esc(etiqueta)}">`);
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
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = tx[el.dataset.i18nPlaceholder]; });
  const sel = document.getElementById("sel-idioma");
  sel.innerHTML = Object.entries(IDIOMAS).map(([k, n]) => `<option value="${k}" ${k === estado.idioma ? "selected" : ""}>${n}</option>`).join("");
  if (estado.meta) document.getElementById("info-contenido").innerHTML = tx.infoHtml(estado.meta, tx.crimes);
  dibujarTabs();
  actualizarCapasPorZoom();
  if (estado.vista) mostrar(estado.vista);
}

// --- Eventos (delegados) ---
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab],[data-cerrar],[data-hablar],[data-compartir],[data-zoom-ciudad]");
  if (!b) return;
  if (b.dataset.tab) {
    if (b.dataset.tab === "mapa") cerrarPanel(); else mostrar({ tipo: b.dataset.tab });
  } else if (b.hasAttribute("data-cerrar")) cerrarPanel();
  else if (b.dataset.hablar !== undefined) hablar(+b.dataset.hablar);
  else if (b.hasAttribute("data-compartir")) compartirUbicacion();
  else if (b.dataset.zoomCiudad) {
    const c = estado.ciudades.find((x) => x.cod === b.dataset.zoomCiudad);
    if (c) { mapa.flyToBounds(c.capa.getBounds(), { duration: 0.8 }); cerrarPanel(); }
  }
});
document.getElementById("sel-idioma").addEventListener("change", (e) => {
  estado.idioma = e.target.value;
  try { localStorage.setItem("idioma", estado.idioma); } catch (err) {}
  aplicarIdioma();
});
document.getElementById("btn-ubicacion").onclick = ubicarme;
document.getElementById("btn-info").onclick = () => document.getElementById("dlg-info").showModal();

// --- Inicio ---
async function iniciar() {
  aplicarIdioma();
  const datos = await (await fetch("data/municipios.json")).json();
  estado.meta = datos.meta;
  estado.municipios = datos.municipios;
  const orden = { verde: 0, amarillo: 1, rojo: 2 };
  estado.municipios.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  dibujarMarcadores();
  configurarBusqueda();
  for (const archivo of CIUDADES) {
    try {
      dibujarCiudad(await (await fetch(`data/ciudades/${archivo}.json`)).json());
    } catch (e) { console.warn(`Sin datos de ${archivo}`, e); }
  }
  actualizarCapasPorZoom();
  aplicarIdioma();
}

iniciar().catch((e) => {
  console.error(e);
  const p = document.getElementById("panel");
  p.textContent = "No se pudieron cargar los datos. Ejecuta primero: python -m etl.main";
  p.classList.remove("oculto");
});
