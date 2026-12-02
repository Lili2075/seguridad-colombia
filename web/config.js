// Configuración de Tranqui que puedes cambiar sin tocar el resto del código.
window.TRANQUI = {
  // Mientras no haya cuentas ni pagos, las funciones Plus (detalle de Bogotá) se muestran gratis.
  // Cuando conectemos pagos, esto pasará a false y se revisará si el usuario tiene un pase activo.
  betaPlusGratis: true,

  // Enlace a tu formulario de lista de espera (por ejemplo Google Forms o Tally).
  // Déjalo vacío ("") para mostrar "Muy pronto".
  listaEsperaUrl: "",

  // Precios mostrados en la pantalla Plus (en USD).
  precios: { pase7: 4.99, pase30: 9.99, anual: 29.99 },
};
