// Registro de plantillas.
//
// Para añadir una plantilla nueva:
//   1. Crea un archivo en esta carpeta que exporte por defecto un objeto con
//      { id, name, description, defaults, presets, controls, render(ctx) }
//      (`presets` es opcional: estilos de un clic, [{ name, style }]).
//      (mira header-list.js como ejemplo; `controls` genera solo el panel
//      de ajustes de la interfaz).
//   2. Impórtalo aquí y añádelo a TEMPLATES.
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
import { addLibraryPresets } from '../style-library.js';
import { BUNDLED_FONTS } from '../fonts.js';

// `category` (opcional) agrupa las plantillas en la interfaz.
export const TEMPLATES = [headerList, ticket, twoColumns, setlist, lineup, terminal, notes, coquette, acid, bookIndex, playlist, y2k, vinyl, cassette, polaroid,
  fanzine, brutalist, artdeco, synthwave, bauhaus, newspaper, boarding, gameboy, postcard, menu, trapGotico, flyerBarrio, radioPop, collageLs, pop3d, comic, goldRecord,
  rockDuroTpl, heavyTpl, movidaTpl, popModernoTpl, flamencoTpl, urbanoTpl, jazzTpl, raveTpl, lofiTpl, westernTpl, clasicaTpl, hiphop90Tpl, indieTpl, boleroTpl, verbenaTpl,
  ...transgresivo, ...basicas, ...foto, ...collage, ...experimentales, ...generativas];

// Estilos de la biblioteca (paletas y parejas de letras) para cada plantilla.
addLibraryPresets(TEMPLATES, new Map(BUNDLED_FONTS.map((f) => [f.family, f])));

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
  return TEMPLATES.find((t) => t.id === id) || null;
}

// Plantillas que se enseñan como una sola, con una opción para pasar de una a otra.
const FAMILIES = { [ESCENA.id]: ESCENA };
/** La familia de una plantilla, con sus miembros, o null si va suelta. */
export function familyOf(tpl) {
  const f = FAMILIES[tpl?.family];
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
export const FEATURED = ['header-list', 'b-suiza', 'jazz', 'g-trama', 'f-sangre', 'rock-duro', 'b-editorial', 'arbol-rojo', 'flamenco', 'brutalist', 'x-gigante', 'g-relieve',
  'g-moare', 'g-azulejo', 'g-corrientes', 'g-vidriera', 'b-duraciones', 'b-numeros', 'book-index', 'x-salidas', 'x-anillos', 'bolero', 'f-mitad', 'c-contactos',
  'b-archivo', 'f-duotono', 'clasica', 'trap-gotico', 'flyer-barrio', 'western'];
