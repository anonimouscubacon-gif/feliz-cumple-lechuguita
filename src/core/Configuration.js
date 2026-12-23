/**
 * Configuración editable del regalo.
 * - `photos`: añade aquí fotos reales copiadas en `public/images/` (p. ej. './images/foto1.jpg').
 *   Si queda vacío, la cápsula muestra espacios limpios y el botón "📷 Cargar Fotos"
 *   guarda las fotos elegidas en IndexedDB del móvil.
 * - `letter`: texto de la carta. También se puede editar en vivo desde el teléfono (localStorage).
 */
export const Configuration = {
  name: 'Mi Cristalito 💜💫',
  nameClean: 'Mi Cristalito',
  title: '¡Feliz Cumpleaños!',
  photos: [
    // { src: './images/foto1.jpg', caption: 'Nuestro recuerdo' },
  ],
  letter: {
    title: '¡Feliz Cumpleaños, Mi Cristalito! 💜',
    body:
      'Mi Cristalito,\n\n' +
      'Hoy es un día muy especial porque celebramos el día en que llegaste al mundo, y con ello llegó también una luz que hace brillar todo lo que toca.\n\n' +
      'Gracias por ser tan transparente y valiente, por tu risa que contagia, por tus abrazos que arreglan los días difíciles y por todo lo que eres.\n\n' +
      'Deseo que este nuevo año te llene de sueños cumplidos, de calma en el corazón y de momentos que quieras guardar para siempre.\n\n' +
      'Pide un deseo, sopla las velas y recuerda que siempre estaré aquí para celebrarte.',
    sign: 'Con todo mi amor,\nTe Amo 💜',
  },
  timing: {
    // Segundos de cada escena (7 escenas, total 19.533 s)
    scenes: [0, 2.6, 5.4, 6.7, 10.2, 14.8, 17.2],
    total: 19.533,
  },
  quality: { maxPixelRatio: 2, minPixelRatio: 0.75, lowFps: 38, highFps: 57 },
  storageKeys: { letter: 'cristalito.letter.v1', db: 'cristalito-db', store: 'photos' },
};
