// Las que estaban bien salvo por la lista: en dos columnas dejaban media hoja vacía con un
// disco normal. Aquí va en una, más grande, y pasa a dos cuando hay muchas canciones.
import rockDuro from './rock-duro.js';
import { over } from './covers.js';
import transgresivo from './transgresivo.js';

const ONE_COLUMN = 16; // canciones que caben cómodas en una columna

// En el CD, el aro del texto (y el lomo) con el color del suelo de cada escena y el rótulo de la portada.
const RIM = { 'arbol-rojo': 'ground', carretera: 'asphalt', 'luna-llena': 'hills2' };
const rimInk = (tpl, s) => over(s[RIM[tpl.id]], s.logo, s.logoEdge);

const oneColumn = (tpl) => ({
  ...tpl,
  id: `${tpl.id}-2`,
  ...(RIM[tpl.id] ? { discText: (s) => ({ color: rimInk(tpl, s), band: s[RIM[tpl.id]] }), spine: (s) => ({ bg: s[RIM[tpl.id]], ink: rimInk(tpl, s) }) } : {}),
  // La luna, detrás de la lista: arriba tapaba el título.
  render: (ctx) => tpl.render({ ...ctx, style: { ...ctx.style, _cols: ctx.tracks.length <= ONE_COLUMN ? 1 : 2, _lowMoon: true } }),
});

const scenes = ['arbol-rojo', 'carretera', 'luna-llena', 'ley-latina'].map((id) => transgresivo.find((t) => t.id === id));

export default [rockDuro, ...scenes].map(oneColumn);
