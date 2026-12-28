// «Convertir en piezas»: pasa el diseño de una página a capas sueltas que se mueven, se
// cambian y se borran. No hay una versión aparte de cada plantilla: se pinta la página de
// siempre fuera de la vista y se lee lo pintado. Lo que tiene pieza propia (textos, fotos,
// rectángulos, líneas, gráficos generativos) sale como tal; los dibujos, como imagen en
// vectores; y lo que no se puede separar (recortes, degradados), como imagen a 300 ppp.
//
// La página queda en `state.detached[panel]` con su color de fondo, y las piezas llevan
// `tpl: true` para poder volver a la plantilla.
import { store, commit, addAsset } from './store.js';
import { h } from '../shared/dom.js';
import { newId } from '../shared/tracklist.js';
import { makeLayer, panelSize, layerValues, PT_MM } from '../shared/layers.js';
import { renderSheet, renderFitted, mountSheet, whenReady, prepareTracks, scaledState } from '../shared/render.js';
import { renderTray, fitTray, TRAY } from '../shared/tray.js';
import { drawDesignFace } from '../shared/disc-label.js';
import { currentStyle, placeholderValues } from '../shared/model.js';
import { selectLayer } from './panels/layers.js';
import { fontCss, loadHtmlToImage } from './font-embed.js';

const MM = 96 / 25.4;
const BAKE = 300 / 96; // lo que no se puede separar, a 300 puntos por pulgada
const round = (v) => +v.toFixed(2);

/** Un color de CSS en { hex, a }, o null si no pinta nada. */
function colorOf(css) {
  const m = /^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?\)$/.exec(css || '');
  if (!m) return null;
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : Number(m[4]);
  return a < 0.01 ? null : { hex: `#${m.slice(1, 4).map((v) => Math.round(Number(v)).toString(16).padStart(2, '0')).join('')}`, a };
}

/** La página de la plantilla, sin capas ni stickers, montada en `host`. Devuelve su caja. */
function paintPanel(panel, host) {
  const { state: full, assets } = store;
  const { [panel]: _gone, ...others } = full.detached || {};
  const state = { ...full, layers: [], detached: others, images: { ...full.images, stickers: [] } };
  const mount = (el) => mountSheet(host, el);
  if (panel === 'cd') {
    mount(drawDesignFace(state, assets));
    return { box: host.firstElementChild, state };
  }
  if (panel === 'cover') {
    mount(renderSheet({ ...state, booklet: { ...state.booklet, enabled: true, pages: 0 } }, assets, { face: 'cover' }));
    return { box: host.querySelector('.cdb-panel-cover'), state };
  }
  const alone = { ...state, booklet: { ...state.booklet, enabled: false, pages: 0 } };
  const fit = renderFitted(alone, assets, {}, mount);
  if (panel === 'tray') {
    const own = fitTray(state, assets, fit, mount);
    mount(renderTray(own, assets));
    return { box: host.querySelector('.cdb-panel-list'), state: own };
  }
  return { box: host.querySelector('.cdb-panel-list'), state: scaledState(alone, fit.scale, fit.cols) };
}

/** Los textos que son un dato del disco se quedan unidos a él. */
function linker(state) {
  const style = currentStyle(state);
  const tracks = prepareTracks(state, style);
  const values = placeholderValues(state, style);
  const pairs = Object.entries(values).filter(([k, v]) => v && ['titulo', 'artista', 'fecha', 'total', 'disco'].includes(k) && String(v).length > 2).sort((a, b) => b[1].length - a[1].length);
  const all = layerValues(values, tracks);
  return (text, el) => {
    const plain = text.trim();
    const row = el.closest('[data-track-index]');
    const same = (v) => (plain === v ? { upper: false } : v && plain === String(v).toUpperCase() ? { upper: true } : null);
    if (row) {
      const n = Number(row.dataset.trackIndex) + 1;
      const hit = same(all[`cancion${n}`]);
      if (hit) return { text: `{cancion${n}}`, ...hit, track: n };
    }
    for (const [k, v] of pairs) { const hit = same(v); if (hit) return { text: `{${k}}`, ...hit }; }
    if (/^\d+:\d\d/.test(plain)) {
      // La duración que está en la fila de su canción.
      for (let up = el, i = 0; up && i < 4; up = up.parentElement, i += 1) {
        const marks = [...up.querySelectorAll('[data-track-index]')];
        if (marks.length > 1) break;
        const n = marks.length ? Number(marks[0].dataset.trackIndex) + 1 : 0;
        if (n && all[`duracion${n}`] === plain) return { text: `{duracion${n}}`, upper: false, track: n };
      }
    }
    // Un dato dentro de una frase («Artista · 2026»).
    let out = plain;
    let upper = false;
    for (const [k, v] of pairs) {
      if (out.includes(v)) out = out.split(v).join(`{${k}}`);
      else if (plain === plain.toUpperCase() && out.includes(v.toUpperCase())) { out = out.split(v.toUpperCase()).join(`{${k}}`); upper = true; }
    }
    // «26 canciones»: el número también es un dato.
    out = out.replace(/\d+(?= (?:canciones|temas|pistas|cortes|tracks|songs)\b)/i, (m) => (m === values.pistas ? '{pistas}' : m));
    return { text: out, upper };
  };
}

/** Por debajo o por encima según `z-index`, y si no, en el orden de la página. */
const stacked = (el) => [...el.children].map((c, i) => {
  const cs = getComputedStyle(c);
  return { c, i, z: cs.position === 'static' && !/flex|grid/.test(getComputedStyle(el).display) ? 0 : Number(cs.zIndex) || 0 };
}).sort((a, b) => a.z - b.z || a.i - b.i).map((x) => x.c);

const INLINE = /^(inline|contents)$/;
const isText = (n) => n.nodeType === 3 && /\S/.test(n.data);

class Reader {
  constructor(box, panel, state) {
    this.box = box;
    this.panel = panel;
    this.link = linker(state);
    this.at = box.getBoundingClientRect();
    this.size = panelSize(panel);
    this.layers = [];
    this.assets = {};
    this.bg = null;
    this.groups = new Map();
  }

  /** Centro (mm), tamaño sin girar y giro de una caja pintada. */
  place(rect, w, hgt, t) {
    return { x: round((rect.left + rect.width / 2 - this.at.left) / MM), y: round((rect.top + rect.height / 2 - this.at.top) / MM), w: round((w * t.scale) / MM), h: round((hgt * t.scale) / MM), rot: round(t.rot) };
  }

  push(type, props, opacity, track) {
    if (props.w < 0.05 || props.h < 0.05) return;
    const group = track ? this.groups.get(track) || this.groups.set(track, newId('gr')).get(track) : '';
    // Un dibujo a toda página se quedaría con todos los toques: nace bloqueado.
    const locked = type !== 'text' && props.w >= this.size.w - 0.5 && props.h >= this.size.h - 0.5;
    this.layers.push(makeLayer(type, { panel: this.panel, tpl: true, locked, opacity: +opacity.toFixed(3), group, ...props }));
  }

  assetOf(url) {
    const known = Object.entries(store.assets).find(([, v]) => v === url);
    if (known) return known[0];
    const mine = Object.entries(this.assets).find(([, v]) => v === url);
    if (mine) return mine[0];
    const id = newId('img');
    this.assets[id] = url;
    return id;
  }

  fills(rect, clip) { return !!clip && Math.abs(clip.width - rect.width) < 1.5 && Math.abs(clip.height - rect.height) < 1.5; }

  /** ¿Se sale de lo que recorta su caja? Lo que recorta la propia página no cuenta. */
  cut(rect, clip) {
    if (!clip) return false;
    // Un hueco redondo sólo vale si la pieza es justo ese hueco.
    if (clip.masked || (clip.radius > 1 && !this.fills(rect, clip))) return true;
    const tol = 0.3 * MM;
    const inPage = { l: Math.max(rect.left, this.at.left), t: Math.max(rect.top, this.at.top), r: Math.min(rect.right, this.at.right), b: Math.min(rect.bottom, this.at.bottom) };
    return inPage.l < clip.left - tol || inPage.t < clip.top - tol || inPage.r > clip.right + tol || inPage.b > clip.bottom + tol;
  }

  /** Lo que no se puede separar, tal como se ve. `only`: sin sus hijos (sólo el fondo). */
  async bake(el, { only = false, clip = null, opacity = 1 } = {}) {
    const lib = await loadHtmlToImage();
    const rect = el.getBoundingClientRect();
    const seen = { l: Math.max(rect.left, this.at.left, clip?.left ?? -1e9), t: Math.max(rect.top, this.at.top, clip?.top ?? -1e9), r: Math.min(rect.right, this.at.right, clip?.right ?? 1e9), b: Math.min(rect.bottom, this.at.bottom, clip?.bottom ?? 1e9) };
    const [w, hgt] = [seen.r - seen.l, seen.b - seen.t];
    if (w < 0.5 || hgt < 0.5) return;
    // La página entera con todo lo demás invisible: así cuentan los giros y los recortes de sus padres.
    this.box.dataset.bake = '';
    el.dataset.baked = only ? 'self' : 'all';
    const css = document.createElement('style');
    css.textContent = '[data-bake], [data-bake] * { visibility: hidden !important; } [data-bake] [data-baked], [data-bake] [data-baked="all"] * { visibility: visible !important; }';
    document.head.append(css);
    // html-to-image copia los estilos ya calculados: hay que quitar también los fondos de los padres.
    try {
      const W = Math.round(this.at.width);
      const H = Math.round(this.at.height);
      const canvas = await lib.toCanvas(this.box, { width: W, height: H, pixelRatio: BAKE, cacheBust: false, fontEmbedCSS: only || !el.textContent.trim() ? '' : this.fonts ??= await fontCss(this.box, store.state.customFonts), style: { margin: '0', left: '0', top: '0', transform: 'none' } });
      const out = document.createElement('canvas');
      Object.assign(out, { width: Math.round(w * BAKE), height: Math.round(hgt * BAKE) });
      out.getContext('2d').drawImage(canvas, -(seen.l - this.at.left) * BAKE, -(seen.t - this.at.top) * BAKE);
      this.push('image', { asset: this.assetOf(out.toDataURL('image/png')), fit: 'fill', name: 'Dibujo', x: round(((seen.l + seen.r) / 2 - this.at.left) / MM), y: round(((seen.t + seen.b) / 2 - this.at.top) / MM), w: round(w / MM), h: round(hgt / MM) }, opacity);
    } finally { css.remove(); delete this.box.dataset.bake; delete el.dataset.baked; }
  }

  /** El fondo, el borde y la sombra de una caja. */
  async paintBox(el, cs, t, clip, opacity) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height || !(el instanceof HTMLElement)) return;
    const whole = !t.rot && rect.left <= this.at.left + 1 && rect.top <= this.at.top + 1 && rect.right >= this.at.right - 1 && rect.bottom >= this.at.bottom - 1;
    const fill = colorOf(cs.backgroundColor);
    const img = cs.backgroundImage;
    const box = this.place(rect, el.offsetWidth, el.offsetHeight, t);
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    const round50 = /%/.test(cs.borderTopLeftRadius) ? parseFloat(cs.borderTopLeftRadius) >= 50 : radius >= Math.min(el.offsetWidth, el.offsetHeight) / 2 - 0.5;
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map((s) => ({ s, w: cs[`border${s}Style`] === 'none' ? 0 : parseFloat(cs[`border${s}Width`]) || 0, c: colorOf(cs[`border${s}Color`]), solid: cs[`border${s}Style`] === 'solid' })).map((b) => (b.c ? b : { ...b, w: 0 }));
    // Un aro hecho con sombra (sin desenfoque ni desplazamiento) es un borde por fuera.
    const halo = !sides.some((b) => b.w) && /^(rgba?\([^)]+\)) 0px 0px 0px ([\d.]+)px$/.exec(cs.boxShadow);
    if (halo) for (const b of sides) Object.assign(b, { w: parseFloat(halo[2]), c: colorOf(halo[1]), solid: true });
    const lined = sides.filter((b) => b.w > 0);
    const even = lined.length === 4 && sides.every((b) => b.w === sides[0].w && b.c?.hex === sides[0].c?.hex && b.solid);
    const odd = lined.some((b) => !b.solid) || (lined.length && !even && radius > 1) || (cs.boxShadow !== 'none' && !halo) || ![cs.borderTopRightRadius, cs.borderBottomLeftRadius, cs.borderBottomRightRadius].every((r) => r === cs.borderTopLeftRadius);
    const url = /^url\("?(data:[^")]+|blob:[^")]+)"?\)$/.exec(img)?.[1];
    const simple = url && /^(cover|100% 100%|100%|contain)$/.test(cs.backgroundSize) && /^(50% 50%|0% 0%|center)/.test(cs.backgroundPosition);
    // Un punto hecho con un degradado de corte limpio es un círculo.
    const dot = /^radial-gradient\(circle, (rgba?\([^)]+\)) 0(?:px|%)?,? (?:\1 )?([\d.]+)(px|mm), rgba\(0, 0, 0, 0\) ([\d.]+)\3\)$/.exec(img);
    if (dot && dot[4] - dot[2] < 1 && !lined.length && !fill && !this.cut(rect, clip)) {
      const d = round((2 * dot[2] * t.scale) / (dot[3] === 'px' ? MM : 1));
      this.push('ellipse', { ...box, w: d, h: d, fill: colorOf(dot[1]).hex }, opacity);
      return;
    }
    if (img !== 'none' && !(simple && !this.cut(rect, clip))) { await this.bake(el, { only: true, clip, opacity }); return; }
    if (odd && !(whole && !lined.length)) { await this.bake(el, { only: true, clip, opacity }); return; }
    if (fill && clip && (clip.masked || clip.radius > 1) && this.cut(rect, clip)) { await this.bake(el, { only: true, clip, opacity }); return; }
    if (fill && whole && !this.layers.length && fill.a === 1 && opacity === 1) this.bg = fill.hex;
    else if ((fill || even) && !(radius && this.cut(rect, clip))) {
      const c = clip && !t.rot && this.cut(rect, clip) ? { l: Math.max(rect.left, clip.left), t: Math.max(rect.top, clip.top), r: Math.min(rect.right, clip.right), b: Math.min(rect.bottom, clip.bottom) } : null;
      const at = c ? { x: round(((c.l + c.r) / 2 - this.at.left) / MM), y: round(((c.t + c.b) / 2 - this.at.top) / MM), w: round((c.r - c.l) / MM), h: round((c.b - c.t) / MM), rot: 0 } : box;
      const thin = Math.min(at.w, at.h) < 1 && !even && !radius;
      if (halo) { at.w = round(at.w + (2 * sides[0].w * t.scale) / MM); at.h = round(at.h + (2 * sides[0].w * t.scale) / MM); }
      const props = { ...at, fill: fill?.hex || '', ...(even ? { stroke: sides[0].c.hex, strokeW: round((sides[0].w * t.scale) / MM) } : {}) };
      if (thin) this.push('line', { ...at, fill: fill.hex }, opacity * fill.a);
      else if (radius && round50 && Math.abs(at.w - at.h) < 0.2) this.push('ellipse', props, opacity * (fill?.a ?? sides[0].c.a));
      else this.push('rect', { ...props, radius: round((radius * t.scale) / MM) }, opacity * (fill?.a ?? sides[0].c.a));
    } else if (fill && radius) { await this.bake(el, { only: true, clip, opacity }); return; }
    if (simple) this.push('image', { ...box, asset: this.assetOf(url), fit: cs.backgroundSize === 'cover' ? 'cover' : cs.backgroundSize === 'contain' ? 'contain' : 'fill', radius: round((radius * t.scale) / MM) }, opacity);
    // Un filete por un solo lado es una línea.
    if (!even && !t.rot) {
      for (const b of lined) {
        const flat = /Top|Bottom/.test(b.s);
        const [lw, lh] = flat ? [rect.width, b.w * t.scale] : [b.w * t.scale, rect.height];
        const cx = flat ? rect.left + rect.width / 2 : b.s === 'Left' ? rect.left + lw / 2 : rect.right - lw / 2;
        const cy = !flat ? rect.top + rect.height / 2 : b.s === 'Top' ? rect.top + lh / 2 : rect.bottom - lh / 2;
        this.push('line', { x: round((cx - this.at.left) / MM), y: round((cy - this.at.top) / MM), w: round(lw / MM), h: round(lh / MM), fill: b.c.hex }, opacity * b.c.a);
      }
    } else if (!even && lined.length) await this.bake(el, { only: true, clip, opacity });
  }

  /** Un texto seguido con la misma letra. `node`: el nodo de texto, o el elemento si es todo suyo. */
  text(node, el, t, opacity) {
    const cs = getComputedStyle(el);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const stroke = parseFloat(cs.webkitTextStrokeWidth) || 0;
    // Letras huecas: sin relleno y con contorno.
    const color = colorOf(cs.webkitTextFillColor) || (stroke ? { hex: '#00000000', a: 1 } : null);
    if (!color) return;
    const fs = parseFloat(cs.fontSize);
    const tops = [...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => r.top);
    const lines = t.rot ? 1 : tops.sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > fs * t.scale * 0.5).length || 1;
    const alone = node === el || el.childNodes.length === 1;
    // Con todo el hueco de su caja, un título más largo sigue cabiendo; si no, lo justo y algo de aire.
    const own = alone && !INLINE.test(cs.display) && el.offsetWidth > 0;
    const natural = t.rot ? el.offsetWidth : rect.width / t.scale;
    const align = { start: 'left', left: 'left', end: 'right', right: 'right', center: 'center' }[cs.textAlign] || 'left';
    const slack = own ? Math.max(0, el.offsetWidth - natural) : 0;
    const w = natural + slack + fs * 0.12;
    const at = this.place(rect, w, rect.height / t.scale, t);
    if (!t.rot) {
      const extra = ((slack + fs * 0.12) * t.scale) / MM / 2;
      if (own && slack > 0) { const b = el.getBoundingClientRect(); at.x = round((b.left + b.width / 2 - this.at.left) / MM + (align === 'left' ? (fs * 0.06 * t.scale) / MM : align === 'right' ? (-fs * 0.06 * t.scale) / MM : 0)); } else at.x = round(at.x + (align === 'left' ? extra : align === 'right' ? -extra : 0));
    }
    const lh = lines > 1 ? (parseFloat(cs.lineHeight) || fs * 1.2) / fs : 1;
    const link = this.link((node === el ? el.textContent : node.data).replace(/\s+/g, ' '), el);
    this.push('text', {
      ...at, h: Math.max(at.h, round((fs * lh * lines * t.scale) / MM)), text: link.text, upper: cs.textTransform === 'uppercase' || link.upper, align: lines === 1 && !own ? 'left' : align,
      font: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), size: +((fs * t.scale) / MM / PT_MM).toFixed(2), weight: Number(cs.fontWeight) || 400, italic: cs.fontStyle === 'italic',
      color: color.hex, spacing: +((parseFloat(cs.letterSpacing) || 0) / fs).toFixed(3), lineHeight: +lh.toFixed(2),
      ...(stroke ? { outline: colorOf(cs.webkitTextStrokeColor)?.hex || '', outlineW: round((stroke * t.scale) / MM / 2) } : {}),
    }, opacity * color.a, link.track);
  }

  async walk(el, t, clip, opacity) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
    const rect = el.getBoundingClientRect();
    if (cs.display !== 'contents' && (rect.right <= this.at.left || rect.left >= this.at.right || rect.bottom <= this.at.top || rect.top >= this.at.bottom) && !el.children.length) return;
    const o = opacity * Number(cs.opacity || 1);
    let own = t;
    if (cs.transform !== 'none') {
      const m = new DOMMatrix(cs.transform);
      const sx = Math.hypot(m.a, m.b);
      const sy = Math.hypot(m.c, m.d);
      if (!m.is2D || Math.abs(m.a * m.c + m.b * m.d) > 0.001 || Math.abs(sx - sy) > 0.001 || m.a * m.d - m.b * m.c < 0) { await this.bake(el, { clip, opacity }); return; }
      own = { rot: t.rot + (Math.atan2(m.b, m.a) * 180) / Math.PI, scale: t.scale * sx };
    }
    if (cs.rotate && cs.rotate !== 'none') own = { ...own, rot: own.rot + parseFloat(cs.rotate) };
    const weird = cs.clipPath !== 'none' || (cs.maskImage && cs.maskImage !== 'none') || cs.filter !== 'none' || cs.mixBlendMode !== 'normal' || cs.writingMode !== 'horizontal-tb' || cs.webkitBackgroundClip === 'text' || (cs.textShadow !== 'none' && el.textContent.trim());
    if (weird) { await this.bake(el, { clip, opacity }); return; }
    if (el._gen && !this.cut(rect, clip)) {
      const { gen, params, asset } = el._gen;
      this.push('gen', { ...this.place(rect, el.offsetWidth, el.offsetHeight, own), gen, params: { ...params }, asset, clip: clip?.circle ? 'circle' : 'rect' }, o);
      return;
    }
    if (el.localName === 'svg') {
      if (el.querySelector('text, foreignObject, image, use') || this.cut(rect, clip) || own.rot) { await this.bake(el, { clip, opacity }); return; }
      const copy = el.cloneNode(true);
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const [w, hgt] = [rect.width / own.scale, rect.height / own.scale];
      if (!copy.getAttribute('viewBox')) copy.setAttribute('viewBox', `0 0 ${w} ${hgt}`);
      copy.setAttribute('width', round(w)); copy.setAttribute('height', round(hgt));
      copy.setAttribute('style', `color:${cs.color}`);
      const code = new XMLSerializer().serializeToString(copy);
      if (/var\(--/.test(code)) { await this.bake(el, { clip, opacity }); return; }
      this.push('image', { ...this.place(rect, w, hgt, own), asset: this.assetOf(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(code)}`), fit: 'fill', name: 'Dibujo' }, o);
      return;
    }
    if (el.localName === 'img') {
      const plain = cs.objectPosition === '50% 50%' && !this.cut(rect, clip) && el.src.startsWith('data:');
      if (!plain) { await this.bake(el, { clip, opacity }); return; }
      const same = this.fills(rect, clip) ? clip.radius : 0;
      this.push('image', { ...this.place(rect, el.offsetWidth, el.offsetHeight, own), asset: this.assetOf(el.src), fit: /cover|contain/.test(cs.objectFit) ? cs.objectFit : 'fill', radius: round(((parseFloat(cs.borderTopLeftRadius) || same || 0) * own.scale) / MM) }, o);
      return;
    }
    if (el.localName === 'canvas') { await this.bake(el, { clip, opacity }); return; }
    if (cs.display !== 'contents') await this.paintBox(el, cs, own, clip, o);
    // Lo que recorta esta caja vale para lo que lleva dentro.
    let inner = clip;
    if (/hidden|clip/.test(cs.overflow) && el !== this.box) {
      const r = { left: Math.max(rect.left, clip?.left ?? -1e9), top: Math.max(rect.top, clip?.top ?? -1e9), right: Math.min(rect.right, clip?.right ?? 1e9), bottom: Math.min(rect.bottom, clip?.bottom ?? 1e9) };
      const uneven = new Set([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomLeftRadius, cs.borderBottomRightRadius]).size > 1;
      const side = Math.min(rect.width, rect.height);
      const own = parseFloat(cs.borderTopLeftRadius) || 0;
      const radius = Math.min(side / 2, /%/.test(cs.borderTopLeftRadius) ? (own * side) / 100 : own);
      inner = { ...r, width: r.right - r.left, height: r.bottom - r.top, radius, masked: uneven || !!(clip && (clip.masked || (clip.radius > 1 && !this.fills(rect, clip)))), circle: radius >= side / 2 - 1 && radius > 1 };
    }
    const kids = [...el.childNodes];
    const flat = kids.some(isText) && [...el.querySelectorAll('*')].every((x) => { const c = getComputedStyle(x); return INLINE.test(c.display) && ['fontSize', 'color', 'fontFamily', 'fontWeight', 'fontStyle'].every((k) => c[k] === cs[k]); });
    if (flat) { this.text(el, el, own, o); return; }
    for (const n of kids) if (isText(n)) this.text(n, el, own, o);
    for (const c of stacked(el)) await this.walk(c, own, inner, o);
  }
}

/** ¿Está ya en piezas? */
export const isDetached = (panel) => !!store.state.detached?.[panel];

/** Convierte una página en piezas. Devuelve cuántas han salido. */
export async function detachPanel(panel) {
  const host = h('div', { style: { position: 'fixed', left: '-30000px', top: 0, width: `${panel === 'tray' ? TRAY.w : 120}mm` } });
  document.body.appendChild(host);
  try {
    const { box, state } = paintPanel(panel, host);
    host.replaceChildren(box); // sola y en la esquina: la contraportada estaba entre los lomos
    box.style.left = 0;
    await whenReady(host);
    const r = new Reader(box, panel, state);
    await r.walk(box, { rot: 0, scale: 1 }, null, 1);
    for (const [id, url] of Object.entries(r.assets)) addAsset(id, url);
    commit((s) => {
      s.detached = { ...s.detached, [panel]: { bg: r.bg || '#ffffff', tracks: s.tracks.length } };
      s.layers = [...r.layers, ...s.layers]; // debajo de lo que ya se hubiera añadido
    }, { rebuild: true });
    selectLayer(null);
    return r.layers.length;
  } finally { host.remove(); }
}

/** Vuelve a la plantilla: fuera las piezas que salieron de ella; lo añadido se queda. */
export function attachPanel(panel) {
  commit((s) => {
    const { [panel]: _gone, ...rest } = s.detached || {};
    s.detached = rest;
    s.layers = s.layers.filter((l) => !(l.tpl && l.panel === panel));
  }, { rebuild: true });
  selectLayer(null);
}

/** Color de fondo de una página en piezas. */
export const setDetachedBg = (panel, bg) => commit((s) => { s.detached = { ...s.detached, [panel]: { ...s.detached[panel], bg } }; }, { key: `det.${panel}.bg` });
