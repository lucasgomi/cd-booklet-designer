// Trasera de la caja de CD normal (jewel case): 151 × 118 mm, con los dos
// lomos de 6,5 mm. La parte central es la plantilla del librito pintada a
// ese tamaño; los lomos llevan artista y título con sus colores.
import { getTemplate } from './templates/index.js';
import { currentStyle, placeholderValues } from './model.js';
import { prepareTracks } from './render.js';
import { h, fontStack } from './dom.js';
import { palette } from './templates/kit.js';
import { fillTemplate } from './text.js';

export const TRAY = { w: 151, h: 118, spine: 6.5 };

export function renderTray(state, assets, opts = {}) {
  const tpl = getTemplate(state.templateId);
  const style = currentStyle(state);
  const asset = (id) => (id && assets[id]) || null;
  const values = placeholderValues(state, style);
  const ctx = { state, style, assets, asset, h, tracks: prepareTracks(state, style), values, editor: !!opts.editor, afterMount: [] };
  const { bg, ink } = palette(style);
  const backW = TRAY.w - 2 * TRAY.spine;
  const spineText = [values.artista, values.titulo].filter(Boolean).join('  ·  ').toUpperCase() || ' ';
  // Los lomos se leen de arriba abajo (con la caja tumbada, del derecho).
  const spine = (left) => h('div', {
    class: 'cdb-spine',
    style: {
      position: 'absolute', left: `${left}mm`, top: 0, width: `${TRAY.spine}mm`, height: `${TRAY.h}mm`, background: bg, color: ink,
      display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    },
  }, h('div', {
    text: spineText,
    style: { writingMode: 'vertical-rl', fontFamily: fontStack(style.titleFont || 'Montserrat'), fontWeight: 700, fontSize: '7pt', letterSpacing: '0.12em', whiteSpace: 'nowrap', lineHeight: 1 },
  }));
  const back = h('div', {
    class: 'cdb-panel cdb-panel-list',
    style: { position: 'absolute', left: `${TRAY.spine}mm`, top: 0, width: `${backW}mm`, height: `${TRAY.h}mm`, overflow: 'hidden' },
  }, tpl.render(ctx));
  const out = h('div', { class: 'cdb-tray', style: { position: 'relative', width: `${TRAY.w}mm`, height: `${TRAY.h}mm`, overflow: 'hidden', background: '#fff' } },
    spine(0), back, spine(TRAY.w - TRAY.spine));
  if (opts.editor) {
    // Pliegues de los lomos, sólo en la vista previa.
    for (const x of [TRAY.spine, TRAY.w - TRAY.spine]) out.appendChild(h('div', { style: { position: 'absolute', left: `${x}mm`, top: 0, bottom: 0, borderLeft: '0.3mm dashed rgba(0,0,0,.35)' } }));
  }
  out._afterMount = ctx.afterMount;
  return out;
}

/** Texto de los lomos, por si se quiere mostrar en la interfaz. */
export const spineLabel = (state) => {
  const v = placeholderValues(state, currentStyle(state));
  return fillTemplate('{artista}[ · {titulo}]', v);
};
