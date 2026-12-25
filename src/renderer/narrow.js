// Cuándo toca la maqueta del móvil: pantalla estrecha, o un móvil tumbado (ancho pero
// muy bajo y para el dedo). Es la misma condición que las `@media` de los estilos.
export const narrow = window.matchMedia('(max-width: 820px), (max-height: 500px) and (pointer: coarse)');
