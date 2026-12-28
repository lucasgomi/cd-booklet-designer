// Trasera de la caja de CD normal (jewel case): 151 × 118 mm, con los dos
// lomos de 6,5 mm. La parte central es la plantilla del librito pintada a
// ese tamaño; los lomos llevan artista y título con sus colores.
import { applyPhotoViews } from './photo-view.js';
import { fitHeadings, fitBoxes, wrapTitles } from './fit-headings.js';
import { getTemplate } from './templates/index.js';
import { currentStyle, placeholderValues } from './model.js';
import { prepareTracks, renderFitted, scaledState } from './render.js';
import { h, fontStack } from './dom.js';
import { palette } from './templates/kit.js';
import { fillTemplate } from './text.js';
import { layerValues, renderLayerGroup } from './layers.js';

export const TRAY = { w: 151, h: 118, spine: 6.5 };

/** Texto de los lomos: el que se haya escrito (con campos) o «artista · título». */
function spineTextOf(state, values) {
  const custom = state.tray?.spineText?.trim();
  if (custom) return fillTemplate(custom, values);
  return [values.artista, values.titulo].filter(Boolean).join('  ·  ').toUpperCase();
}

/** Un lomo de 6,5 × 118 mm. Se lee de arriba abajo (con la caja tumbada, del derecho). */
export function renderSpine(state) {
  const style = currentStyle(state);
  const { bg, ink, font } = getTemplate(state.templateId).spine?.(style) || palette(style);
  const tray = state.tray || {};
  const el = h('div', {
    class: 'cdb-spine',
    style: {
      position: 'relative', width: `${TRAY.spine}mm`, height: `${TRAY.h}mm`, background: tray.spineBg || bg, color: tray.spineInk || ink,
      display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    },
  }, h('div', {
    text: spineTextOf(state, placeholderValues(state, style)) || ' ',
    style: { writingMode: 'vertical-rl', fontFamily: fontStack(tray.spineFont || font || style.titleFont || 'Montserrat'), fontWeight: 700, fontSize: `${Number(tray.spineSize) || 7}pt`, letterSpacing: '0.12em', whiteSpace: 'nowrap', lineHeight: 1 },
  }));
  if (state.autoFit !== false) el._afterMount = [() => fitHeadings(el)];
  return el;
}

/**
 * El estado con la lista ajustada para la contraportada. `fit` es el ajuste del interior: los
 * proyectos de antes lo usan tal cual; los de ahora se miden aquí. mount(el), como en renderFitted.
 */
export function fitTray(state, assets, fit, mount) {
  if (state.layout < 2) return scaledState(state, fit.scale, fit.cols);
  const own = renderFitted(state, assets, { editor: false, paint: renderTray }, mount);
  return scaledState(state, own.scale, own.cols);
}

export function renderTray(state, assets, opts = {}) {
  const tpl = getTemplate(state.templateId);
  const style = currentStyle(state);
  const asset = (id) => (id && assets[id]) || null;
  const values = placeholderValues(state, style);
  const ctx = { state, style, assets, asset, h, tracks: prepareTracks(state, style), values, editor: !!opts.editor, afterMount: [] };
  const backW = TRAY.w - 2 * TRAY.spine;
  // La plantilla sabe lo que mide la pieza; en los proyectos de antes, sigue creyendo que es de 120 × 120.
  if (state.layout >= 2) ctx.panel = { w: backW, h: TRAY.h };
  const spine = (left) => {
    const el = renderSpine(state);
    Object.assign(el.style, { position: 'absolute', left: `${left}mm`, top: 0 });
    return el;
  };
  const back = h('div', {
    class: 'cdb-panel cdb-panel-list',
    style: { position: 'absolute', left: `${TRAY.spine}mm`, top: 0, width: `${backW}mm`, height: `${TRAY.h}mm`, overflow: 'hidden', background: state.detached?.tray?.bg || null },
  }, state.detached?.tray ? null : tpl.render(ctx));
  applyPhotoViews(back, state, assets, ctx.afterMount);
  const out = h('div', { class: 'cdb-tray', style: { position: 'relative', width: `${TRAY.w}mm`, height: `${TRAY.h}mm`, overflow: 'hidden', background: '#fff' } },
    spine(0), back, spine(TRAY.w - TRAY.spine));
  if (state.layers?.some((l) => l.panel === 'tray')) {
    out.appendChild(renderLayerGroup(state.layers, 'tray', { left: TRAY.spine, editor: !!opts.editor, selected: opts.selectedLayer, asset, values: layerValues(values, ctx.tracks), tracks: ctx.tracks, views: state.images.views }));
  }
  if (opts.editor) {
    // Pliegues de los lomos, sólo en la vista previa.
    for (const x of [TRAY.spine, TRAY.w - TRAY.spine]) out.appendChild(h('div', { style: { position: 'absolute', left: `${x}mm`, top: 0, bottom: 0, borderLeft: '0.3mm dashed rgba(0,0,0,.35)' } }));
  }
  ctx.afterMount.push(() => { fitBoxes(out); if (state.autoFit !== false) fitHeadings(out); });
  if (state.layout >= 2) ctx.afterMount.push(() => wrapTitles(out));
  out._afterMount = ctx.afterMount;
  return out;
}
