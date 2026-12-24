// «Mete la hoja así»: escena de la impresora con la hoja de pegatinas
// entrando, vista en perspectiva tal y como hay que ponerla en la bandeja.
// Boca arriba se ven las pegatinas (las que se imprimen, pintadas); boca
// abajo se ve el dorso liso con una esquina levantada. Lo usan la pestaña
// «Pegatina» y el aviso que sale antes de imprimir.
import { h } from '../shared/dom.js';

const NS = 'http://www.w3.org/2000/svg';
const FACE_KEY = 'cdb-printer-face';

/** Por qué cara imprime la impresora: 'up' (la de arriba), 'down' o '' (sin saber). */
export function printerFace() {
  try { return localStorage.getItem(FACE_KEY) || ''; } catch { return ''; }
}
export function setPrinterFace(v) {
  try { localStorage.setItem(FACE_KEY, v || ''); } catch { /* sin almacenamiento */ }
}

const list = (a) => a.map((i) => i + 1).join(', ').replace(/, (\d+)$/, ' y $1');

/** Pasos para meter la hoja; lo que va entre ** sale en negrita. */
export function feedSteps(cfg, face = printerFace()) {
  const used = cfg.used || [];
  return [
    face === 'up' ? 'Pegatinas **hacia arriba**.'
      : face === 'down' ? 'Pegatinas **hacia abajo**: ves el papel liso del dorso.'
        : 'Pegatinas hacia la cara que imprime tu impresora. **Elígela abajo** y el dibujo te enseña cómo queda.',
    cfg.rotated ? 'Que entre primero el **borde de abajo**, el contrario a la pegatina 1.' : 'Que entre primero el **borde de arriba**, el de la pegatina 1.',
    cfg.selected.length ? `Se imprime en la pegatina **${list(cfg.selected)}**${used.length ? ` (la ${list(used)} ya está usada)` : ''}.` : 'No hay pegatinas elegidas: pincha en el dibujo de la hoja.',
    'Ajusta las guías de la bandeja a la hoja para que no entre torcida.',
  ];
}

/** Convierte «texto con **negrita**» en nodos. */
export function richText(text) {
  return text.split('**').map((part, i) => (i % 2 ? h('b', { text: part }) : document.createTextNode(part)));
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
  ink: '#3cb4e6', inkDark: '#167fae', used: '#d6d1c6', pencil: '#5c5a55', label: '#e9f1ee', shadow: 'rgba(5, 20, 15, .35)',
};

/**
 * Escena completa: impresora arriba y la hoja debajo, en perspectiva, con el
 * borde que entra primero pegado a la ranura.
 */
export function feedDiagram(cfg, face = printerFace()) {
  const W = 360;
  const H = 316;
  const svg = svgRoot(`0 0 ${W} ${H}`, feedSteps(cfg, face).join(' ').replace(/\*\*/g, ''));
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

  // La hoja (se dibuja después: su borde de entrada asoma bajo la ranura).
  const sheet = add('g', {});
  add('rect', { x: x0, y: y0, width: sw, height: sh, rx: 2, fill: down ? C.paperBack : C.paper, stroke: C.paperEdge, 'stroke-width': 1 }, sheet);
  if (down) add('rect', { x: x0, y: y0, width: sw, height: sh, rx: 2, fill: 'url(#fd-back)' }, sheet);

  // Dónde cae cada pegatina vista así (girada, o del revés si va boca abajo).
  const place = (sl) => {
    let x = cfg.rotated ? pw - sl.x : sl.x;
    const y = cfg.rotated ? ph - sl.y : sl.y;
    if (down) x = pw - x;
    return P(x, y);
  };
  cfg.slots.forEach((sl, i) => {
    const [cx, cy] = place(sl);
    const rx = R * s;
    const ry = R * s * k;
    const chosen = cfg.selected.includes(i);
    const used = (cfg.used || []).includes(i);
    if (down) {
      // Boca abajo no se ven: sólo su silueta, para saber dónde quedan.
      add('ellipse', { cx, cy, rx, ry, fill: chosen ? 'rgba(60, 180, 230, .16)' : 'none', stroke: chosen ? C.ink : '#cfcabf', 'stroke-width': chosen ? 1.4 : 1, 'stroke-dasharray': '4 3' }, sheet);
    } else {
      add('ellipse', { cx, cy, rx, ry, fill: used ? C.used : chosen ? C.ink : C.free, stroke: chosen ? C.inkDark : C.cut, 'stroke-width': 1 }, sheet);
      add('ellipse', { cx, cy, rx: Math.max(2, cfg.hole / 2) * s, ry: Math.max(2, cfg.hole / 2) * s * k, fill: C.paper, stroke: chosen ? C.inkDark : C.cut, 'stroke-width': 0.8 }, sheet);
      if (used) add('path', { d: `M ${cx - rx * 0.4} ${cy - ry * 0.4} L ${cx + rx * 0.4} ${cy + ry * 0.4} M ${cx + rx * 0.4} ${cy - ry * 0.4} L ${cx - rx * 0.4} ${cy + ry * 0.4}`, stroke: '#a9a397', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, sheet);
    }
    const color = down ? (chosen ? C.inkDark : '#a9a397') : chosen ? '#ffffff' : '#6f6a60';
    add('text', { x: cx, y: cy + ry * 0.62, 'text-anchor': 'middle', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-size': 13, 'font-weight': 800, fill: color }, sheet, String(i + 1));
  });

  if (down) {
    // Esquina levantada: debajo asoma la cara brillante de las pegatinas.
    const xr = x0 + sw;
    const yb = y0 + sh;
    add('path', { d: `M ${xr - 34} ${yb} L ${xr} ${yb} L ${xr} ${yb - 22} Z`, style: 'fill: var(--mat, #2b463f)' }, sheet);
    add('path', { d: `M ${xr - 34} ${yb} L ${xr} ${yb - 22} L ${xr - 30} ${yb - 28} Z`, fill: '#eaf3f6', stroke: C.paperEdge, 'stroke-width': 1, 'stroke-linejoin': 'round' }, sheet);
    add('path', { d: `M ${xr - 27} ${yb - 9} q 6 -9 15 -10`, fill: 'none', stroke: C.cut, 'stroke-width': 1 }, sheet);
    add('text', { x: x0 + sw / 2, y: y0 + sh / 2 + 4, 'text-anchor': 'middle', 'font-family': 'Inter, sans-serif', 'font-size': 10, 'font-weight': 600, fill: '#9a958a' }, sheet, 'dorso liso');
  } else {
    // «ARRIBA» a lápiz en el borde de arriba, donde no hay pegatina (girada,
    // queda abajo y del revés, como se vería de verdad).
    const top = !cfg.rotated;
    const [ax, ay] = P(top ? 34 : pw - 34, top ? 14 : ph - 14);
    add('text', { x: ax, y: ay + 4, 'text-anchor': 'middle', 'font-family': 'Caveat, cursive', 'font-size': 15, 'font-weight': 700, fill: C.pencil, transform: `rotate(${top ? -4 : 176} ${ax} ${ay})` }, sheet, 'ARRIBA');
  }

  // Ranura por delante del borde que entra, para que se vea «metida».
  add('rect', { x: x0 - 14, y: 74, width: sw + 28, height: 6, rx: 3, fill: C.slot });

  // Flecha de entrada y qué borde entra primero.
  const ax = x0 - 26;
  add('path', { d: `M ${ax} ${y0 + sh - 10} C ${ax - 6} ${y0 + sh * 0.5}, ${ax - 4} ${y0 + 30}, ${ax + 8} ${y0 + 2}`, fill: 'none', stroke: C.ink, 'stroke-width': 3, 'stroke-linecap': 'round', 'marker-end': 'url(#fd-arrow)' });
  const tag = cfg.rotated ? 'entra primero el borde de abajo' : 'entra primero el borde de arriba';
  const tw = tag.length * 5.6 + 20;
  const g = add('g', { transform: `translate(${(W - tw) / 2} ${y0 + sh + 12})` });
  add('rect', { width: tw, height: 22, rx: 11, fill: 'rgba(10, 25, 20, .55)' }, g);
  add('text', { x: tw / 2, y: 15, 'text-anchor': 'middle', 'font-family': 'Inter, sans-serif', 'font-size': 11, 'font-weight': 600, fill: C.label }, g, tag);

  if (!face) {
    const q = add('g', { transform: `translate(${x0 + sw - 6} ${y0 - 2})` });
    add('circle', { r: 11, fill: '#e8b94a' }, q);
    add('text', { y: 5, 'text-anchor': 'middle', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-size': 15, 'font-weight': 800, fill: '#2a2108' }, q, '?');
  }
  return svg;
}

/** Icono pequeño de la hoja boca arriba o boca abajo (para elegir la cara). */
function faceIcon(face) {
  const svg = svgRoot('0 0 40 26');
  const add = adder(svg);
  add('path', { d: 'M8 3h24l5 20H3z', fill: face === 'down' ? '#fbfbf9' : '#f7f5ef', stroke: '#9aa29f', 'stroke-width': 1, 'stroke-linejoin': 'round' });
  if (face === 'up') {
    add('ellipse', { cx: 24, cy: 9, rx: 6, ry: 3.6, fill: C.ink });
    add('ellipse', { cx: 15, cy: 17, rx: 6.6, ry: 4, fill: C.free, stroke: C.cut, 'stroke-width': 0.8 });
  } else {
    add('path', { d: 'M30 23h7l-2.2-8.6z', style: 'fill: var(--mat, #2b463f)' });
    add('path', { d: 'M30 23l4.8-8.6-6.4 2.2z', fill: '#eaf3f6', stroke: '#9aa29f', 'stroke-width': 0.8, 'stroke-linejoin': 'round' });
  }
  return svg;
}

/** Botones para decir por qué cara imprime la impresora. */
export function facePicker(onChange) {
  const current = printerFace();
  const opt = (face, text) => {
    const b = h('button', { type: 'button', class: current === face ? 'on' : '', 'aria-pressed': String(current === face) }, faceIcon(face), h('span', { text }));
    b.addEventListener('click', () => { setPrinterFace(face); onChange(face); });
    return b;
  };
  return h('div', { class: 'face-pick', role: 'group', 'aria-label': 'Por qué cara imprime tu impresora' },
    opt('up', 'Imprime la cara de arriba'),
    opt('down', 'Imprime la cara de abajo'));
}
