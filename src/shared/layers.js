// Editor libre: capas encima de la plantilla (textos, formas, imágenes y QR).
// Las usan el editor, el PDF y el PNG, así que todo se mide en mm y se pinta
// con el mismo código. Cada capa va en un panel del librito («list», la
// página de la lista, o «cover», la portada) con coordenadas relativas a él:
// (x, y) es el centro, w y h el tamaño y rot el giro en grados.
import { h, fontStack, rgba } from './dom.js';
import { qrSvg } from './codes.js';
import { tidyGroups } from './layer-ops.js';

export const LAYER_TYPES = ['text', 'rect', 'ellipse', 'line', 'image', 'qr'];

export const LAYER_NAMES = {
  text: 'Texto', rect: 'Rectángulo', ellipse: 'Círculo', line: 'Línea', image: 'Imagen', qr: 'Código QR',
};

/** Pt → mm (la letra se elige en puntos, como en cualquier programa de diseño). */
export const PT_MM = 25.4 / 72;

let seq = 0;
export function layerId() {
  seq += 1;
  return `ly_${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

const BASE = { x: 60, y: 60, w: 40, h: 20, rot: 0, opacity: 1, hidden: false, locked: false, panel: 'list', name: '', group: '',
  shadow: false, shadowColor: '#000000', shadowBlur: 1, shadowX: 0.6, shadowY: 0.8, shadowOpacity: 0.45 };

const DEFAULTS = {
  text: { w: 70, h: 12, text: '{artista}', font: 'Inter', size: 18, weight: 700, italic: false, color: '#111111', align: 'center', upper: false, spacing: 0, lineHeight: 1.15, bg: '', pad: 0, outline: '', outlineW: 0.3 },
  rect: { w: 50, h: 30, fill: '#2bb3d9', stroke: '', strokeW: 0.5, radius: 0 },
  ellipse: { w: 30, h: 30, fill: '#e2766b', stroke: '', strokeW: 0.5 },
  line: { w: 60, h: 0.6, fill: '#111111' },
  image: { w: 40, h: 40, asset: null, fit: 'cover', radius: 0 },
  qr: { w: 22, h: 22, content: 'https://', color: '#000000', bg: '#ffffff', pad: 1.5 },
};

/** Capa nueva de un tipo, con valores razonables. */
export function makeLayer(type, props = {}) {
  if (!DEFAULTS[type]) throw new Error(`Tipo de capa desconocido: ${type}`);
  return { ...BASE, ...DEFAULTS[type], ...props, id: props.id || layerId(), type };
}

/** Completa una capa guardada (proyectos de otras versiones) o devuelve null si no vale. */
export function normalizeLayer(l) {
  if (!l || !DEFAULTS[l.type]) return null;
  const out = { ...BASE, ...DEFAULTS[l.type], ...l };
  for (const k of ['x', 'y', 'w', 'h', 'rot', 'opacity']) {
    out[k] = Number.isFinite(Number(out[k])) ? Number(out[k]) : BASE[k] ?? DEFAULTS[l.type][k];
  }
  out.w = Math.max(0.5, out.w);
  out.h = Math.max(0.1, out.h);
  out.opacity = Math.min(1, Math.max(0, out.opacity));
  if (out.panel !== 'cover' && !/^p\d{1,2}$/.test(out.panel)) out.panel = 'list';
  if (!out.id) out.id = layerId();
  if (typeof out.group !== 'string') out.group = '';
  return out;
}

export function normalizeLayers(list) {
  return Array.isArray(list) ? tidyGroups(list.map(normalizeLayer).filter(Boolean)) : [];
}

/** Nombre visible en la lista de capas. */
export function layerLabel(l) {
  if (l.name) return l.name;
  if (l.type === 'text') return (l.text || '').split('\n')[0].slice(0, 40) || LAYER_NAMES.text;
  return LAYER_NAMES[l.type];
}

const FIELD = /\{([\p{L}\d_]+)\}/gu;
/** Sustituye {artista}, {titulo}… en los textos. */
export function fillPlaceholders(text, values = {}) {
  return String(text ?? '').replace(FIELD, (m, k) => (Object.hasOwn(values, k) ? values[k] : m));
}

/** Campos escritos entre llaves que no existen (una errata: saldrían tal cual). */
export const unknownFields = (text, values) => [...new Set([...String(text ?? '').matchAll(FIELD)].filter(([, k]) => !Object.hasOwn(values, k)).map(([m]) => m))];

/** Caja que ocupa la capa (sin girar), en mm relativos a su panel. */
export function layerBox(l) {
  return { left: l.x - l.w / 2, top: l.y - l.h / 2, right: l.x + l.w / 2, bottom: l.y + l.h / 2, cx: l.x, cy: l.y };
}

/** Sombra de la capa: en los textos sigue la letra; en lo demás, la silueta. */
function applyShadow(el, l) {
  if (!l.shadow) return;
  const v = `${l.shadowX ?? 0.6}mm ${l.shadowY ?? 0.8}mm ${l.shadowBlur ?? 1}mm ${rgba(l.shadowColor || '#000000', l.shadowOpacity ?? 0.45)}`;
  if (l.type === 'text' && !l.bg) el.style.textShadow = v; else el.style.filter = `drop-shadow(${v})`;
}

/** Pinta una capa. ctx: { asset(id), values, editor, selected } */
export function renderLayer(l, ctx) {
  const wrap = h('div', {
    class: `cdb-layer cdb-layer-${l.type}${ctx.selected ? ' selected' : ''}${l.locked ? ' locked' : ''}`,
    'data-layer-id': l.id,
    style: {
      position: 'absolute', left: `${l.x}mm`, top: `${l.y}mm`, width: `${l.w}mm`,
      height: l.type === 'text' ? 'auto' : `${l.h}mm`,
      minHeight: l.type === 'text' ? `${l.h}mm` : null,
      transform: `translate(-50%, -50%) rotate(${l.rot || 0}deg)`,
      opacity: String(l.opacity ?? 1),
      pointerEvents: ctx.editor && !l.locked ? 'auto' : 'none',
      boxSizing: 'border-box',
    },
  });
  if (l.type === 'text') {
    Object.assign(wrap.style, {
      fontFamily: fontStack(l.font || 'Inter'), fontSize: `${(l.size || 12) * PT_MM}mm`, fontWeight: String(l.weight || 400),
      fontStyle: l.italic ? 'italic' : 'normal', color: l.color, textAlign: l.align || 'left',
      textTransform: l.upper ? 'uppercase' : 'none', letterSpacing: `${l.spacing || 0}em`, lineHeight: String(l.lineHeight || 1.15),
      whiteSpace: 'pre-wrap', overflowWrap: 'break-word', background: l.bg || 'transparent', padding: `${l.pad || 0}mm`,
      display: 'flex', flexDirection: 'column', justifyContent: 'center',
    });
    if (l.outline) { wrap.style.webkitTextStroke = `${(l.outlineW || 0.3) * 2}mm ${l.outline}`; wrap.style.paintOrder = 'stroke fill'; }
    wrap.appendChild(h('span', { text: fillPlaceholders(l.text, ctx.values) }));
  } else if (l.type === 'rect' || l.type === 'ellipse') {
    Object.assign(wrap.style, {
      background: l.fill || 'transparent',
      border: l.stroke ? `${l.strokeW || 0.3}mm solid ${l.stroke}` : 'none',
      borderRadius: l.type === 'ellipse' ? '50%' : `${l.radius || 0}mm`,
    });
  } else if (l.type === 'line') {
    wrap.style.background = l.fill || '#000';
  } else if (l.type === 'image') {
    const url = ctx.asset(l.asset);
    wrap.style.overflow = 'hidden';
    wrap.style.borderRadius = `${l.radius || 0}mm`;
    if (url) {
      wrap.appendChild(h('img', { src: url, draggable: false, style: { width: '100%', height: '100%', objectFit: l.fit || 'cover', display: 'block' } }));
    } else if (ctx.editor) {
      wrap.style.background = rgba('#888888', 0.25);
      wrap.appendChild(h('span', { class: 'cdb-layer-empty', text: 'Sin imagen' }));
    }
  } else if (l.type === 'qr') {
    Object.assign(wrap.style, { background: l.bg || 'transparent', padding: `${l.pad || 0}mm` });
    const size = Math.max(1, Math.min(l.w, l.h) - 2 * (l.pad || 0));
    const svg = qrSvg(l.content || ' ', { color: l.color || '#000', sizeMm: size });
    svg.style.margin = 'auto';
    wrap.style.display = 'flex';
    wrap.appendChild(svg);
  }
  applyShadow(wrap, l);
  if (ctx.editor && ctx.selected && !l.locked) {
    // Las cuatro esquinas escalan (la de abajo a la derecha es la principal).
    for (const c of ['tl', 'tr', 'bl']) wrap.appendChild(h('div', { class: `cdb-handle cdb-handle-corner cdb-handle-${c}`, 'data-handle': 'scale' }));
    for (const hd of ['scale', 'width', 'height', 'rotate']) {
      if (hd === 'height' && (l.type === 'text' || l.type === 'line')) continue;
      wrap.appendChild(h('div', { class: `cdb-handle cdb-handle-${hd}`, 'data-handle': hd }));
    }
  }
  return wrap;
}

/** Contenedor de capas de un panel (lo inserta render.js). */
export function renderLayerGroup(layers, panel, { left, editor, selected, asset, values }) {
  const group = h('div', {
    class: 'cdb-layers', 'data-panel': panel,
    style: { position: 'absolute', left: `${left}mm`, top: 0, width: '120mm', height: '120mm', pointerEvents: 'none' },
  });
  for (const l of layers) {
    if (l.panel !== panel || (l.hidden && !(editor && selected === l.id))) continue;
    const el = renderLayer(l, { asset, values, editor, selected: selected === l.id });
    if (l.hidden) el.style.opacity = '0.35'; // oculta pero elegida: se ve tenue sólo en el editor
    group.appendChild(el);
  }
  return group;
}
