// Registro de plantillas.
//
// Para añadir una plantilla nueva:
//   1. Crea un archivo en esta carpeta que exporte por defecto un objeto con
//      { id, name, description, defaults, presets, controls, render(ctx) }
//      (`presets` es opcional: estilos de un clic, [{ name, style }]).
//      (mira header-list.js como ejemplo; `controls` genera solo el panel
//      de ajustes de la interfaz).
//   2. Impórtalo aquí y añádelo a ALL.
import headerList from './header-list.js';
import ticket from './ticket.js';
import twoColumns from './two-columns.js';
import setlist from './setlist.js';
import lineup from './lineup.js';
import terminal from './terminal.js';
import notes from './notes.js';
import coquette from './coquette.js';
import acid from './acid.js';
import bookIndex from './book-index.js';
import playlist from './playlist.js';
import vinyl from './vinyl.js';
import cassette from './cassette.js';
import polaroid from './polaroid.js';
import y2k from './y2k.js';
import fanzine from './fanzine.js';
import brutalist from './brutalist.js';
import artdeco from './artdeco.js';
import synthwave from './synthwave.js';
import bauhaus from './bauhaus.js';
import newspaper from './newspaper.js';
import trapGotico from './trap-gotico.js';
import flyerBarrio from './flyer-barrio.js';
import radioPop from './radio-pop.js';
import collageLs from './collage-ls.js';
import pop3d from './pop3d.js';
import comic from './comic.js';
import goldRecord from './gold-record.js';
import rockDuroTpl from './rock-duro.js';
import heavyTpl from './heavy.js';
import movidaTpl from './movida.js';
import popModernoTpl from './pop-moderno.js';
import flamencoTpl from './flamenco.js';
import urbanoTpl from './urbano.js';
import jazzTpl from './jazz.js';
import raveTpl from './rave.js';
import lofiTpl from './lofi.js';
import westernTpl from './western.js';
import clasicaTpl from './clasica.js';
import hiphop90Tpl from './hiphop90.js';
import indieTpl from './indie.js';
import boleroTpl from './bolero.js';
import verbenaTpl from './verbena.js';
import transgresivo, { ESCENA } from './transgresivo.js';
import boarding from './boarding.js';
import gameboy from './gameboy.js';
import postcard from './postcard.js';
import menu from './menu.js';
import basicas from './basicas.js';
import foto from './foto.js';
import collage from './collage.js';
import experimentales from './experimentales.js';
import generativas from './generativas.js';
import rehechasTipo from './rehechas-tipo.js';
import rehechasFoto from './rehechas-foto.js';
import rehechasLista from './rehechas-lista.js';
import revisionObjetos from './revision-objetos.js';
import revisionFoto from './revision-foto.js';
import revisionDibujo from './revision-dibujo.js';
import { addTextOn } from '../text-on.js';
import { addLibraryPresets } from '../style-library.js';
import { BUNDLED_FONTS } from '../fonts.js';

// Si una sale dos veces, vale la última (la de «revision»).
const REMAKES = [...new Map([...rehechasTipo, ...rehechasFoto, ...rehechasLista, ...revisionObjetos, ...revisionFoto, ...revisionDibujo].map((t) => [t.id, t])).values()];
// Sin duraciones no hay total: el separador se va con él.
for (const t of REMAKES) if (t.defaults.infoText) t.defaults = { ...t.defaults, infoText: t.defaults.infoText.replace(/([^[]) · \{total\}/, '$1[ · {total}]') };
const ALL = [headerList, ticket, twoColumns, setlist, lineup, terminal, notes, coquette, acid, bookIndex, playlist, y2k, vinyl, cassette, polaroid,
  fanzine, brutalist, artdeco, synthwave, bauhaus, newspaper, boarding, gameboy, postcard, menu, trapGotico, flyerBarrio, radioPop, collageLs, pop3d, comic, goldRecord,
  rockDuroTpl, heavyTpl, movidaTpl, popModernoTpl, flamencoTpl, urbanoTpl, jazzTpl, raveTpl, lofiTpl, westernTpl, clasicaTpl, hiphop90Tpl, indieTpl, boleroTpl, verbenaTpl,
  ...transgresivo, ...basicas, ...foto, ...collage, ...experimentales, ...generativas,
  ...REMAKES];

// Retiradas: ya no se ofrecen en ningún sitio (galería, estilos, asistente, al azar…), pero se
// siguen pintando, porque un proyecto guardado con ellas tiene que abrirse igual que siempre.
// Las que se han rehecho apuntan a la nueva; una plantilla que cambia de aspecto cambia de id.
// «Anillos» y «Duraciones» son ahora una sola, con siete representaciones.
export const REMADE = { ...Object.fromEntries(REMAKES.map((t) => [t.id.replace(/-2$/, ''), t.id])), 'x-anillos': 'b-duraciones-2' };
const RETIRED = new Set([...Object.keys(REMADE),
  'two-columns', 'lineup', 'terminal', 'notes', 'coquette', 'acid', 'playlist', 'y2k', 'cassette', 'polaroid', 'fanzine', 'synthwave', 'boarding', 'gameboy', 'postcard', 'menu',
  'radio-pop', 'collage-ls', 'pop3d', 'comic', 'gold-record', 'heavy', 'pop-moderno', 'urbano', 'rave', 'lofi', 'indie', 'hongo', 'naif', 'alambrada',
  'b-blanco', 'b-centrada', 'b-bloque', 'b-cuaderno', 'b-degradado', 'f-pelicula', 'f-circulo', 'f-ventana', 'f-revista', 'f-desenfoque', 'f-galeria',
  'c-polaroids', 'c-recortes', 'c-bento', 'c-franjas', 'x-onda', 'x-barras', 'x-led', 'x-prospecto', 'x-constelacion', 'x-ecualizador', 'x-pixel', 'x-carta',
  'book-index', 'c-dinamico', 'b-archivo', 'x-nutricion', 'g-espiro', 'x-reloj', 'clasica', 'flamenco', 'verbena', 'hiphop90', 'trap-gotico', 'flyer-barrio', 'movida', 'artdeco']);
/** Trece rehechas que se retiraron antes de publicarse: un proyecto que las lleve se abre con la de siempre. */
export const DROPPED = Object.fromEntries(['c-dinamico', 'b-archivo', 'x-nutricion', 'g-espiro', 'x-reloj', 'clasica', 'flamenco', 'verbena', 'hiphop90', 'trap-gotico', 'flyer-barrio', 'movida', 'artdeco'].map((id) => [`${id}-2`, id]));
export const isRetired = (id) => RETIRED.has(id) || !!DROPPED[id];

// Seis grupos para la galería. Una que no salga aquí conserva su `category`.
const CATEGORIES = {
  'Con letra': ['b-suiza', 'x-gigante-2', 'b-numeros-2', 'brutalist-2', 'b-ficha-2'],
  'Con foto': ['header-list-2', 'f-sangre-2', 'f-trama-2', 'f-duotono-2', 'f-mitad-2', 'b-editorial-2', 'c-contactos-2'],
  Objetos: ['ticket-2', 'vinyl-2', 'newspaper-2', 'setlist-2', 'x-salidas-2', 'x-metro-2'],
  'Con dibujo': ['g-trama-2', 'g-relieve', 'g-moare-2', 'g-corrientes', 'g-vidriera-2', 'g-azulejo', 'g-ciudad-2', 'b-duraciones-2'],
  'Por género': ['jazz-2', 'bolero-2', 'rock-duro-2', 'western-2', 'bauhaus-2'],
};
for (const [name, ids] of Object.entries(CATEGORIES)) for (const id of ids) { const t = ALL.find((x) => x.id === id); if (t) t.category = name; }

/** Las que se ofrecen, por grupos. */
export const TEMPLATES = [...Object.values(CATEGORIES).flat().map((id) => ALL.find((t) => t.id === id)).filter(Boolean),
  ...ALL.filter((t) => !RETIRED.has(t.id) && !Object.values(CATEGORIES).flat().includes(t.id))];
/** Todas, con las retiradas: sólo para abrir y pintar proyectos. */
export const ALL_TEMPLATES = ALL;

// Estilos de la biblioteca (paletas y parejas de letras) para cada plantilla.
for (const t of REMAKES) addTextOn(t.id, t.textOn, t.id.replace(/-2$/, ''));
addLibraryPresets(ALL, new Map(BUNDLED_FONTS.map((f) => [f.family, f])));

export function templateCategories() {
  const groups = new Map();
  for (const t of TEMPLATES) {
    const c = t.category || 'Clásicas';
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(t);
  }
  return [...groups.entries()].map(([name, templates]) => ({ name, templates }));
}

export function getTemplate(id) {
  const real = DROPPED[id] || id;
  return ALL.find((t) => t.id === real) || null;
}

// Plantillas que se enseñan como una sola, con una opción para pasar de una a otra.
const FAMILIES = { [ESCENA.id]: ESCENA };
/** La familia de una plantilla, con sus miembros, o null si va suelta. */
export function familyOf(tpl) {
  const f = !isRetired(tpl?.id) && FAMILIES[tpl?.family];
  return f ? { ...f, members: TEMPLATES.filter((t) => t.family === f.id) } : null;
}

/** Una por familia: la que está en uso (`current`) o, si no, la principal. */
export function onePerFamily(list, current = '') {
  return list.filter((t) => {
    const f = familyOf(t);
    return !f || t.id === (f.members.some((m) => m.id === current) ? current : f.first);
  });
}
export const TEMPLATE_COUNT = onePerFamily(TEMPLATES).length;

// Las que se enseñan primero, una o dos de cada tipo (notas en TEMPLATE-ART-AUDIT.md). Las
// doce primeras salen también en Inicio y en el asistente. Las demás siguen en «Todas».
export const FEATURED = ['header-list-2', 'b-suiza', 'jazz-2', 'g-trama-2', 'f-sangre-2', 'rock-duro-2', 'arbol-rojo-2', 'western-2', 'ticket-2', 'x-gigante-2',
  'g-relieve', 'bolero-2', 'x-metro-2', 'c-contactos-2', 'b-duraciones-2', 'bauhaus-2', 'g-vidriera-2', 'brutalist-2', 'vinyl-2'];
