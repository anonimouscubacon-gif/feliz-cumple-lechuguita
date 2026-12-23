/**
 * Configuración editable del regalo.
 * - `letter`: texto de la carta. También se puede editar en vivo desde el teléfono (localStorage).
 */
export const Configuration = {
  name: 'Lechuguita 💜💫',
  nameClean: 'Lechuguita',
  title: '¡Feliz Cumpleaños!',
  letter: {
    title: '¡Feliz cumpleaños, Lechuguita! 💜💫',
    body:
      'Hoy es un día muy especial y no quería dejarlo pasar sin recordarte lo valiosa que eres. Agradezco de verdad los buenos momentos compartidos y me da muchísimo gusto poder seguir celebrando tu vida, viéndote crecer, brillar y avanzar hacia todo lo bonito que viene para ti.\n\n' +
      'En este nuevo año de vida te deseo todo lo mejor de corazón. Que nunca te falten motivos para sonreír, que cada meta que te propongas se cumpla paso a paso y que la vida te rodee siempre de paz, alegría y personas que sepan valorar la luz tan especial que tienes. Nunca pierdas esa esencia tuya que te hace única.\n\n' +
      'Ojalá este nuevo capítulo te traiga sorpresas increíbles, tranquilidad en los días difíciles y momentos de esos que se quedan guardados para siempre. Te mereces lo mejor en cada paso que des, porque tienes un corazón enorme y una forma de ser que deja huella en quienes tenemos la suerte de conocerte.\n\n' +
      'Disfruta muchísimo tu día, celébralo a lo grande como te mereces y recuerda que aquí siempre vas a contar con un amigo que se alegra sinceramente por tus logros y que te desea toda la felicidad del mundo.......\n' +
      'ahhhhhh, por si pensabas que todo iba ser una carta bonia, espero que cuando salgas a la calle, te cague una paloma 💫\n' +
      '¡Que tengas un cumpleaños inolvidable! 💜💫',
    sign: '',
  },
  timing: {
    // Segundos de cada escena (6 escenas continuas: Cofre, Apertura, Tesoros, Pastel, Carta, Cierre)
    scenes: [0, 2.6, 5.4, 6.7, 10.2, 13.8],
    total: 16.133,
  },
  quality: { maxPixelRatio: 2, minPixelRatio: 0.75, lowFps: 38, highFps: 57 },
  storageKeys: { letter: 'lechuguita.letter.v1' },
};
