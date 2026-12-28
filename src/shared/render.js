// Motor de maquetación común: el editor, el PDF y el PNG usan exactamente
// este código, así lo que ves es lo que se imprime. Todo se mide en mm.
import { applyPhotoViews } from './photo-view.js';
import { fitHeadings, fitBoxes, wrapTitles, isCut, verticalOverflow } from './fit-headings.js';
import { getTemplate } from './templates/index.js';
import { currentStyle, placeholderValues, groupColor, PANEL_MM, sheetWidth } from './model.js';
import { formatDuration } from './time.js';
import { abbreviationCandidates } from './text.js';
import { h, rgba } from './dom.js';
import { drawCover } from './templates/covers.js';
import { layerValues, renderLayerGroup } from './layers.js';
import { isMultipage, listPage } from './pages.js';

export { h, rgba, fontStack } from './dom.js';

export const SAFE_MARGIN_MM = 5;

/** Pistas listas para pintar. */
export function prepareTracks(state, style) {
  const groups = [...new Set(state.tracks.map((t) => t.group.trim()).filter(Boolean))];
  return state.tracks.map((t, i) => {
    const g = t.group.trim();
    const useShort = style.useShortTitles && t.shortTitle && t.shortTitle.trim();
    return {
      index: i,
      number: i + 1,
      title: useShort ? t.shortTitle.trim() : t.title,
      fullTitle: t.title,
      duration: formatDuration(t.duration, style.durationFormat),
      seconds: Number(t.duration) || 0, // para los diseños que dibujan la duración
      numberColor: state.colorByGroup && g ? groupColor(state, g, groups.indexOf(g)) : null,
    };
  });
}

/**
 * Pinta la hoja completa (lista + portada si es librito).
 * opts: { editor: bool, showSafe: bool, selectedSticker: id, selectedLayer: id,
 *         values: {…} (sustituye los campos), spread: [páginas] (librito de varias páginas),
 *         face: 'cover' | 'list' (librito de una hoja: sólo esa cara; sin él, las dos) }
 */
export function renderSheet(state, assets, opts = {}) {
  const tpl = getTemplate(state.templateId);
  const style = currentStyle(state);
  const multi = isMultipage(state);
  const spread = multi ? (opts.spread?.length ? opts.spread : [listPage(state)]) : null;
  const face = !multi && state.booklet.enabled ? opts.face || null : null;
  const W = sheetWidth(state, spread, face);
  const asset = (id) => (id && assets[id]) || null;

  // Dónde va cada cosa (mm desde la izquierda). null = no sale en esta hoja.
  let listX = null;
  let coverX = null;
  const extra = []; // páginas libres del librito: { page, x }
  if (!multi) {
    const coverLeft = state.booklet.enabled && state.booklet.coverSide === 'left';
    listX = coverLeft ? PANEL_MM : 0;
    if (state.booklet.enabled) coverX = coverLeft ? 0 : PANEL_MM;
    if (face) { listX = face === 'list' ? 0 : null; coverX = face === 'cover' ? 0 : null; }
  } else {
    spread.forEach((page, i) => {
      const x = i * PANEL_MM;
      if (page === 1) coverX = x;
      else if (page === listPage(state)) listX = x;
      else extra.push({ page, x });
    });
  }

  const sheet = h('div', {
    class: 'cdb-sheet',
    style: { position: 'relative', width: `${W}mm`, height: `${PANEL_MM}mm`, overflow: 'hidden', background: '#fff' },
  });

  const ctx = {
    state, style, assets, asset, h,
    tracks: prepareTracks(state, style),
    values: opts.values || placeholderValues(state, style),
    editor: !!opts.editor,
    panel: { w: PANEL_MM, h: PANEL_MM },
    afterMount: [], // ajustes que necesitan medir el DOM ya montado
  };
  const panelBox = (x) => ({ position: 'absolute', left: `${x}mm`, top: 0, width: `${PANEL_MM}mm`, height: `${PANEL_MM}mm`, overflow: 'hidden' });
  // Convertida en piezas: sólo el fondo; lo demás son capas.
  const plain = (panel) => (state.detached?.[panel] ? { background: state.detached[panel].bg } : null);
  if (listX !== null) {
    sheet.appendChild(h('div', { class: 'cdb-panel cdb-panel-list', style: { ...panelBox(listX), ...plain('list') } }, state.detached?.list ? null : tpl.render(ctx)));
  }

  if (coverX !== null) {
    // Portada: tu imagen, o la que diseña la plantilla (todas tienen una:
    // las que no la diseñan usan una portada tipográfica con sus colores).
    const coverUrl = asset(state.images.cover);
    const mode = state.booklet.coverMode || 'auto';
    const useImage = mode === 'image' || (mode === 'auto' && coverUrl);
    const cover = h('div', {
      class: 'cdb-panel cdb-panel-cover',
      style: { ...panelBox(coverX), background: useImage && coverUrl ? '#000' : (opts.editor ? '#e9e6df' : '#fff') },
    });
    if (state.detached?.cover) Object.assign(cover.style, plain('cover'));
    else if (useImage && coverUrl) {
      cover.appendChild(h('img', { src: coverUrl, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }));
    } else if (useImage) {
      if (opts.editor) cover.appendChild(h('div', { class: 'cdb-cover-placeholder', text: 'Portada 120 × 120 mm — súbela en «Imágenes»' }));
    } else {
      cover.appendChild(drawCover(tpl, ctx));
    }
    sheet.appendChild(cover);
  }

  // Encuadre de las fotos, antes de poner nada más encima.
  applyPhotoViews(sheet, state, assets, ctx.afterMount);
  const faces = [...sheet.children];
  ctx.afterMount.push(() => faces.forEach((f) => { fitBoxes(f); if (state.autoFit !== false) fitHeadings(f); }));

  if (state.layout >= 2) ctx.afterMount.push(() => wrapTitles(sheet));

  // Páginas libres (librito de varias páginas): fondo y lo que se ponga con capas.
  for (const { page, x } of extra) {
    const blank = h('div', { class: 'cdb-panel cdb-panel-page', 'data-page': page, style: { ...panelBox(x), background: state.booklet.pageColor || '#ffffff' } });
    const hasLayers = state.layers?.some((l) => l.panel === `p${page}` && !l.hidden);
    if (opts.editor && !hasLayers) blank.appendChild(h('div', { class: 'cdb-cover-placeholder', text: `Página ${page} — añade textos o fotos en «Capas»` }));
    sheet.appendChild(blank);
  }

  // Capas del editor libre, encima de la plantilla y de la portada.
  if (state.layers?.length) {
    const common = { editor: !!opts.editor, selected: opts.selectedLayer, asset, values: layerValues(ctx.values, ctx.tracks), tracks: ctx.tracks, views: state.images.views };
    if (listX !== null) sheet.appendChild(renderLayerGroup(state.layers, 'list', { ...common, left: listX }));
    if (coverX !== null) sheet.appendChild(renderLayerGroup(state.layers, 'cover', { ...common, left: coverX }));
    for (const { page, x } of extra) sheet.appendChild(renderLayerGroup(state.layers, `p${page}`, { ...common, left: x }));
  }

  // Stickers: coordenadas en mm relativas al panel de la lista (centro).
  if (listX !== null) {
  const layer = h('div', {
    class: 'cdb-stickers',
    style: { position: 'absolute', left: `${listX}mm`, top: 0, width: `${PANEL_MM}mm`, height: `${PANEL_MM}mm`, pointerEvents: 'none' },
  });
  for (const st of state.images.stickers) {
    const url = asset(st.asset);
    if (!url) continue;
    const shadow = st.shadow
      ? `drop-shadow(${st.shadowX ?? 0.6}mm ${st.shadowY ?? 0.9}mm ${st.shadowBlur ?? 1.2}mm ${rgba('#000000', st.shadowOpacity ?? 0.35)})`
      : 'none';
    const el = h('div', {
      class: `cdb-sticker${opts.selectedSticker === st.id ? ' selected' : ''}`,
      'data-sticker-id': st.id,
      style: {
        position: 'absolute', left: `${st.x}mm`, top: `${st.y}mm`, width: `${st.w}mm`,
        transform: `translate(-50%, -50%) rotate(${st.rot || 0}deg)`,
        pointerEvents: opts.editor ? 'auto' : 'none',
      },
    }, h('img', {
      src: url, draggable: false,
      style: { width: '100%', display: 'block', filter: shadow, transform: st.flip ? 'scaleX(-1)' : 'none', opacity: st.opacity ?? 1 },
    }));
    if (opts.editor && opts.selectedSticker === st.id) {
      el.appendChild(h('div', { class: 'cdb-handle cdb-handle-scale', 'data-handle': 'scale' }));
      el.appendChild(h('div', { class: 'cdb-handle cdb-handle-rot', 'data-handle': 'rotate' }));
    }
    layer.appendChild(el);
  }
  sheet.appendChild(layer);
  }

  // Ayudas visibles sólo en el editor.
  if (opts.editor) {
    const panels = W > PANEL_MM ? [0, PANEL_MM] : [0];
    if (opts.showSafe !== false) {
      for (const x of panels) {
        sheet.appendChild(h('div', {
          class: 'cdb-safe',
          style: {
            position: 'absolute', left: `${x + SAFE_MARGIN_MM}mm`, top: `${SAFE_MARGIN_MM}mm`,
            width: `${PANEL_MM - 2 * SAFE_MARGIN_MM}mm`, height: `${PANEL_MM - 2 * SAFE_MARGIN_MM}mm`,
          },
        }));
      }
    }
    if (W > PANEL_MM) {
      sheet.appendChild(h('div', { class: 'cdb-fold', style: { position: 'absolute', left: `${PANEL_MM}mm`, top: 0, height: '100%' } }));
    }
  }
  sheet._afterMount = ctx.afterMount;
  return sheet;
}

/** Inserta la hoja en el DOM y ejecuta los ajustes posteriores al montaje. */
export function mountSheet(parent, sheet) {
  parent.replaceChildren(sheet);
  for (const fn of sheet._afterMount || []) fn();
}

/**
 * Revisa la hoja ya montada en el DOM: títulos que no caben (con propuesta
 * abreviada) y lista que se sale por abajo.
 */
export function analyzeSheet(sheet) {
  const overflow = [];
  for (const el of sheet.querySelectorAll('.fit')) {
    if (!isCut(el, 0.5)) continue;
    const original = el.textContent;
    const transform = el._fitTransform || ((s) => s);
    const fullTitle = el.dataset.fullTitle || original;
    let suggestion = null;
    for (const cand of abbreviationCandidates(fullTitle)) {
      el.textContent = transform(cand);
      if (!isCut(el, 0.5)) { suggestion = cand; break; }
    }
    el.textContent = original;
    overflow.push({ index: Number(el.dataset.trackIndex), title: fullTitle, suggestion });
  }
  return { overflow, vertical: verticalOverflow(sheet) };
}

export { verticalOverflow };

// ------------------------------------------------------- ajuste automático

/** Escala mínima de la letra de la lista al ajustar (55 % del tamaño elegido). */
export const FIT_MIN_SCALE = 0.55;

/** Letra (pt) por debajo de la cual no se baja sólo por no cortar un título. */
const LEGIBLE_PT = 6;

/** Hasta cuántas canciones se prueba a poner en una sola columna. */
const FEW_TRACKS = 10;

/** Escala máxima al agrandar la letra de un disco con pocas canciones. */
export const FIT_MAX_SCALE = 1.65;

/**
 * Hueco que deja la lista: lo que ocupa (0 a 1) la columna más llena y cuántos
 * títulos se cortan a lo ancho. Sirve para agrandar sin apretar ni cortar.
 */
function roomIn(sheet) {
  let used = 0;
  for (const el of sheet.querySelectorAll('.fit-v')) {
    const last = el.lastElementChild;
    if (!last || !el.clientHeight) continue;
    const top = last.offsetParent === el ? last.offsetTop : last.offsetTop - el.offsetTop;
    used = Math.max(used, (top + last.offsetHeight) / el.clientHeight);
  }
  // Un título en dos líneas cuenta como cortado: por agrandar la letra no compensa partirlo.
  const cut = [...sheet.querySelectorAll('.fit')].filter((el) => el.dataset.wrapped || isCut(el)).length;
  return { used, cut };
}

/** Copia del estado con la letra (y la altura fija de fila) de la lista
 * escalada y, opcionalmente, el número de columnas decidido. */
export function scaledState(state, scale = 1, cols = undefined) {
  if ((!scale || scale === 1) && !cols) return state;
  const style = currentStyle(state);
  const next = { ...style, listSize: +(style.listSize * (scale || 1)).toFixed(3) };
  if (typeof style.rowHeight === 'number') next.rowHeight = +(style.rowHeight * (scale || 1)).toFixed(3);
  next._baseSize = style.listSize; // tamaño elegido, por si algo no debe crecer con la lista
  if (cols) next._cols = cols;
  return { ...state, styles: { ...state.styles, [state.templateId]: next } };
}

/** Por debajo de esta escala, una plantilla con columnas automáticas prueba a usar dos. */
export const COLUMN_SWITCH_SCALE = 0.7;

function templateHasColumns(id) {
  return !!getTemplate(id)?.controls?.some((sec) => sec.items.some((it) => it.key === 'columns'));
}

/**
 * Pinta la hoja ajustándola para que quepa la lista:
 *  1. reduce la letra de toda la lista por igual (nunca sólo una fila) hasta
 *     el tamaño más grande que quepa, con un mínimo de FIT_MIN_SCALE;
 *  2. en plantillas con columnas en «Automático», si con una columna la letra
 *     bajaría de COLUMN_SWITCH_SCALE (o no cabría), prueba con dos.
 *  3. con pocas canciones hace lo contrario: agranda la letra (`autoGrow`) hasta
 *     FIT_MAX_SCALE mientras quede sitio y no se corte ningún título, y pasa a
 *     una columna las plantillas que son siempre de dos.
 *  4. si aún se corta algún título (sólo con las reglas nuevas, `layout` 2), baja algo
 *     más la letra, sin pasar de LEGIBLE_PT, hasta que se lean todos.
 * `opts.paint` pinta otra pieza con las mismas reglas (la contraportada).
 * mount(sheet) debe insertar la hoja en el DOM (para poder medirla).
 * Devuelve { sheet, scale, cols, fits }.
 */
export function renderFitted(state, assets, opts, mount) {
  const at = (scale, cols) => {
    const sheet = (opts.paint || renderSheet)(scaledState(state, scale, cols), assets, opts);
    mount(sheet);
    return { sheet, scale, cols, fits: !verticalOverflow(sheet) };
  };
  const autoCols = currentStyle(state).columns === 'auto' && templateHasColumns(state.templateId);
  if (state.autoFit === false || !state.tracks.length) return at(1, autoCols ? 1 : undefined);

  const grow = (full, cols) => {
    const start = roomIn(full.sheet);
    if (!start.used || start.used > 0.8) return full; // ya está bastante llena
    const ok = (scale) => {
      const r = at(scale, cols);
      const { used, cut } = roomIn(r.sheet);
      return r.fits && used <= 0.9 && cut <= start.cut;
    };
    if (ok(FIT_MAX_SCALE)) return { scale: FIT_MAX_SCALE, cols, fits: true };
    let lo = 1;
    let hi = FIT_MAX_SCALE;
    for (let i = 0; i < 5; i += 1) {
      const mid = (lo + hi) / 2;
      if (ok(mid)) lo = mid; else hi = mid;
    }
    return { scale: lo > 1.03 ? Math.floor(lo * 100) / 100 : 1, cols, fits: true };
  };

  const search = (cols) => {
    const full = at(1, cols);
    if (full.fits) return state.autoGrow === false ? full : grow(full, cols);
    const low = at(FIT_MIN_SCALE, cols);
    if (!low.fits) return low;
    let lo = FIT_MIN_SCALE;
    let hi = 1;
    for (let i = 0; i < 7; i += 1) {
      const mid = (lo + hi) / 2;
      if (at(mid, cols).fits) lo = mid; else hi = mid;
    }
    // 3 % de holgura: el PNG a 300 ppp redondea las alturas de otra forma.
    return { scale: Math.max(FIT_MIN_SCALE, Math.floor(lo * 0.97 * 1000) / 1000), cols, fits: true };
  };

  /** Con títulos cortados, la letra más grande con la que se cortan menos. */
  const whole = (from) => {
    const cuts = (r) => [...r.sheet.querySelectorAll('.fit')].filter((el) => isCut(el)).length;
    let [pick, least] = [from, cuts(at(from.scale, from.cols))];
    const floor = Math.max(FIT_MIN_SCALE, LEGIBLE_PT / currentStyle(state).listSize);
    for (let k = from.scale * 0.94; least && k >= floor; k *= 0.94) {
      const r = at(+k.toFixed(3), from.cols);
      const n = cuts(r);
      if (r.fits && n < least) { pick = { ...from, scale: r.scale }; least = n; }
    }
    return pick;
  };

  let best = search(autoCols ? 1 : undefined);
  if (autoCols && (!best.fits || best.scale < COLUMN_SWITCH_SCALE)) {
    const two = search(2);
    if (two.fits && (!best.fits || two.scale > best.scale)) best = two;
  }
  // Plantillas fijas a dos columnas con pocas canciones: si en una sola la letra
  // sale más o menos igual de grande, mejor una que media hoja vacía.
  if (state.autoGrow !== false && !autoCols && best.fits && !templateHasColumns(state.templateId) && state.tracks.length <= FEW_TRACKS) {
    const one = search(1);
    if (one.fits && one.scale >= best.scale * 0.9) best = one;
  }
  if (state.layout >= 2 && best.fits) best = whole(best);
  const final = at(best.scale, best.cols);
  return final.fits || !best.fits ? final : at(Math.min(1, best.scale / 0.97), best.cols);
}

/** Espera a que fuentes e imágenes estén listas (para exportar). */
export async function whenReady(root) {
  await document.fonts.ready;
  const imgs = [...root.querySelectorAll('img')];
  await Promise.all(imgs.map((img) => (img.complete ? null : img.decode().catch(() => null))));
  // Dos fotogramas (o 150 ms si la ventana está oculta y no hay fotogramas).
  await Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    new Promise((r) => setTimeout(r, 150)),
  ]);
}
