// Colocación de la hoja: escena de la impresora con la hoja de pegatinas
// entrando, vista en perspectiva tal y como hay que ponerla en la bandeja.
// Todo sale de la hoja y del perfil de la impresora (docs/rediseno/
// orientacion-papel.md): boca arriba se ven las pegatinas; boca abajo, el
// dorso con las siluetas en espejo.
import { tr } from './i18n.js';
import { h } from '../shared/dom.js';
import { designLayer } from './design-pics.js';

const NS = 'http://www.w3.org/2000/svg';
const list = (a) => a.map((i) => i + 1).join(', ');

const WHERE = {
  rear: 'Coloca la hoja en vertical en la **bandeja trasera**.',
  front: 'Abre el **cajón frontal** y coloca únicamente la hoja adhesiva.',
  manual: 'Introduce la hoja por la **ranura manual**. Una sola hoja cada vez.',
};

// En el cajón la hoja va en horizontal; en la bandeja trasera, en vertical.
const UP = { rear: 'Coloca la cara imprimible **hacia ti**, con las pegatinas a la vista.', other: 'Coloca la cara imprimible **hacia arriba**, con las pegatinas a la vista.' };
const DOWN = { rear: 'Coloca la cara imprimible **hacia atrás**, con el dorso visible.', other: 'Coloca la cara imprimible **hacia abajo**, con el dorso visible.' };

/** Pasos para colocar la hoja; lo que va entre ** sale en negrita. */
export function feedSteps(cfg, p) {
  const used = cfg.used || [];
  return [
    WHERE[p.feed] || 'Coloca únicamente la hoja adhesiva, sin papel debajo.',
    p.face === 'up' ? UP[p.feed] || UP.other
      : p.face === 'down' ? DOWN[p.feed] || DOWN.other
        : 'La cara por la que imprime esta impresora no está determinada: haz la **prueba de orientación**.',
    cfg.rotated ? 'Introduce primero el **borde inferior**, opuesto a la pegatina 1.' : 'Introduce primero el **borde superior**, junto a la pegatina 1.',
    cfg.selected.length ? `${cfg.selected.length > 1 ? `Pegatinas seleccionadas para imprimir: **${list(cfg.selected)}**.` : `Pegatina seleccionada para imprimir: **${list(cfg.selected)}**.`}${used.length ? ` Ya usadas: ${list(used)}.` : ''}` : 'No hay ninguna pegatina seleccionada.',
    'Ajusta las guías al ancho de la hoja para que no se desvíe.',
  ];
}

/** Convierte «texto con **negrita**» en nodos. */
export function richText(text) {
  return tr(text).split('**').map((part, i) => (i % 2 ? h('b', { text: part }) : document.createTextNode(part)));
}

function svgRoot(viewBox, label) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('role', 'img');
  if (label) svg.setAttribute('aria-label', label);
  return svg;
}
function adder(svg) {
  return (tag, attrs, parent = svg, text = null) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  };
}

// Colores de la escena (es un dibujo sobre la plancha: igual en los dos temas).
const C = {
  plastic: '#dfe4e2', plasticTop: '#eef1f0', plasticEdge: '#b7c0bd', slot: '#1b2220', led: '#5ec48f',
  paper: '#f7f5ef', paperBack: '#fbfbf9', paperEdge: '#c9c4b8', cut: '#bdb6a8', free: '#ebe7de',
  ink: '#1592D0', inkDark: '#0d6a99', used: '#d6d1c6', pencil: '#5c5a55', label: '#e9f1ee', shadow: 'rgba(5, 20, 15, .35)',
};

/**
 * Escena completa: impresora arriba y la hoja debajo, en perspectiva, con el
 * borde que entra primero pegado a la ranura.
 */
export function feedDiagram(cfg, p) {
  const { face } = p;
  const W = 360;
  const H = 322;
  const svg = svgRoot(`0 0 ${W} ${H}`, feedSteps(cfg, p).join(' ').replace(/\*\*/g, ''));
  svg.setAttribute('class', 'feed-scene');
  const add = adder(svg);
  const down = face === 'down';
  const { w: pw, h: ph } = cfg.page;
  const R = cfg.diameter / 2;

  // Hoja en perspectiva (aplastada en vertical, como vista sobre la mesa).
  const s = 204 / pw;
  const k = 0.6;
  const sw = pw * s;
  const sh = ph * s * k;
  const x0 = (W - sw) / 2;
  const y0 = 92;
  const P = (x, y) => [x0 + x * s, y0 + y * s * k];

  const defs = add('defs', {});
  const hatch = add('pattern', { id: 'fd-back', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' }, defs);
  add('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#e6e3da', 'stroke-width': 1.2 }, hatch);
  const arrowM = add('marker', { id: 'fd-arrow', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: 'auto-start-reverse' }, defs);
  add('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: C.ink }, arrowM);

  // Sombra de la hoja sobre la plancha.
  add('rect', { x: x0 + 4, y: y0 + 6, width: sw, height: sh, rx: 2, fill: C.shadow, style: 'filter: blur(3px)' });

  // Impresora: cuerpo, tapa, ranura y piloto.
  add('rect', { x: 36, y: 10, width: W - 72, height: 74, rx: 12, fill: C.plastic, stroke: C.plasticEdge, 'stroke-width': 1 });
  add('rect', { x: 36, y: 10, width: W - 72, height: 30, rx: 12, fill: C.plasticTop });
  add('rect', { x: 36, y: 32, width: W - 72, height: 10, fill: C.plasticTop });
  add('line', { x1: 48, y1: 42, x2: W - 48, y2: 42, stroke: C.plasticEdge, 'stroke-width': 1 });
  add('circle', { cx: W - 58, cy: 58, r: 3.2, fill: C.led });
  add('rect', { x: 56, y: 52, width: 46, height: 12, rx: 3, fill: '#c9d0cd' });
  add('rect', { x: x0 - 14, y: 74, width: sw + 28, height: 9, rx: 4.5, fill: C.slot });

  // Cajón frontal: la hoja descansa dentro de una bandeja que sale del cuerpo.
  if (p.feed === 'front') {
    add('path', { d: `M ${x0 - 16} 80 V ${y0 + sh + 6} q 0 6 6 6 H ${x0 + sw + 10} q 6 0 6 -6 V 80 Z`, fill: '#c3cbc8', stroke: C.plasticEdge, 'stroke-width': 1 });
  }
  // La hoja (se dibuja después: su borde de entrada asoma bajo la ranura).
  const sheet = add('g', {});
  add('rect', { x: x0, y: y0, width: sw, height: sh, rx: 2, fill: down ? C.paperBack : C.paper, stroke: C.paperEdge, 'stroke-width': 1 }, sheet);
  if (down) add('rect', { x: x0, y: y0, width: sw, height: sh, rx: 2, fill: 'url(#fd-back)' }, sheet);

  // Dónde cae cada pegatina vista así (girada, o del revés si va boca abajo).
  const at = (mx, my) => {
    let x = cfg.rotated ? pw - mx : mx;
    const y = cfg.rotated ? ph - my : my;
    if (down) x = pw - x;
    return P(x, y);
  };
  cfg.slots.forEach((sl, i) => {
    const [cx, cy] = at(sl.x, sl.y);
    const rx = R * s;
    const ry = R * s * k;
    const chosen = cfg.selected.includes(i);
    const used = (cfg.used || []).includes(i);
    if (down) {
      // Boca abajo no se ven: sólo su silueta, para saber dónde quedan.
      add('ellipse', { cx, cy, rx, ry, fill: chosen ? 'rgba(21, 146, 208, .16)' : 'none', stroke: chosen ? C.ink : '#cfcabf', 'stroke-width': chosen ? 1.4 : 1, 'stroke-dasharray': '4 3' }, sheet);
    } else {
      add('ellipse', { cx, cy, rx, ry, fill: used ? C.used : chosen ? C.ink : C.free, stroke: chosen ? C.inkDark : C.cut, 'stroke-width': 1 }, sheet);
      add('ellipse', { cx, cy, rx: Math.max(2, cfg.hole / 2) * s, ry: Math.max(2, cfg.hole / 2) * s * k, fill: C.paper, stroke: chosen ? C.inkDark : C.cut, 'stroke-width': 0.8 }, sheet);
      if (used) add('path', { d: `M ${cx - rx * 0.4} ${cy - ry * 0.4} L ${cx + rx * 0.4} ${cy + ry * 0.4} M ${cx + rx * 0.4} ${cy - ry * 0.4} L ${cx - rx * 0.4} ${cy + ry * 0.4}`, stroke: '#a9a397', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, sheet);
    }
    // Con el diseño puesto, el número va en el agujero, como sale impreso.
    add('text', { x: cx, y: chosen ? cy + 3.5 : cy + ry * 0.62, 'text-anchor': 'middle', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-size': chosen ? 10 : 13, 'font-weight': 800, fill: chosen ? C.inkDark : down ? '#a9a397' : '#6f6a60' }, sheet, String(i + 1));
  });

  if (down) {
    // Esquina levantada: debajo asoma la cara brillante de las pegatinas.
    const xr = x0 + sw;
    const yb = y0 + sh;
    add('path', { d: `M ${xr - 34} ${yb} L ${xr} ${yb} L ${xr} ${yb - 22} Z`, style: 'fill: var(--stage)' }, sheet);
    add('path', { d: `M ${xr - 34} ${yb} L ${xr} ${yb - 22} L ${xr - 30} ${yb - 28} Z`, fill: '#eaf3f6', stroke: C.paperEdge, 'stroke-width': 1, 'stroke-linejoin': 'round' }, sheet);
    add('path', { d: `M ${xr - 27} ${yb - 9} q 6 -9 15 -10`, fill: 'none', stroke: C.cut, 'stroke-width': 1 }, sheet);
    // En el centro o, si ahí hay una pegatina, cerca del borde de abajo.
    const free = cfg.slots.every((o) => Math.hypot(o.x - pw / 2, o.y - ph / 2) > 30);
    add('text', { x: x0 + sw / 2, y: y0 + (free ? sh / 2 + 4 : sh * 0.9), 'text-anchor': 'middle', 'font-family': 'Inter, sans-serif', 'font-size': 10, 'font-weight': 600, fill: '#9a958a' }, sheet, tr('dorso'));
  } else {
    // «ARRIBA» a lápiz en el borde de arriba, donde no hay pegatina (girada,
    // queda abajo y del revés, como se vería de verdad).
    const top = !cfg.rotated;
    const [ax, ay] = P(top ? 34 : pw - 34, top ? 14 : ph - 14);
    add('text', { x: ax, y: ay + 4, 'text-anchor': 'middle', 'font-family': 'Caveat, cursive', 'font-size': 15, 'font-weight': 700, fill: C.pencil, transform: `rotate(${top ? -4 : 176} ${ax} ${ay})` }, sheet, tr('ARRIBA'));
  }

  // Ranura por delante del borde que entra, para que se vea «metida».
  add('rect', { x: x0 - 14, y: 74, width: sw + 28, height: 6, rx: 3, fill: C.slot });

  // Flecha de entrada y qué borde entra primero.
  const ax = x0 - 32;
  add('path', { d: `M ${ax} ${y0 + sh - 10} C ${ax - 6} ${y0 + sh * 0.5}, ${ax - 4} ${y0 + 30}, ${ax + 8} ${y0 + 2}`, fill: 'none', stroke: C.ink, 'stroke-width': 3, 'stroke-linecap': 'round', 'marker-end': 'url(#fd-arrow)' });
  const tag = tr(cfg.rotated ? 'Borde de entrada: inferior' : 'Borde de entrada: superior');
  const tw = tag.length * 5.6 + 20;
  const g = add('g', { transform: `translate(${(W - tw) / 2} ${y0 + sh + 18})` });
  add('rect', { width: tw, height: 22, rx: 11, fill: 'rgba(10, 25, 20, .55)' }, g);
  add('text', { x: tw / 2, y: 15, 'text-anchor': 'middle', 'font-family': 'Inter, sans-serif', 'font-size': 11, 'font-weight': 600, fill: C.label }, g, tag);

  if (!face) {
    const q = add('g', { transform: `translate(${x0 + sw - 6} ${y0 - 2})` });
    add('circle', { r: 11, fill: '#e8b94a' }, q);
    add('text', { y: 5, 'text-anchor': 'middle', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-size': 15, 'font-weight': 800, fill: '#2a2108' }, q, '?');
  }
  return h('div', { class: 'feed-pic' }, svg, designLayer(cfg, W, at, { back: down }));
}
