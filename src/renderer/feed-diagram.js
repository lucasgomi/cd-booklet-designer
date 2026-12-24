// Dibujo de cómo meter la hoja de pegatinas en la impresora: qué cara va
// hacia arriba, qué borde entra primero y en qué pegatinas se va a imprimir.
// Lo usan la pestaña «Pegatina» y el aviso que sale antes de imprimir.

const NS = 'http://www.w3.org/2000/svg';
const FACE_KEY = 'cdb-printer-face';

/** Por qué cara imprime la impresora: 'up' (la de arriba), 'down' o '' (sin saber). */
export function printerFace() {
  try { return localStorage.getItem(FACE_KEY) || ''; } catch { return ''; }
}
export function setPrinterFace(v) {
  try { localStorage.setItem(FACE_KEY, v || ''); } catch { /* sin almacenamiento */ }
}

/** Frases para meter la hoja tal y como sale en el dibujo. */
export function feedSteps(cfg, face = printerFace()) {
  const used = cfg.used || [];
  const list = (a) => a.map((i) => i + 1).join(', ').replace(/, (\d+)$/, ' y $1');
  return [
    face === 'up' ? 'Cara de las pegatinas hacia ARRIBA.'
      : face === 'down' ? 'Cara de las pegatinas hacia ABAJO (ves el papel blanco del dorso).'
        : 'Pegatinas hacia la cara que imprime tu impresora (dímelo en «Tu impresora imprime la cara…» y te lo dibujo exacto).',
    cfg.rotated ? 'Que entre primero el borde de ABAJO (el contrario a la pegatina 1).' : 'Que entre primero el borde de ARRIBA (el de la pegatina 1).',
    cfg.selected.length ? `Se imprime en la pegatina ${list(cfg.selected)}.` : 'No hay pegatinas elegidas.',
    used.length ? `Ya usadas: ${list(used)} (ahí no se imprime nada).` : 'Hoja nueva: todas las pegatinas libres.',
    'Ajusta las guías de la bandeja a la hoja para que no entre torcida.',
  ];
}

/**
 * SVG con la impresora arriba y la hoja debajo, vista desde arriba tal y
 * como hay que meterla (girada o boca abajo si toca).
 */
export function feedDiagram(cfg, face = printerFace()) {
  const { w, h } = cfg.page;
  const R = cfg.diameter / 2;
  const top = 46;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `-14 0 ${w + 28} ${h + top + 8}`);
  svg.setAttribute('class', 'feed-diagram');
  svg.setAttribute('role', 'img');
  const add = (tag, attrs, parent = svg, text = null) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const down = face === 'down';
  svg.setAttribute('aria-label', feedSteps(cfg, face).join(' '));

  // Impresora y flecha de entrada.
  add('rect', { x: -6, y: 2, width: w + 12, height: 20, rx: 4, fill: '#3a3f48', stroke: '#565d6a' });
  add('rect', { x: 12, y: 18, width: w - 24, height: 3, rx: 1.5, fill: '#15171b' });
  add('text', { x: w / 2, y: 14, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#d9dce2', 'letter-spacing': 1.5 }, svg, 'IMPRESORA');
  add('path', { d: `M ${w / 2} ${top - 4} L ${w / 2} ${26}`, stroke: '#f29c8f', 'stroke-width': 3, 'marker-end': 'url(#fd-arrow)' });
  const defs = add('defs', {});
  const m = add('marker', { id: 'fd-arrow', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 3, markerHeight: 3, orient: 'auto-start-reverse' }, defs);
  add('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#f29c8f' }, m);
  add('text', { x: w / 2 + 6, y: 38, 'font-size': 6, fill: '#f29c8f', 'font-weight': 700 }, svg, 'entra primero');

  // Hoja.
  const g = add('g', { transform: `translate(0 ${top})` });
  add('rect', { x: 0, y: 0, width: w, height: h, rx: 2, fill: down ? '#ffffff' : '#f4f1ea', stroke: '#9aa0ab', 'stroke-width': 0.8 }, g);
  const edgeText = cfg.rotated ? 'borde de ABAJO' : '▲ ARRIBA (pegatina 1)';
  add('text', { x: w / 2, y: 7, 'text-anchor': 'middle', 'font-size': 6, 'font-weight': 700, fill: '#5b616c' }, g, edgeText);

  cfg.slots.forEach((s, i) => {
    let x = cfg.rotated ? w - s.x : s.x;
    const y = cfg.rotated ? h - s.y : s.y;
    if (down) x = w - x; // boca abajo: se ve por detrás, al revés de izquierda a derecha
    const chosen = cfg.selected.includes(i);
    const used = (cfg.used || []).includes(i);
    add('circle', {
      cx: x, cy: y, r: R - 0.5,
      fill: used ? '#c9c4bb' : chosen ? '#4f7fd6' : (down ? 'none' : '#e4dfd4'),
      'fill-opacity': down ? 0.35 : 1,
      stroke: chosen ? '#2c5bb0' : '#8d919a', 'stroke-width': 0.8, 'stroke-dasharray': down ? '3 2' : 'none',
    }, g);
    add('circle', { cx: x, cy: y, r: Math.max(2, cfg.hole / 2), fill: down ? '#ffffff' : '#f4f1ea', stroke: '#8d919a', 'stroke-width': 0.6 }, g);
    if (used) {
      add('path', { d: `M ${x - R * 0.45} ${y - R * 0.45} L ${x + R * 0.45} ${y + R * 0.45} M ${x + R * 0.45} ${y - R * 0.45} L ${x - R * 0.45} ${y + R * 0.45}`, stroke: '#8d919a', 'stroke-width': 2 }, g);
    }
    add('text', { x, y: y + cfg.hole / 2 + 14, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: chosen ? '#ffffff' : '#4a4f58' }, g, String(i + 1));
    add('text', { x, y: y + cfg.hole / 2 + 23, 'text-anchor': 'middle', 'font-size': 6.5, 'font-weight': 700, fill: chosen ? '#ffffff' : '#4a4f58' }, g,
      used ? 'usada' : chosen ? 'SE IMPRIME' : 'libre');
  });
  add('text', { x: w / 2, y: h - 5, 'text-anchor': 'middle', 'font-size': 6.5, 'font-weight': 800, fill: down ? '#b4442f' : '#2f7a4f' }, g,
    face === 'up' ? 'PEGATINAS HACIA ARRIBA' : face === 'down' ? 'PEGATINAS HACIA ABAJO (ves el dorso)' : 'PEGATINAS HACIA LA CARA QUE IMPRIME');
  return svg;
}
