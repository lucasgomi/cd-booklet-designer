// Página de exportación: monta las hojas a tamaño real para el PDF (con
// pages.js) o una sola pieza a los ppp pedidos (PNG).
import { renderSheet, mountSheet, whenReady } from '../shared/render.js';
import { normalizeState } from '../shared/model.js';
import { isMultipage, listPage } from '../shared/pages.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { applyUserFonts } from '../shared/user-fonts.js';
import { renderLabel, normalizeSheetConfig } from '../shared/disc-label.js';
import { buildPages, fittedState } from './pages.js';
import { readOthers } from './others.js';

/** Imagen: la pieza sola, ampliada hasta los ppp pedidos (1 mm CSS = 96/25,4 px). */
async function imageJob(payload, state) {
  const assets = payload.assets || {};
  document.body.className = 'png';
  let piece;
  if (payload.mode === 'label-png') {
    const cfg = normalizeSheetConfig(payload.sheet);
    piece = renderLabel(state, assets, { diameter: cfg.diameter, hole: cfg.hole, bleed: 0 });
  } else {
    const fitted = await fittedState(document.body, state, assets, payload);
    // De un librito de varias páginas, el pliego que se ve en el editor.
    const spread = isMultipage(state) ? (payload.spread?.length ? payload.spread : [listPage(state)]) : null;
    piece = renderSheet(fitted, assets, { editor: false, spread });
  }
  document.body.style.zoom = String((payload.dpi || 300) / 96);
  mountSheet(document.body, piece);
  await whenReady(document.body);
}

async function pagesJob(payload, state) {
  document.body.className = 'pages';
  const pages = await buildPages(document.body, payload, state);
  const { width, height } = pages[0].style;
  const style = document.createElement('style');
  style.textContent = `@page { size: ${width} ${height}; margin: 0; }`;
  document.head.appendChild(style);
  // Medio milímetro menos de alto: si el navegador redondea o deja algo de
  // margen, una página entera justa empuja una hoja en blanco detrás.
  for (const page of pages) page.style.height = `calc(${page.style.height} - 0.5mm)`;
}

async function main() {
  const payload = await window.api.printPayload();
  if (!payload) return;
  try {
    const state = payload.state ? normalizeState(payload.state) : null;
    if (state) {
      payload.others = readOthers(payload);
      const all = [{ state, assets: payload.assets || {} }, ...payload.others];
      await applyUserFonts(all.flatMap((d) => d.state.userFonts), Object.assign({}, ...all.map((d) => d.assets)));
      await loadCustomFonts([...new Set(all.flatMap((d) => d.state.customFonts))]);
    }
    await (payload.mode === 'png' || payload.mode === 'label-png' ? imageJob : pagesJob)(payload, state);
    await window.api.printReady(null);
  } catch (err) {
    await window.api.printReady(String(err?.stack || err));
  }
}

main();
