// Partes del disco que se pueden ver y editar en el lienzo: portada,
// interior, hoja desplegada (o pliegos), CD, trasera y lomos. La tira de
// miniaturas, la vista previa y el inspector preguntan aquí cuál se ve.
import { store } from './store.js';
import { t } from './i18n.js';
import { isMultipage, spreads, pageCount, listPage, pageForPanel } from '../shared/pages.js';
import { PANEL_MM } from '../shared/model.js';
import { TRAY } from '../shared/tray.js';

let current = 'list';
const listeners = new Set();
export function onSurfaceChange(fn) { listeners.add(fn); }

/** ¿El proyecto lleva caja con trasera y lomos? */
export const hasTray = (state = store.state) => (state.box || 'jewel') === 'jewel';

/** [{ id, label, icon, kind: 'sheet'|'cd'|'tray'|'spine'|'add', w, h, face?, spread? }] */
export function surfaceList(state = store.state) {
  const P = PANEL_MM;
  const out = [];
  if (isMultipage(state)) {
    const n = pageCount(state);
    spreads(state).forEach((sp, i) => {
      const label = sp.length > 1 ? t('surf.pages', { a: sp[0], b: sp[1] }) : t(sp[0] === 1 ? 'surf.cover' : sp[0] === n ? 'surf.back' : 'surf.list');
      out.push({ id: `s${i}`, label, icon: 'booklet', kind: 'sheet', spread: sp, w: P * sp.length, h: P });
    });
  } else if (state.booklet.enabled) {
    out.push({ id: 'cover', label: t('surf.cover'), icon: 'images', kind: 'sheet', face: 'cover', w: P, h: P });
    out.push({ id: 'list', label: t('surf.list'), icon: 'tracks', kind: 'sheet', face: 'list', w: P, h: P });
    out.push({ id: 'sheet', label: t('surf.sheet'), icon: 'booklet', kind: 'sheet', w: 2 * P, h: P });
  } else {
    out.push({ id: 'add', label: t('surf.addCover'), icon: 'plus', kind: 'add', w: P, h: P });
    out.push({ id: 'list', label: t('surf.list'), icon: 'tracks', kind: 'sheet', w: P, h: P });
  }
  out.push({ id: 'cd', label: t('surf.cd'), icon: 'disc', kind: 'cd', w: 117, h: 117 });
  if (hasTray(state)) {
    out.push({ id: 'tray', label: t('surf.tray'), icon: 'tray', kind: 'tray', w: TRAY.w, h: TRAY.h });
    out.push({ id: 'spine', label: t('surf.spine'), icon: 'spine', kind: 'spine', w: TRAY.h, h: TRAY.spine });
  }
  return out;
}

/** Parte que se ve ahora (si ya no existe, la de la lista de canciones). */
export function surface(state = store.state) {
  const all = surfaceList(state);
  return all.find((s) => s.id === current && s.kind !== 'add')
    || all.find((s) => s.spread?.includes(listPage(state)))
    || all.find((s) => s.id === 'list');
}
export const isCd = () => surface().kind === 'cd';

export function setSurface(id) {
  const before = surface().id;
  current = id;
  if (surface().id !== before) for (const fn of listeners) fn(surface());
}

/** Lleva a la parte donde está ese panel de capas ('list', 'cover', 'pN', 'tray', 'cd'). */
export function showPanel(panel) {
  const { state } = store;
  if (panel === 'cd' || panel === 'tray') { setSurface(panel); return; }
  if (isMultipage(state)) {
    const page = pageForPanel(state, panel);
    const s = surfaceList(state).find((x) => x.spread?.includes(page));
    if (s) setSurface(s.id);
  } else if (surface().id !== 'sheet') setSurface(panel === 'cover' && state.booklet.enabled ? 'cover' : 'list');
}

/** Paneles de capas que se ven ahora, con su sitio en mm: [{ panel, x }]. */
export function visiblePanels(state = store.state) {
  const s = surface(state);
  if (s.kind === 'cd') return [{ panel: 'cd', x: 0 }];
  if (s.kind === 'tray') return [{ panel: 'tray', x: TRAY.spine }];
  if (s.kind !== 'sheet') return [];
  if (s.spread) return s.spread.map((page, i) => ({ panel: page === 1 ? 'cover' : page === listPage(state) ? 'list' : `p${page}`, x: i * PANEL_MM }));
  if (s.id === 'sheet') {
    const left = state.booklet.coverSide === 'left';
    return [{ panel: 'cover', x: left ? 0 : PANEL_MM }, { panel: 'list', x: left ? PANEL_MM : 0 }];
  }
  return [{ panel: s.id === 'cover' ? 'cover' : 'list', x: 0 }];
}
