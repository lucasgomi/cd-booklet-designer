// Editor libre: capas encima de la plantilla (textos, formas, imágenes, QR y gráficos
// generativos). Las usan el editor, el PDF y el PNG, así que todo se mide en mm y se pinta
// con el mismo código. Cada capa va en un panel con coordenadas relativas a él: «list» (la
// página de la lista), «cover» (la portada), «pN» (una página libre), «tray» (la contraportada,
// sin los lomos) o «cd» (la pegatina, en una caja de 120 × 120 sea cual sea su diámetro).
// (x, y) es el centro, w y h el tamaño y rot el giro en grados.
import { h, fontStack, rgba } from './dom.js';
import { qrSvg } from './codes.js';
import { tidyGroups } from './layer-ops.js';
import { cleanAudio, cleanParams, generatorEl, getGenerator } from './generators/index.js';
import { getShape, shapeSvg } from './shapes.js';
import { normalizeView } from './photo-view.js';
import { cleanPath, clipOf } from './trace.js';

export const LAYER_NAMES = {
  text: 'Texto', rect: 'Rectángulo', ellipse: 'Círculo', line: 'Línea', image: 'Imagen', qr: 'Código QR', shape: 'Forma', gen: 'Gráfico generativo',
};

/** Pt → mm (la letra se elige en puntos, como en cualquier programa de diseño). */
export const PT_MM = 25.4 / 72;

let seq = 0;
export function layerId() {
  seq += 1;
  return `ly_${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

const BASE = { x: 60, y: 60, w: 40, h: 20, rot: 0, opacity: 1, hidden: false, locked: false, panel: 'list', name: '', group: '', tpl: false,
  shadow: false, shadowColor: '#000000', shadowBlur: 1, shadowX: 0.6, shadowY: 0.8, shadowOpacity: 0.45 };

const DEFAULTS = {
  text: { w: 70, h: 12, text: '{artista}', font: 'Inter', size: 18, weight: 700, italic: false, color: '#111111', align: 'center', upper: false, spacing: 0, lineHeight: 1.15, bg: '', pad: 0, outline: '', outlineW: 0.3 },
  rect: { w: 50, h: 30, fill: '#2bb3d9', stroke: '', strokeW: 0.5, radius: 0 },
  ellipse: { w: 30, h: 30, fill: '#e2766b', stroke: '', strokeW: 0.5 },
  line: { w: 60, h: 0.6, fill: '#111111' },
  // mask: el trazado del marco (trace.js) y maskId, de qué forma salió; view: su propio encuadre.
  image: { w: 40, h: 40, asset: null, fit: 'cover', radius: 0, mask: '', maskId: '', view: null, stroke: '', strokeW: 0.5 },
  qr: { w: 22, h: 22, content: 'https://', color: '#000000', bg: '#ffffff', pad: 1.5 },
  // shape: 'custom' es una forma unida o importada, con su trazado en `d`.
  shape: { w: 30, h: 30, shape: 'star5', d: '', fill: '#e2766b', stroke: '', strokeW: 0.5 },
  // asset: la foto, si el generador la usa; audio: la señal ya medida (generators/index.js).
  gen: { w: 60, h: 60, gen: 'moare', params: {}, asset: null, audio: null, clip: 'rect', radius: 0, mask: '', maskId: '', view: null },
};

/**
 * Páginas convertidas en piezas (`state.detached`): { panel: { bg, tracks } }. Ahí la plantilla
 * no pinta nada, sólo el fondo; `tracks` es cuántas canciones había, para avisar si cambian.
 */
export function normalizeDetached(d) {
  const out = {};
  for (const panel of ['list', 'cover', 'tray', 'cd']) {
    const v = d?.[panel];
    if (v && typeof v === 'object') out[panel] = { bg: /^#[0-9a-f]{3,8}$/i.test(v.bg) ? v.bg : '#ffffff', tracks: Number(v.tracks) || 0 };
  }
  return out;
}

/** Medida de cada panel en mm. */
export const panelSize = (panel) => (panel === 'tray' ? { w: 138, h: 118 } : { w: 120, h: 120 });
const PANEL = /^(list|cover|tray|cd|p\d{1,2})$/;

/** Capa nueva de un tipo, con valores razonables. */
export function makeLayer(type, props = {}) {
  if (!DEFAULTS[type]) throw new Error(`Tipo de capa desconocido: ${type}`);
  const l = { ...BASE, ...DEFAULTS[type], ...props, id: props.id || layerId(), type };
  if (type === 'gen') l.params = cleanParams(l.gen, l.params);
  return l;
}

/** Completa una capa guardada (proyectos de otras versiones) o devuelve null si no vale. */
export function normalizeLayer(l) {
  if (!l || !DEFAULTS[l.type]) return null;
  if (l.type === 'gen' && !getGenerator(l.gen)) return null;
  if (l.type === 'shape' && !getShape(l.shape) && !(l.shape === 'custom' && cleanPath(l.d))) return null;
  const out = { ...BASE, ...DEFAULTS[l.type], ...l };
  for (const k of ['x', 'y', 'w', 'h', 'rot', 'opacity']) {
    out[k] = Number.isFinite(Number(out[k])) ? Number(out[k]) : BASE[k] ?? DEFAULTS[l.type][k];
  }
  out.w = Math.max(0.5, out.w);
  out.h = Math.max(0.1, out.h);
  out.opacity = Math.min(1, Math.max(0, out.opacity));
  if (!PANEL.test(out.panel)) out.panel = 'list';
  if (l.type === 'gen') { out.params = cleanParams(out.gen, out.params); out.audio = cleanAudio(out.audio); out.clip = out.clip === 'circle' ? 'circle' : 'rect'; }
  if ('mask' in out) { out.mask = cleanPath(out.mask); out.maskId = out.mask ? String(out.maskId || 'custom').slice(0, 40) : ''; out.view = normalizeView(out.view); }
  if (l.type === 'shape') out.d = l.shape === 'custom' ? cleanPath(l.d) : '';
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
  if (l.type === 'gen') return getGenerator(l.gen)?.name || LAYER_NAMES.gen;
  if (l.type === 'shape') return getShape(l.shape)?.name || 'Forma a medida';
  return LAYER_NAMES[l.type];
}

const SONG = /^(cancion|duracion)\d+$/; // la de una canción que ya no está sale vacía
const FIELD = /\{([\p{L}\d_]+)\}/gu;
/** Sustituye {artista}, {titulo}… en los textos. */
export function fillPlaceholders(text, values = {}) {
  return String(text ?? '').replace(FIELD, (m, k) => (Object.hasOwn(values, k) ? values[k] : SONG.test(k) ? '' : m));
}

/** Los campos de una capa: los del disco y los de cada canción ({cancion1}, {duracion1}). */
export function layerValues(values, tracks = []) {
  const out = { ...values };
  for (const t of tracks) { out[`cancion${t.number}`] = t.title; out[`duracion${t.number}`] = t.duration || ''; }
  return out;
}

/** Campos escritos entre llaves que no existen (una errata: saldrían tal cual). */
export const unknownFields = (text, values) => [...new Set([...String(text ?? '').matchAll(FIELD)].filter(([, k]) => !Object.hasOwn(values, k) && !SONG.test(k)).map(([m]) => m))];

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

/** El marco de una capa: su sitio, su tamaño y su giro. */
function layerFrame(l, ctx) {
  return h('div', {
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
}

function addHandles(wrap, l) {
  // Las cuatro esquinas escalan (la de abajo a la derecha es la principal).
  for (const c of ['tl', 'tr', 'bl']) wrap.appendChild(h('div', { class: `cdb-handle cdb-handle-corner cdb-handle-${c}`, 'data-handle': 'scale' }));
  for (const hd of ['scale', 'width', 'height', 'rotate']) {
    if (hd === 'height' && (l.type === 'text' || l.type === 'line')) continue;
    wrap.appendChild(h('div', { class: `cdb-handle cdb-handle-${hd}`, 'data-handle': hd }));
  }
}

/** Sólo el marco y los tiradores: en el CD van encima, porque el disco recorta lo que se sale. */
export function layerGhost(l) {
  const wrap = layerFrame(l, { editor: true, selected: true });
  wrap.classList.add('cdb-layer-ghost');
  if (!l.locked) addHandles(wrap, l);
  return wrap;
}

/** El recorte de una foto o de un gráfico: su marco, un círculo o las esquinas. */
export const frameCss = (l) => (l.mask ? { clipPath: clipOf(l.mask) } : { borderRadius: l.clip === 'circle' ? '50%' : `${l.radius || 0}mm` });

/** Pinta una capa. ctx: { asset(id), values, tracks, views, editor, selected } */
export function renderLayer(l, ctx) {
  const wrap = layerFrame(l, ctx);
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
    const box = h('div', { style: { position: 'absolute', inset: 0, overflow: 'hidden', ...frameCss(l) } });
    if (url) {
      const img = h('img', { src: url, draggable: false, style: { width: '100%', height: '100%', objectFit: l.fit || 'cover', display: 'block' } });
      const v = l.fit === 'cover' ? normalizeView(l.view) : null;
      if (v) { img.style.objectPosition = `${v.x}% ${v.y}%`; if (v.z > 1) { img.style.transformOrigin = `${v.x}% ${v.y}%`; img.style.transform = `scale(${v.z})`; } }
      box.appendChild(img);
    } else if (ctx.editor) {
      box.style.background = rgba('#888888', 0.25);
      box.appendChild(h('span', { class: 'cdb-layer-empty', text: 'Sin imagen' }));
    }
    wrap.appendChild(box);
    if (l.stroke && l.strokeW) {
      wrap.appendChild(l.mask
        ? h('div', { style: { position: 'absolute', inset: 0 }, innerHTML: shapeSvg({ d: l.mask }, { fill: '', stroke: rgba(l.stroke), width: l.strokeW, w: l.w, h: l.h }) })
        : h('div', { style: { position: 'absolute', inset: 0, boxSizing: 'border-box', border: `${l.strokeW}mm solid ${l.stroke}`, borderRadius: `${l.radius || 0}mm` } }));
    }
  } else if (l.type === 'qr') {
    Object.assign(wrap.style, { background: l.bg || 'transparent', padding: `${l.pad || 0}mm` });
    const size = Math.max(1, Math.min(l.w, l.h) - 2 * (l.pad || 0));
    const svg = qrSvg(l.content || ' ', { color: l.color || '#000', sizeMm: size });
    svg.style.margin = 'auto';
    wrap.style.display = 'flex';
    wrap.appendChild(svg);
  } else if (l.type === 'shape') {
    wrap.innerHTML = shapeSvg(l.shape === 'custom' ? { d: l.d } : l.shape, { fill: l.fill ? rgba(l.fill) : '', stroke: l.stroke ? rgba(l.stroke) : '', width: l.strokeW || 0, w: l.w, h: l.h });
  } else if (l.type === 'gen') {
    const url = ctx.asset(l.asset);
    const clip = h('div', { style: { position: 'absolute', inset: 0, overflow: 'hidden', ...frameCss(l) } },
      generatorEl(l.gen, l.params, { w: l.w, h: l.h }, { tracks: ctx.tracks, photo: url ? { id: l.asset, url } : null, view: l.view || ctx.views?.[l.asset], audio: l.audio, editor: ctx.editor }));
    wrap.appendChild(clip);
  }
  applyShadow(wrap, l);
  if (ctx.editor && ctx.selected && !l.locked) addHandles(wrap, l);
  return wrap;
}

/** Contenedor de capas de un panel (lo inserta render.js). */
export function renderLayerGroup(layers, panel, { left = 0, editor, selected, asset, values, tracks, views }) {
  const size = panelSize(panel);
  const group = h('div', {
    class: 'cdb-layers', 'data-panel': panel,
    style: { position: 'absolute', left: `${left}mm`, top: 0, width: `${size.w}mm`, height: `${size.h}mm`, pointerEvents: 'none' },
  });
  for (const l of layers) {
    if (l.panel !== panel || (l.hidden && !(editor && selected === l.id))) continue;
    const el = renderLayer(l, { asset, values, tracks, views, editor, selected: selected === l.id });
    if (l.hidden) el.style.opacity = '0.35'; // oculta pero elegida: se ve tenue sólo en el editor
    group.appendChild(el);
  }
  return group;
}
