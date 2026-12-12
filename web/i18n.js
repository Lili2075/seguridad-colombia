// Textos de Tranqui en 4 idiomas. Para agregar uno nuevo, copia el bloque "en" y tradúcelo.
const IDIOMAS = { es: "Español", en: "English", pt: "Português", fr: "Français" };

// Frases que la app dice EN ESPAÑOL (con audio) para que el viajero se haga entender.
const FRASES_ES = [
  "Necesito ayuda, por favor.",
  "Por favor, llame a la policía.",
  "Me robaron el celular.",
  "Necesito un médico.",
  "Estoy perdido. ¿Me ayuda a llegar a esta dirección?",
  "No hablo español. ¿Alguien habla inglés?",
];

const TEXTOS = {
  es: {
    search: "Buscar ciudad o municipio…",
    tabs: { mapa: "Mapa", sos: "SOS", guia: "Guía", plus: "Plus" },
    locate: "¿Dónde estoy?",
    rojo: "Riesgo alto", amarillo: "Precaución", verde: "Riesgo menor", sin_datos: "Sin datos",
    about: "¿Cómo se calcula?", close: "Cerrar",
    population: "Población", crime: "Delitos", cases: "Casos", rate: "por 100 mil", national: "Colombia", city: "Ciudad",
    timesNational: (x) => `Índice de delitos: <b>${x}×</b> el promedio de Colombia.`,
    timesCity: (x, c) => `Índice: <b>${x}×</b> el promedio de ${c}.`,
    mainRisk: "Riesgo principal",
    lowConfidence: "Población pequeña: pocas denuncias cambian mucho las cifras. Toma esta calificación con cautela.",
    reason_homicidio_alto: "Tasa de homicidio superior a 40 por 100 mil.",
    period: (a, b) => `Periodo de datos: ${a} a ${b}.`,
    periodCity: (p) => `Periodo de datos: ${p}.`,
    source: "Fuente: Policía Nacional vía datos.gov.co, DANE.",
    youAreIn: "Estás en o cerca de",
    geoError: "No pudimos obtener tu ubicación. Revisa el permiso de ubicación.",
    geoOutside: "Parece que estás fuera de Colombia. Mostramos el municipio más cercano.",
    plusBeta: "Plus · gratis en beta",
    zoomHint: (c) => `Acércate a ${c} para ver el detalle por zona`,
    night: (p) => `${p} % de estos delitos ocurre de noche (6 p. m. – 6 a. m.).`,
    topBarrios: "Barrios con más denuncias",
    crimes: { homicidio: "Homicidio", secuestro: "Secuestro", lesiones: "Lesiones personales", hurto_personas: "Hurto a personas" },
    sosTitle: "¿Necesitas ayuda?",
    call123: "Llamar al 123", call123Sub: "Línea de emergencias de Colombia: policía, ambulancia y bomberos.",
    share: "Compartir mi ubicación", shareSub: "Envía un enlace de tu ubicación a quien quieras.",
    shared: "Enlace copiado. Pégalo en WhatsApp o en un mensaje.",
    checkin: "Avísame si no llego", checkinSub: "Llega con Tranqui Plus: si no confirmas a tiempo, avisamos a tu contacto.",
    phrasesTitle: "Frases para pedir ayuda", phrasesSub: "Toca ▶ y la app las dice en voz alta.",
    phrases: null, // en español se muestran solo las frases originales
    guideTitle: "Guía anti-estafas", guideSub: "Lo que más les pasa a los viajeros en Colombia y cómo evitarlo.",
    scams: [
      ["Bebidas o volantes de extraños", "No aceptes bebidas, cigarrillos ni papeles de desconocidos, y no descuides tu vaso. Hay casos de drogas como la escopolamina."],
      ["Citas por aplicaciones", "La primera vez, encuéntrate en un lugar público y concurrido, avisa a alguien dónde estás y no lleves a la persona a tu alojamiento."],
      ["Taxis tomados en la calle", "De noche pide el taxi por aplicación o por teléfono. Evita subirte a uno que te ofrecen en la calle."],
      ["Falsos policías", "La policía no te pide revisar tu dinero ni tus tarjetas. Si dudas, pide ir a la estación (CAI) más cercana."],
      ["Robo de celular", "No uses el celular en la orilla de la calle ni en multitudes; en moto lo arrebatan rápido. Entra a una tienda para usarlo."],
      ["Cajeros y cambio de dólares", "Usa cajeros dentro de bancos o centros comerciales y de día. Cambia dinero solo en casas de cambio."],
    ],
    plusTitle: "Viaja con todo Tranqui",
    plusFeatures: ["Detalle por localidad y barrio en las ciudades principales", "Alertas al entrar a una zona roja", "Rutas seguras a pie y modo sin internet", "“Avísame si no llego”"],
    pass7: "Pase 7 días", pass30: "Pase 30 días", year: "Anual", best: "El más elegido",
    waitlist: "Unirme a la lista de espera", soon: "Muy pronto. Durante la beta, el detalle de Bogotá y Bucaramanga es gratis.",
    hostCta: "¿Tienes un hostal, hotel o Airbnb?", hostSub: "Tus huéspedes pueden recibir Plus gratis con tu QR de bienvenida.",
    disclaimer: "Tranqui es una guía basada en datos oficiales; no garantiza la seguridad de ningún lugar.",
    infoHtml: (m, crimes) => `
      <h3>Cómo se calculan los colores</h3>
      <p>Usamos <b>denuncias oficiales</b> de la Policía Nacional publicadas en datos.gov.co, del <b>${m.periodo.desde}</b> al <b>${m.periodo.hasta}</b>.</p>
      <ol>
        <li>Para cada municipio calculamos la tasa por 100.000 habitantes (población del DANE).</li>
        <li>Los municipios pequeños se ajustan hacia el promedio nacional, para que un solo caso no los pinte de rojo.</li>
        <li>Cada delito se compara con la tasa nacional y se combina con estos pesos: ${Object.entries(m.delitos).map(([k, d]) => `${crimes[k]} ×${d.peso}`).join(", ")}.</li>
        <li><b>Verde</b>: menos de ${m.umbrales.indice_amarillo}× el promedio. <b>Amarillo</b>: de ${m.umbrales.indice_amarillo}× a ${m.umbrales.indice_rojo}×. <b>Rojo</b>: ${m.umbrales.indice_rojo}× o más, o homicidio ≥ ${m.umbrales.tasa_homicidio_rojo} por 100 mil.</li>
        <li>En Bogotá (por localidad) y Bucaramanga (por comuna), cada zona se compara con el promedio de su ciudad, con datos de las alcaldías.</li>
      </ol>
      <p><b>Importante:</b> esto es una guía, no una garantía. Muchos delitos no se denuncian.</p>`,
  },
  en: {
    search: "Search a city or town…",
    tabs: { mapa: "Map", sos: "SOS", guia: "Guide", plus: "Plus" },
    locate: "Where am I?",
    rojo: "High risk", amarillo: "Caution", verde: "Lower risk", sin_datos: "No data",
    about: "How is this calculated?", close: "Close",
    population: "Population", crime: "Crime", cases: "Cases", rate: "per 100k", national: "Colombia", city: "City",
    timesNational: (x) => `Crime index: <b>${x}×</b> the Colombian average.`,
    timesCity: (x, c) => `Index: <b>${x}×</b> the ${c} average.`,
    mainRisk: "Main risk",
    lowConfidence: "Small population: a few reports can swing the figures a lot. Take this rating with caution.",
    reason_homicidio_alto: "Homicide rate above 40 per 100k.",
    period: (a, b) => `Data period: ${a} to ${b}.`,
    periodCity: (p) => `Data period: ${p}.`,
    source: "Source: Colombian National Police via datos.gov.co, DANE.",
    youAreIn: "You are in or near",
    geoError: "We could not get your location. Check that location permission is enabled.",
    geoOutside: "You seem to be outside Colombia. Showing the closest town.",
    plusBeta: "Plus · free during beta",
    zoomHint: (c) => `Zoom into ${c} to see each area`,
    night: (p) => `${p}% of these crimes happen at night (6 pm – 6 am).`,
    topBarrios: "Neighborhoods with the most reports",
    crimes: { homicidio: "Homicide", secuestro: "Kidnapping", lesiones: "Assault", hurto_personas: "Robbery / theft" },
    sosTitle: "Need help?",
    call123: "Call 123", call123Sub: "Colombia's emergency line: police, ambulance and fire.",
    share: "Share my location", shareSub: "Send a link with your location to anyone.",
    shared: "Link copied. Paste it into WhatsApp or a message.",
    checkin: "Check on me", checkinSub: "Coming with Tranqui Plus: if you don't confirm in time, we alert your contact.",
    phrasesTitle: "Phrases in Spanish", phrasesSub: "Tap ▶ and the app says them out loud.",
    phrases: ["I need help, please.", "Please call the police.", "My phone was stolen.", "I need a doctor.", "I'm lost. Can you help me get to this address?", "I don't speak Spanish. Does anyone speak English?"],
    guideTitle: "Scam guide", guideSub: "What happens most often to travelers in Colombia, and how to avoid it.",
    scams: [
      ["Drinks or flyers from strangers", "Don't accept drinks, cigarettes or papers from strangers, and never leave your drink unattended. Drugs such as scopolamine have been used."],
      ["Dating apps", "On a first meeting, choose a busy public place, tell someone where you are, and don't bring the person to your lodging."],
      ["Taxis hailed on the street", "At night, book taxis through an app or by phone. Avoid getting into one offered to you on the street."],
      ["Fake police", "Police won't ask to inspect your cash or cards. If in doubt, ask to go to the nearest police station (CAI)."],
      ["Phone snatching", "Don't use your phone at the curb or in crowds; thieves on motorbikes grab it fast. Step into a shop to use it."],
      ["ATMs and money exchange", "Use ATMs inside banks or malls, in daylight. Exchange money only at official exchange offices."],
    ],
    plusTitle: "Travel with all of Tranqui",
    plusFeatures: ["District and neighborhood detail in major cities", "Alerts when entering a red zone", "Safe walking routes and offline mode", "“Check on me”"],
    pass7: "7-day pass", pass30: "30-day pass", year: "Yearly", best: "Most popular",
    waitlist: "Join the waitlist", soon: "Coming soon. During the beta, Bogotá and Bucaramanga detail is free.",
    hostCta: "Do you run a hostel, hotel or Airbnb?", hostSub: "Your guests can get Plus for free with your welcome QR.",
    disclaimer: "Tranqui is a guide based on official data; it does not guarantee the safety of any place.",
    infoHtml: (m, crimes) => `
      <h3>How the colors are calculated</h3>
      <p>We use <b>official crime reports</b> from the Colombian National Police published on datos.gov.co, from <b>${m.periodo.desde}</b> to <b>${m.periodo.hasta}</b>.</p>
      <ol>
        <li>For each town we compute the rate per 100,000 residents (population from DANE).</li>
        <li>Small towns are adjusted toward the national average, so one single case does not turn them red.</li>
        <li>Each crime is compared with the national rate and combined with these weights: ${Object.entries(m.delitos).map(([k, d]) => `${crimes[k]} ×${d.peso}`).join(", ")}.</li>
        <li><b>Green</b>: below ${m.umbrales.indice_amarillo}× the average. <b>Yellow</b>: ${m.umbrales.indice_amarillo}× to ${m.umbrales.indice_rojo}×. <b>Red</b>: ${m.umbrales.indice_rojo}× or more, or homicide ≥ ${m.umbrales.tasa_homicidio_rojo} per 100k.</li>
        <li>In Bogotá (by localidad) and Bucaramanga (by comuna), each area is compared with its city average, using city government data.</li>
      </ol>
      <p><b>Important:</b> this is a guide, not a guarantee. Many crimes are never reported.</p>`,
  },
  pt: {
    search: "Buscar cidade ou município…",
    tabs: { mapa: "Mapa", sos: "SOS", guia: "Guia", plus: "Plus" },
    locate: "Onde estou?",
    rojo: "Risco alto", amarillo: "Atenção", verde: "Risco menor", sin_datos: "Sem dados",
    about: "Como é calculado?", close: "Fechar",
    population: "População", crime: "Crimes", cases: "Casos", rate: "por 100 mil", national: "Colômbia", city: "Cidade",
    timesNational: (x) => `Índice de crimes: <b>${x}×</b> a média da Colômbia.`,
    timesCity: (x, c) => `Índice: <b>${x}×</b> a média de ${c}.`,
    mainRisk: "Risco principal",
    lowConfidence: "População pequena: poucas denúncias mudam muito os números. Use esta classificação com cautela.",
    reason_homicidio_alto: "Taxa de homicídios acima de 40 por 100 mil.",
    period: (a, b) => `Período dos dados: ${a} a ${b}.`,
    periodCity: (p) => `Período dos dados: ${p}.`,
    source: "Fonte: Polícia Nacional da Colômbia via datos.gov.co, DANE.",
    youAreIn: "Você está em ou perto de",
    geoError: "Não foi possível obter sua localização. Verifique a permissão de localização.",
    geoOutside: "Parece que você está fora da Colômbia. Mostramos o município mais próximo.",
    plusBeta: "Plus · grátis no beta",
    zoomHint: (c) => `Aproxime em ${c} para ver cada zona`,
    night: (p) => `${p}% desses crimes acontecem à noite (18h – 6h).`,
    topBarrios: "Bairros com mais denúncias",
    crimes: { homicidio: "Homicídio", secuestro: "Sequestro", lesiones: "Agressão", hurto_personas: "Roubo / furto" },
    sosTitle: "Precisa de ajuda?",
    call123: "Ligar para 123", call123Sub: "Linha de emergência da Colômbia: polícia, ambulância e bombeiros.",
    share: "Compartilhar minha localização", shareSub: "Envie um link com sua localização para quem quiser.",
    shared: "Link copiado. Cole no WhatsApp ou em uma mensagem.",
    checkin: "Me avise se eu não chegar", checkinSub: "Em breve no Tranqui Plus: se você não confirmar a tempo, avisamos seu contato.",
    phrasesTitle: "Frases em espanhol", phrasesSub: "Toque ▶ e o app fala em voz alta.",
    phrases: ["Preciso de ajuda, por favor.", "Por favor, chame a polícia.", "Roubaram meu celular.", "Preciso de um médico.", "Estou perdido. Pode me ajudar a chegar a este endereço?", "Não falo espanhol. Alguém fala inglês?"],
    guideTitle: "Guia contra golpes", guideSub: "O que mais acontece com viajantes na Colômbia e como evitar.",
    scams: [
      ["Bebidas ou panfletos de estranhos", "Não aceite bebidas, cigarros ou papéis de desconhecidos e não deixe seu copo sozinho. Há casos com drogas como a escopolamina."],
      ["Encontros por aplicativo", "No primeiro encontro, escolha um lugar público e movimentado, avise alguém onde você está e não leve a pessoa à sua hospedagem."],
      ["Táxis pegos na rua", "À noite, peça táxi por aplicativo ou telefone. Evite entrar em um que oferecem na rua."],
      ["Falsos policiais", "A polícia não pede para revisar seu dinheiro ou cartões. Na dúvida, peça para ir ao posto policial (CAI) mais próximo."],
      ["Roubo de celular", "Não use o celular na beira da calçada nem em multidões; em motos, levam rápido. Entre em uma loja para usá-lo."],
      ["Caixas eletrônicos e câmbio", "Use caixas dentro de bancos ou shoppings, de dia. Troque dinheiro só em casas de câmbio."],
    ],
    plusTitle: "Viaje com todo o Tranqui",
    plusFeatures: ["Detalhe por localidade e bairro nas principais cidades", "Alertas ao entrar em zona vermelha", "Rotas seguras a pé e modo offline", "“Me avise se eu não chegar”"],
    pass7: "Passe 7 dias", pass30: "Passe 30 dias", year: "Anual", best: "O mais escolhido",
    waitlist: "Entrar na lista de espera", soon: "Em breve. Durante o beta, o detalhe de Bogotá e Bucaramanga é grátis.",
    hostCta: "Você tem hostel, hotel ou Airbnb?", hostSub: "Seus hóspedes podem receber Plus grátis com seu QR de boas-vindas.",
    disclaimer: "Tranqui é um guia baseado em dados oficiais; não garante a segurança de nenhum lugar.",
    infoHtml: (m, crimes) => `
      <h3>Como as cores são calculadas</h3>
      <p>Usamos <b>denúncias oficiais</b> da Polícia Nacional publicadas em datos.gov.co, de <b>${m.periodo.desde}</b> a <b>${m.periodo.hasta}</b>.</p>
      <ol>
        <li>Para cada município calculamos a taxa por 100.000 habitantes (população do DANE).</li>
        <li>Municípios pequenos são ajustados em direção à média nacional, para que um único caso não os deixe vermelhos.</li>
        <li>Cada crime é comparado com a taxa nacional e combinado com estes pesos: ${Object.entries(m.delitos).map(([k, d]) => `${crimes[k]} ×${d.peso}`).join(", ")}.</li>
        <li><b>Verde</b>: abaixo de ${m.umbrales.indice_amarillo}× a média. <b>Amarelo</b>: de ${m.umbrales.indice_amarillo}× a ${m.umbrales.indice_rojo}×. <b>Vermelho</b>: ${m.umbrales.indice_rojo}× ou mais, ou homicídios ≥ ${m.umbrales.tasa_homicidio_rojo} por 100 mil.</li>
        <li>Em Bogotá (por localidade) e Bucaramanga (por comuna), cada zona é comparada com a média da sua cidade, com dados das prefeituras.</li>
      </ol>
      <p><b>Importante:</b> é um guia, não uma garantia. Muitos crimes não são denunciados.</p>`,
  },
  fr: {
    search: "Rechercher une ville…",
    tabs: { mapa: "Carte", sos: "SOS", guia: "Guide", plus: "Plus" },
    locate: "Où suis-je ?",
    rojo: "Risque élevé", amarillo: "Prudence", verde: "Risque faible", sin_datos: "Pas de données",
    about: "Comment est-ce calculé ?", close: "Fermer",
    population: "Population", crime: "Délits", cases: "Cas", rate: "pour 100 000", national: "Colombie", city: "Ville",
    timesNational: (x) => `Indice de délinquance : <b>${x}×</b> la moyenne colombienne.`,
    timesCity: (x, c) => `Indice : <b>${x}×</b> la moyenne de ${c}.`,
    mainRisk: "Risque principal",
    lowConfidence: "Petite population : quelques plaintes changent beaucoup les chiffres. Prenez cette note avec prudence.",
    reason_homicidio_alto: "Taux d'homicides supérieur à 40 pour 100 000.",
    period: (a, b) => `Période des données : ${a} au ${b}.`,
    periodCity: (p) => `Période des données : ${p}.`,
    source: "Source : Police nationale colombienne via datos.gov.co, DANE.",
    youAreIn: "Vous êtes à ou près de",
    geoError: "Impossible d'obtenir votre position. Vérifiez l'autorisation de localisation.",
    geoOutside: "Vous semblez être hors de Colombie. Nous affichons la commune la plus proche.",
    plusBeta: "Plus · gratuit pendant la bêta",
    zoomHint: (c) => `Zoomez sur ${c} pour voir chaque quartier`,
    night: (p) => `${p} % de ces délits ont lieu la nuit (18 h – 6 h).`,
    topBarrios: "Quartiers avec le plus de plaintes",
    crimes: { homicidio: "Homicide", secuestro: "Enlèvement", lesiones: "Agression", hurto_personas: "Vol / vol à l'arraché" },
    sosTitle: "Besoin d'aide ?",
    call123: "Appeler le 123", call123Sub: "Numéro d'urgence en Colombie : police, ambulance et pompiers.",
    share: "Partager ma position", shareSub: "Envoyez un lien avec votre position à qui vous voulez.",
    shared: "Lien copié. Collez-le dans WhatsApp ou un message.",
    checkin: "Prévenez si je n'arrive pas", checkinSub: "Bientôt avec Tranqui Plus : sans confirmation à temps, nous prévenons votre contact.",
    phrasesTitle: "Phrases en espagnol", phrasesSub: "Touchez ▶ et l'application les dit à voix haute.",
    phrases: ["J'ai besoin d'aide, s'il vous plaît.", "Appelez la police, s'il vous plaît.", "On m'a volé mon téléphone.", "J'ai besoin d'un médecin.", "Je suis perdu. Pouvez-vous m'aider à aller à cette adresse ?", "Je ne parle pas espagnol. Quelqu'un parle anglais ?"],
    guideTitle: "Guide anti-arnaques", guideSub: "Ce qui arrive le plus aux voyageurs en Colombie, et comment l'éviter.",
    scams: [
      ["Boissons ou prospectus d'inconnus", "N'acceptez ni boisson, ni cigarette, ni papier d'un inconnu, et ne laissez jamais votre verre. Des drogues comme la scopolamine ont été utilisées."],
      ["Rencontres par application", "Pour un premier rendez-vous, choisissez un lieu public et animé, dites à quelqu'un où vous êtes et n'amenez pas la personne à votre logement."],
      ["Taxis hélés dans la rue", "La nuit, réservez par application ou par téléphone. Évitez de monter dans un taxi proposé dans la rue."],
      ["Faux policiers", "La police ne demande pas à vérifier votre argent ou vos cartes. En cas de doute, demandez à aller au poste (CAI) le plus proche."],
      ["Vol de téléphone", "N'utilisez pas votre téléphone au bord du trottoir ni dans la foule ; à moto, ils l'arrachent vite. Entrez dans un magasin."],
      ["Distributeurs et change", "Utilisez les distributeurs dans les banques ou centres commerciaux, de jour. Changez de l'argent uniquement dans des bureaux de change."],
    ],
    plusTitle: "Voyagez avec tout Tranqui",
    plusFeatures: ["Détail par arrondissement et quartier dans les grandes villes", "Alertes en entrant dans une zone rouge", "Itinéraires sûrs à pied et mode hors ligne", "« Prévenez si je n'arrive pas »"],
    pass7: "Pass 7 jours", pass30: "Pass 30 jours", year: "Annuel", best: "Le plus choisi",
    waitlist: "Rejoindre la liste d'attente", soon: "Bientôt. Pendant la bêta, le détail de Bogotá et Bucaramanga est gratuit.",
    hostCta: "Vous gérez une auberge, un hôtel ou un Airbnb ?", hostSub: "Vos clients peuvent recevoir Plus gratuitement avec votre QR d'accueil.",
    disclaimer: "Tranqui est un guide basé sur des données officielles ; il ne garantit la sécurité d'aucun lieu.",
    infoHtml: (m, crimes) => `
      <h3>Comment les couleurs sont calculées</h3>
      <p>Nous utilisons les <b>plaintes officielles</b> de la Police nationale publiées sur datos.gov.co, du <b>${m.periodo.desde}</b> au <b>${m.periodo.hasta}</b>.</p>
      <ol>
        <li>Pour chaque commune, nous calculons le taux pour 100 000 habitants (population du DANE).</li>
        <li>Les petites communes sont ajustées vers la moyenne nationale, pour qu'un seul cas ne les rende pas rouges.</li>
        <li>Chaque délit est comparé au taux national et combiné avec ces poids : ${Object.entries(m.delitos).map(([k, d]) => `${crimes[k]} ×${d.peso}`).join(", ")}.</li>
        <li><b>Vert</b> : moins de ${m.umbrales.indice_amarillo}× la moyenne. <b>Jaune</b> : de ${m.umbrales.indice_amarillo}× à ${m.umbrales.indice_rojo}×. <b>Rouge</b> : ${m.umbrales.indice_rojo}× ou plus, ou homicides ≥ ${m.umbrales.tasa_homicidio_rojo} pour 100 000.</li>
        <li>À Bogotá (par localidad) et Bucaramanga (par comuna), chaque zone est comparée à la moyenne de sa ville, avec les données des mairies.</li>
      </ol>
      <p><b>Important :</b> c'est un guide, pas une garantie. Beaucoup de délits ne sont jamais signalés.</p>`,
  },
};
