// Textos de la interfaz. Inglés por defecto (público: extranjeros).
const TEXTOS = {
  en: {
    search: "Search a city or town…",
    locate: "📍 Where am I?",
    rojo: "High risk",
    amarillo: "Caution",
    verde: "Lower risk",
    about: "How is this calculated?",
    close: "Close",
    population: "Population",
    crime: "Crime (last 12 months)",
    cases: "Cases",
    rate: "per 100k",
    national: "Colombia",
    timesNational: (x) => `Overall crime index: <b>${x}×</b> the Colombian average.`,
    lowConfidence: "Small population: figures can swing a lot with just a few cases. Take this rating with caution.",
    reason_homicidio_alto: "Homicide rate above 40 per 100k.",
    period: (a, b) => `Data period: ${a} to ${b}.`,
    source: "Source: Colombian National Police via datos.gov.co, DANE.",
    youAreIn: "You are in or near",
    geoError: "We could not get your location. Check that location permission is enabled.",
    geoOutside: "You seem to be outside Colombia. Showing the closest town.",
    crimes: {
      homicidio: "Homicide",
      secuestro: "Kidnapping",
      lesiones: "Assault",
      hurto_personas: "Robbery / theft",
    },
    infoHtml: (m, crimes) => `
      <h3>How the colors are calculated</h3>
      <p>We use <b>official crime reports</b> from the Colombian National Police published on
      <a href="https://www.datos.gov.co" target="_blank" rel="noopener">datos.gov.co</a>,
      for the period <b>${m.periodo.desde}</b> to <b>${m.periodo.hasta}</b>.</p>
      <ol>
        <li>For each town we compute the rate per 100,000 residents (population from DANE).</li>
        <li>Small towns are statistically adjusted toward the national average, so one single case does not turn them red.</li>
        <li>Each crime is compared with the national rate and combined with these weights:
          ${Object.entries(m.delitos).map(([k, d]) => `${crimes[k]} ×${d.peso}`).join(", ")}.</li>
        <li><b style="color:var(--verde)">Green</b>: below ${m.umbrales.indice_amarillo}× the national average.
            <b style="color:var(--amarillo)">Yellow</b>: ${m.umbrales.indice_amarillo}× to ${m.umbrales.indice_rojo}×.
            <b style="color:var(--rojo)">Red</b>: ${m.umbrales.indice_rojo}× or more, or a homicide rate ≥ ${m.umbrales.tasa_homicidio_rojo} per 100k.</li>
      </ol>
      <p><b>Important:</b> this is a guide, not a guarantee. Ratings are per municipality: a city can be
      yellow overall and still have very safe and very unsafe neighborhoods. Many crimes are never reported.
      Always check your government's official travel advisory.</p>`,
  },
  es: {
    search: "Buscar ciudad o municipio…",
    locate: "📍 ¿Dónde estoy?",
    rojo: "Riesgo alto",
    amarillo: "Precaución",
    verde: "Riesgo menor",
    about: "¿Cómo se calcula?",
    close: "Cerrar",
    population: "Población",
    crime: "Delitos (últimos 12 meses)",
    cases: "Casos",
    rate: "por 100 mil",
    national: "Colombia",
    timesNational: (x) => `Índice de delitos: <b>${x}×</b> el promedio de Colombia.`,
    lowConfidence: "Población pequeña: pocas denuncias cambian mucho las cifras. Toma esta calificación con cautela.",
    reason_homicidio_alto: "Tasa de homicidio superior a 40 por 100 mil.",
    period: (a, b) => `Periodo de datos: ${a} a ${b}.`,
    source: "Fuente: Policía Nacional vía datos.gov.co, DANE.",
    youAreIn: "Estás en o cerca de",
    geoError: "No pudimos obtener tu ubicación. Revisa el permiso de ubicación.",
    geoOutside: "Parece que estás fuera de Colombia. Mostramos el municipio más cercano.",
    crimes: {
      homicidio: "Homicidio",
      secuestro: "Secuestro",
      lesiones: "Lesiones personales",
      hurto_personas: "Hurto a personas",
    },
    infoHtml: (m, crimes) => `
      <h3>Cómo se calculan los colores</h3>
      <p>Usamos <b>denuncias oficiales</b> de la Policía Nacional publicadas en
      <a href="https://www.datos.gov.co" target="_blank" rel="noopener">datos.gov.co</a>,
      del <b>${m.periodo.desde}</b> al <b>${m.periodo.hasta}</b>.</p>
      <ol>
        <li>Para cada municipio calculamos la tasa por 100.000 habitantes (población del DANE).</li>
        <li>Los municipios pequeños se ajustan estadísticamente hacia el promedio nacional, para que un solo caso no los pinte de rojo.</li>
        <li>Cada delito se compara con la tasa nacional y se combina con estos pesos:
          ${Object.entries(m.delitos).map(([k, d]) => `${crimes[k]} ×${d.peso}`).join(", ")}.</li>
        <li><b style="color:var(--verde)">Verde</b>: menos de ${m.umbrales.indice_amarillo}× el promedio nacional.
            <b style="color:var(--amarillo)">Amarillo</b>: entre ${m.umbrales.indice_amarillo}× y ${m.umbrales.indice_rojo}×.
            <b style="color:var(--rojo)">Rojo</b>: ${m.umbrales.indice_rojo}× o más, o tasa de homicidio ≥ ${m.umbrales.tasa_homicidio_rojo} por 100 mil.</li>
      </ol>
      <p><b>Importante:</b> esto es una guía, no una garantía. La calificación es por municipio: una ciudad
      puede ser amarilla y tener barrios muy seguros y otros muy inseguros. Muchos delitos no se denuncian.</p>`,
  },
};
