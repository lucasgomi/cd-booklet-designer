// Cómo se mete la hoja de pegatinas, con fotos y con las pegatinas de verdad:
//   feedPicture()  la hoja ya en la impresora, quieta
//   feedGuide()    los gestos, uno detrás de otro y con su explicación debajo
// Las fotos llevan la hoja en blanco a propósito: encima va lo que se ve en esa
// hoja, con la perspectiva de cada foto (shared/feed-scenes.js). Así valen para
// cualquier formato, para el dorso y para la hoja girada.
import { h } from '../shared/dom.js';
import { TRAYS, FLIP, LOAD, placer } from '../shared/feed-scenes.js';
import { artUrl, artFrames } from './art.js';
import { feedDiagram, feedSteps } from './feed-diagram.js';
import { designLayer } from './design-pics.js';
import { frameSequence } from './motion.js';

const W = 1200;
const NS = 'http://www.w3.org/2000/svg';
const PHOTO = { front: 'print.front-cassette', rear: 'print.rear-feed' };

/** Contorno y número de cada pegatina en una foto. */
function outlines(scene, cfg, back) {
  const place = placer(scene, cfg, back);
  const ring = (cx, cy, r) => `${Array.from({ length: 60 }, (_, i) => place(cx + r * Math.cos((i * Math.PI) / 30), cy + r * Math.sin((i * Math.PI) / 30)))
    .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}Z`;
  return cfg.slots.map((s, i) => {
    const cls = (cfg.used || []).includes(i) ? 'used' : cfg.selected.includes(i) ? 'on' : '';
    const R = cfg.diameter / 2;
    // Con el diseño puesto, el número va en el agujero, como sale impreso.
    const [tx, ty] = place(s.x, cls === 'on' ? s.y : s.y + (!!cfg.rotated === !!scene.low ? 1 : -1) * R * 0.58);
    return `<path class="slot ${cls}" d="${ring(s.x, s.y, R)}"/><path class="slot hole ${cls}" d="${ring(s.x, s.y, Math.max(5, cfg.hole / 2))}"/>
      <text class="n ${cls}" x="${tx.toFixed(1)}" y="${(ty + (cls === 'on' ? 10 : 15)).toFixed(1)}">${i + 1}${cls === 'used' ? ' ✕' : ''}</text>`;
  }).join('');
}

/** Las pegatinas sobre una foto. `.show(foto, dorso)` las pone como se ven en ella. */
function stickersOver(cfg, H) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const layer = designLayer(cfg, W, null, { H, over: svg });
  layer.show = (scene, back = !!scene?.back) => {
    layer.move(scene?.quad ? placer(scene, cfg, back) : null, { back, clip: scene?.clip });
    svg.setAttribute('class', `feed-over${back ? ' down' : ''}`);
    svg.innerHTML = scene?.quad ? outlines(scene, cfg, back) : '';
  };
  return layer;
}

/** La hoja ya metida. cfg: hoja (con `rotated`); p: perfil (feed y face). */
export function feedPicture(cfg, p) {
  const scene = TRAYS[p.feed];
  const url = scene && artUrl(PHOTO[p.feed]);
  if (!url) return feedDiagram(cfg, p);
  const over = stickersOver(cfg, scene.H);
  over.show(scene, p.face === 'down');
  return h('figure', { class: 'feed-pic feed-photo', role: 'img', 'aria-label': feedSteps(cfg, p).join(' ').replace(/\*\*/g, '') },
    h('img', { src: url, width: W, height: scene.H, alt: '', decoding: 'async' }), over);
}

/** ¿Hay que voltear o girar la hoja, o entra tal como se mira? */
export const hasGuide = (cfg, p) => p.face === 'down' || (!!p.face && !!cfg.rotated);

/**
 * Los gestos para colocar la hoja, en bucle. Girada se coge ya con la pegatina 1
 * abajo: es lo mismo que girarla después, con un movimiento menos.
 */
export function feedGuide(cfg, p) {
  const flip = artFrames('print.flip-sheet');
  const load = artFrames('print.load-cassette');
  if (!hasGuide(cfg, p) || !flip || !load) return feedPicture(cfg, p);
  const many = cfg.slots.length > 1;
  const side = cfg.rotated ? 'abajo' : 'arriba';
  const photo = (set, i, text, ms) => ({ src: (set === FLIP ? flip : load)[i], scene: set[i], text, ms });
  const turn = `Voltéala como la página de un libro: ves el dorso${many ? ` y la 1 sigue ${side}` : ''}.`;
  const hold = photo(FLIP, 0, `Coge la hoja con ${many ? `las pegatinas a la vista y la 1 ${side}` : 'la pegatina a la vista'}.`, 2600);
  const turned = p.face === 'down' ? [photo(FLIP, 1, turn, 420), photo(FLIP, 2, turn, 420), photo(FLIP, 3, turn, 2800)] : [];
  const frames = p.feed === 'front'
    ? [photo(LOAD, 0, 'Abre el cajón de delante y saca los folios.', 2200), hold, ...turned,
      photo(LOAD, 1, 'Déjala así dentro del cajón, sola.', 2200), photo(LOAD, 2, 'Arrima las guías a la hoja, sin apretarla.', 2600), photo(LOAD, 3, 'Cierra el cajón.', 2600)]
    : [hold, ...turned, { el: feedPicture(cfg, p), text: p.feed === 'rear' ? 'Métela así, de pie, en la bandeja de atrás.' : 'Métela así por la ranura, de una en una.', ms: 3600 }];
  const over = stickersOver(cfg, 800);
  // Quieta, la que mejor lo resume: la hoja en el cajón, con las guías.
  const key = frames.findIndex((f) => f.scene === LOAD[2]);
  return frameSequence({ frames, key: key < 0 ? frames.length - 1 : key, w: W, h: 800, label: 'Cómo colocar la hoja', over, onFrame: (f) => over.show(f.scene) });
}
