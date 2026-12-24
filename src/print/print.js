// Página de exportación: monta la hoja a tamaño real (PDF A4 apaisado con
// marcas de corte y doblez) o a 300 ppp (PNG, sólo la hoja).
import { renderSheet, mountSheet, whenReady, scaledState, verticalOverflow, FIT_MIN_SCALE } from '../shared/render.js';
import { normalizeState, sheetWidth, PANEL_MM } from '../shared/model.js';
import { isMultipage, imposition, listPage, pageCount } from '../shared/pages.js';
import { loadCustomFonts } from '../shared/fonts.js';
import { applyUserFonts } from '../shared/user-fonts.js';
import { renderLabel, guideSvg, normalizeSheetConfig } from '../shared/disc-label.js';
import { renderTray, TRAY } from '../shared/tray.js';

const A4 = { w: 297, h: 210 };
const MARK_OFFSET = 3;  // mm entre el corte y la marca
const MARK_LEN = 6;     // mm de largo de cada marca

function marksSvg(x0, y0, w, hgt, booklet, { ruler = true } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${A4.w} ${A4.h}`);
  svg.style.cssText = `position:absolute;left:0;top:0;width:${A4.w}mm;height:${A4.h}mm`;
  const line = (x1, y1, x2, y2, dash) => {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1, y1, x2, y2, stroke: '#000', 'stroke-width': 0.12 }).forEach(([k, v]) => l.setAttribute(k, v));
    if (dash) l.setAttribute('stroke-dasharray', dash);
    svg.appendChild(l);
  };
  const x1 = x0 + w;
  const y1 = y0 + hgt;
  const o = MARK_OFFSET;
  const L = MARK_LEN;
  // Marcas de corte en las cuatro esquinas (fuera del área impresa).
  for (const [x, y, sx, sy] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]]) {
    line(x + sx * o, y, x + sx * (o + L), y);
    line(x, y + sy * o, x, y + sy * (o + L));
  }
  // Marca de doblez en el centro (arriba y abajo).
  if (booklet) {
    const xm = x0 + w / 2;
    line(xm, y0 - o, xm, y0 - o - L, '1 0.8');
    line(xm, y1 + o, xm, y1 + o + L, '1 0.8');
  }
  // Regla de control de escala: 50 mm.
  if (!ruler) return svg;
  const rx = x0;
  const ry = A4.h - 9;
  line(rx, ry, rx + 50, ry);
  for (let i = 0; i <= 50; i += 10) line(rx + i, ry - (i % 50 === 0 ? 1.6 : 1), rx + i, ry);
  return svg;
}

/** Hoja de pegatinas (o la hoja de prueba con sólo los contornos). */
function labelsPage(state, assets, cfg, test) {
  const { w, h: hgt } = cfg.page;
  const style = document.createElement('style');
  style.textContent = `@page { size: ${w}mm ${hgt}mm; margin: 0; } body.labels { width: ${w}mm; height: ${hgt}mm; }`;
  document.head.appendChild(style);
  document.body.className = 'labels';
  const S = cfg.diameter + 2 * cfg.bleed;
  // Hoja girada 180° (metida al revés que la primera vez): cada punto de la
  // hoja cae en el lado contrario de la página y todo se imprime girado.
  const rot = !!cfg.rotated;
  const toPage = (x, y) => (rot ? { x: w - x, y: hgt - y } : { x, y });
  const turn = rot ? 'transform:rotate(180deg);' : '';
  const mark = (x, y, textValue, size = 7) => {
    const p = toPage(x, y);
    const m = document.createElement('div');
    m.className = 'note';
    m.style.cssText += `;left:${p.x + cfg.offsetX - 40}mm;top:${p.y + cfg.offsetY - 3}mm;width:80mm;height:6mm;line-height:6mm;text-align:center;font-size:${size}pt;color:#888;${turn}`;
    m.textContent = textValue;
    document.body.appendChild(m);
  };
  cfg.slots.forEach((slot, i) => {
    const chosen = cfg.selected.includes(i);
    const used = (cfg.used || []).includes(i);
    if (!test && !chosen) return;
    const p = toPage(slot.x, slot.y);
    const left = p.x + cfg.offsetX - S / 2;
    const top = p.y + cfg.offsetY - S / 2;
    const holder = document.createElement('div');
    holder.style.cssText = `position:absolute;left:${left}mm;top:${top}mm;width:${S}mm;height:${S}mm;${turn}`;
    document.body.appendChild(holder);
    if (test) {
      holder.style.opacity = used ? '0.35' : '1';
      holder.appendChild(guideSvg(S, cfg.diameter, cfg.hole, { cross: true }));
      const n = document.createElement('div');
      n.className = 'note';
      n.style.cssText += `;left:0;right:0;top:${S / 2 + cfg.hole / 2 + 3}mm;text-align:center;font-size:10pt`;
      n.textContent = `Pegatina ${i + 1}${used ? ' (usada)' : chosen ? ' (elegida)' : ''}`;
      holder.appendChild(n);
    } else {
      mountSheet(holder, renderLabel(state, assets, { diameter: cfg.diameter, hole: cfg.hole, bleed: cfg.bleed }));
    }
  });
  // Marcas de orientación: flecha hacia la parte de arriba de la hoja y el
  // número de cada pegatina dentro de su agujero (zona que se tira).
  if (cfg.marks !== false) {
    mark(w / 2, 4.5, '▲  ARRIBA DE LA HOJA  ▲');
    cfg.slots.forEach((slot, i) => { if (!(cfg.used || []).includes(i) && cfg.hole >= 12) mark(slot.x, slot.y, String(i + 1), 9); });
  }
  if (test) {
    const note = document.createElement('div');
    note.className = 'note';
    // Va en un hueco donde no haya ningún disco (si no, encima, a lo ancho).
    const top0 = cfg.marks !== false ? 9 : 3;
    const R = cfg.diameter / 2;
    const free = (x, y, bw, bh) => cfg.slots.every((sl) => {
      const p = toPage(sl.x, sl.y);
      const dx = Math.max(x - p.x, 0, p.x - (x + bw));
      const dy = Math.max(y - p.y, 0, p.y - (y + bh));
      return Math.hypot(dx, dy) > R + 1;
    });
    const spots = [[8, top0, w - 16], [8, top0, 72], [w - 80, top0, 72], [8, hgt - 40, 72], [w - 80, hgt - 40, 72]];
    const [nx, ny, nw] = spots.find(([x, y, bw]) => free(x, y, bw, bw > 100 ? 8 : 16)) || spots[0];
    note.style.cssText += `;left:${nx}mm;width:${nw}mm;top:${ny}mm;text-align:${nw > 100 ? 'center' : 'left'}`;
    note.textContent = 'HOJA DE PRUEBA: imprímela al 100 % en papel normal, ponla encima de la hoja de pegatinas y mírala a contraluz. '
      + 'Si los círculos no coinciden, corrige la «calibración» en la app y repite.';
    document.body.appendChild(note);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${hgt}`);
    svg.style.cssText = `position:absolute;left:0;top:0;width:${w}mm;height:${hgt}mm`;
    const y = hgt - 6;
    const line = (x1, y1, x2, y2) => {
      const l = document.createElementNS(NS, 'line');
      Object.entries({ x1, y1, x2, y2, stroke: '#000', 'stroke-width': 0.15 }).forEach(([k, v]) => l.setAttribute(k, v));
      svg.appendChild(l);
    };
    line(10, y, 60, y);
    for (let i = 0; i <= 50; i += 10) line(10 + i, y - (i % 50 === 0 ? 1.6 : 1), 10 + i, y);
    document.body.appendChild(svg);
    const r = document.createElement('div');
    r.className = 'note';
    r.style.cssText += `;left:62mm;top:${y - 2.2}mm`;
    r.textContent = '← esta regla debe medir 50 mm';
    document.body.appendChild(r);
  }
}

/** Trasera de la caja normal en A4 apaisado, con marcas de corte y de pliegue de los lomos. */
async function trayPage(state, assets, payload) {
  document.body.className = 'pdf';
  let scale = payload.fitScale || 1;
  const x0 = (A4.w - TRAY.w) / 2;
  const y0 = (A4.h - TRAY.h) / 2;
  const holder = document.createElement('div');
  holder.style.cssText = `position:absolute;left:${x0}mm;top:${y0}mm`;
  document.body.appendChild(holder);
  const draw = () => mountSheet(holder, renderTray(scaledState(state, scale, payload.fitCols), assets));
  draw();
  await whenReady(document.body);
  // La parte de la lista es un poco más baja (118 mm): si no cabe, se reduce.
  while (state.autoFit !== false && verticalOverflow(holder) && scale > FIT_MIN_SCALE) {
    scale = Math.max(FIT_MIN_SCALE, scale - 0.02);
    draw();
    await whenReady(document.body);
  }
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${A4.w} ${A4.h}`);
  svg.style.cssText = `position:absolute;left:0;top:0;width:${A4.w}mm;height:${A4.h}mm`;
  const line = (x1, y1, x2, y2, dash) => {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1, y1, x2, y2, stroke: '#000', 'stroke-width': 0.12 }).forEach(([k, v]) => l.setAttribute(k, v));
    if (dash) l.setAttribute('stroke-dasharray', dash);
    svg.appendChild(l);
  };
  const x1 = x0 + TRAY.w;
  const y1 = y0 + TRAY.h;
  for (const [x, y, sx, sy] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]]) {
    line(x + sx * MARK_OFFSET, y, x + sx * (MARK_OFFSET + MARK_LEN), y);
    line(x, y + sy * MARK_OFFSET, x, y + sy * (MARK_OFFSET + MARK_LEN));
  }
  for (const x of [x0 + TRAY.spine, x1 - TRAY.spine]) {
    line(x, y0 - MARK_OFFSET, x, y0 - MARK_OFFSET - MARK_LEN, '1 0.8');
    line(x, y1 + MARK_OFFSET, x, y1 + MARK_OFFSET + MARK_LEN, '1 0.8');
  }
  const ry = A4.h - 9;
  line(x0, ry, x0 + 50, ry);
  for (let i = 0; i <= 50; i += 10) line(x0 + i, ry - (i % 50 === 0 ? 1.6 : 1), x0 + i, ry);
  document.body.appendChild(svg);
  const note = document.createElement('div');
  note.className = 'note';
  note.style.left = `${x0 + 56}mm`;
  note.style.top = `${A4.h - 11}mm`;
  note.textContent = `IMPRIMIR AL 100 % / TAMAÑO REAL. Trasera de caja de CD normal (${TRAY.w} × ${TRAY.h} mm). Recorta por las marcas de las esquinas y dobla los lomos por las marcas discontinuas. La regla debe medir 50 mm.`;
  document.body.appendChild(note);
}

/**
 * Hoja de calibración (A4 vertical): reglas en milímetros, el cuadrado de
 * 120 mm del librito y el círculo de 117 mm de la pegatina. Si al imprimirla
 * las medidas no coinciden, la impresora está escalando.
 */
function calibrationPage() {
  const W = 210;
  const H = 297;
  const style = document.createElement('style');
  style.textContent = `@page { size: ${W}mm ${H}mm; margin: 0; } body.calib { width: ${W}mm; height: ${H}mm; position: relative; overflow: hidden; }`;
  document.head.appendChild(style);
  document.body.className = 'calib';
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.style.cssText = `position:absolute;left:0;top:0;width:${W}mm;height:${H}mm`;
  const el = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    svg.appendChild(n);
    return n;
  };
  const font = { 'font-family': 'Inter, sans-serif', fill: '#111' };
  el('text', { x: 15, y: 16, 'font-size': 6, 'font-weight': 700, ...font }, 'Disc Studio · hoja de calibración');
  el('text', { x: 15, y: 22, 'font-size': 3.2, ...font }, 'Imprímela al 100 % / «tamaño real», sin «ajustar a la página». Mide con una regla:');
  el('text', { x: 15, y: 26.5, 'font-size': 3.2, ...font }, 'si la regla de 150 mm no mide 150 mm, la impresora está escalando y los libritos no encajarán en la caja.');
  // Regla horizontal de 150 mm.
  const rx = 30;
  const ry = 40;
  el('line', { x1: rx, y1: ry, x2: rx + 150, y2: ry, stroke: '#000', 'stroke-width': 0.2 });
  for (let i = 0; i <= 150; i += 1) {
    const len = i % 10 === 0 ? 5 : i % 5 === 0 ? 3.2 : 1.8;
    el('line', { x1: rx + i, y1: ry, x2: rx + i, y2: ry + len, stroke: '#000', 'stroke-width': i % 10 === 0 ? 0.2 : 0.1 });
    if (i % 10 === 0) el('text', { x: rx + i, y: ry + 8.5, 'font-size': 2.6, 'text-anchor': 'middle', ...font }, String(i / 10));
  }
  el('text', { x: rx + 75, y: ry - 2.5, 'font-size': 3, 'text-anchor': 'middle', ...font }, '150 mm (en centímetros)');
  // Regla vertical de 200 mm.
  const vx = 15;
  const vy = 60;
  el('line', { x1: vx, y1: vy, x2: vx, y2: vy + 200, stroke: '#000', 'stroke-width': 0.2 });
  for (let i = 0; i <= 200; i += 1) {
    const len = i % 10 === 0 ? 5 : i % 5 === 0 ? 3.2 : 1.8;
    el('line', { x1: vx, y1: vy + i, x2: vx + len, y2: vy + i, stroke: '#000', 'stroke-width': i % 10 === 0 ? 0.2 : 0.1 });
    if (i % 10 === 0 && i) el('text', { x: vx + 6.5, y: vy + i + 1, 'font-size': 2.6, ...font }, String(i / 10));
  }
  el('text', { x: vx + 2, y: vy - 3, 'font-size': 3, ...font }, '200 mm');
  // Cuadrado de 120 mm (librito) con el círculo de 117 mm y el agujero de 15 mm (pegatina).
  const sx = 45;
  const sy = 62;
  el('rect', { x: sx, y: sy, width: 120, height: 120, fill: 'none', stroke: '#000', 'stroke-width': 0.25 });
  el('circle', { cx: sx + 60, cy: sy + 60, r: 58.5, fill: 'none', stroke: '#3cb4e6', 'stroke-width': 0.3 });
  el('circle', { cx: sx + 60, cy: sy + 60, r: 7.5, fill: 'none', stroke: '#3cb4e6', 'stroke-width': 0.3 });
  el('line', { x1: sx + 1.5, y1: sy + 60, x2: sx + 118.5, y2: sy + 60, stroke: '#3cb4e6', 'stroke-width': 0.15, 'stroke-dasharray': '1 1' });
  el('text', { x: sx + 60, y: sy + 126, 'font-size': 3.2, 'text-anchor': 'middle', ...font }, 'Cuadrado: 120 × 120 mm (librito de CD)');
  el('text', { x: sx + 60, y: sy + 82, 'font-size': 3, 'text-anchor': 'middle', fill: '#1f7fa8', 'font-family': 'Inter, sans-serif' }, 'Círculo: 117 mm · agujero 15 mm (pegatina)');
  // Cuadrado de 50 × 50 mm y marcas de corte de ejemplo.
  const qx = 45;
  const qy = 205;
  el('rect', { x: qx, y: qy, width: 50, height: 50, fill: 'none', stroke: '#000', 'stroke-width': 0.25 });
  el('text', { x: qx + 25, y: qy + 26, 'font-size': 3.2, 'text-anchor': 'middle', ...font }, '50 × 50 mm');
  // Margen de 5 mm hasta el borde: si no se ve entero, la impresora no llega.
  el('rect', { x: 5, y: 5, width: W - 10, height: H - 10, fill: 'none', stroke: '#999', 'stroke-width': 0.15, 'stroke-dasharray': '2 1.5' });
  el('text', { x: 105, y: 213, 'font-size': 3, ...font }, 'El recuadro discontinuo está a 5 mm del borde:');
  el('text', { x: 105, y: 217.5, 'font-size': 3, ...font }, 'si no sale entero, tu impresora no llega tan cerca');
  el('text', { x: 105, y: 222, 'font-size': 3, ...font }, 'del borde (deja ese margen en tus diseños).');
  el('text', { x: 105, y: 233, 'font-size': 3, ...font }, 'Para las pegatinas, usa además la «Hoja de prueba»');
  el('text', { x: 105, y: 237.5, 'font-size': 3, ...font }, 'de la pestaña Pegatina y corrige en «Calibración».');
  document.body.appendChild(svg);
}

/**
 * Librito de varias páginas: una página A4 apaisada por cara, ya montada
 * (imposición a caballete), con marcas de corte y de doblez y qué cara es.
 */
function imposedPages(state, assets) {
  const n = pageCount(state);
  document.body.className = 'pdf-multi';
  document.body.replaceChildren();
  const W = 2 * PANEL_MM;
  const x0 = (A4.w - W) / 2;
  const y0 = (A4.h - PANEL_MM) / 2;
  imposition(n).forEach((face, i) => {
    const page = document.createElement('div');
    page.className = 'pdf-page';
    const sheet = renderSheet(state, assets, { editor: false, spread: face.pages });
    Object.assign(sheet.style, { position: 'absolute', left: `${x0}mm`, top: `${y0}mm` });
    page.appendChild(sheet);
    page.appendChild(marksSvg(x0, y0, W, PANEL_MM, true, { ruler: i === 0 }));
    const note = document.createElement('div');
    note.className = 'note';
    note.style.left = `${i === 0 ? x0 + 56 : x0}mm`;
    note.style.top = `${A4.h - 11}mm`;
    note.textContent = `Hoja ${face.sheet} de ${n / 4} · cara ${face.side === 'fuera' ? 'de fuera' : 'de dentro'} (páginas ${face.pages[0]} y ${face.pages[1]}). `
      + (i === 0 ? 'IMPRIMIR AL 100 %, A DOBLE CARA, GIRANDO POR EL LADO CORTO. La regla debe medir 50 mm. ' : '')
      + 'Recorta por las marcas, dobla todas las hojas juntas por el centro y grápalas por el pliegue.';
    page.appendChild(note);
    document.body.appendChild(page);
  });
}

async function main() {
  const payload = await window.api.printPayload();
  if (!payload) return;
  if (payload.mode === 'calibration') {
    try {
      calibrationPage();
      await whenReady(document.body);
      await window.api.printReady(null);
    } catch (err) {
      await window.api.printReady(String(err?.stack || err));
    }
    return;
  }
  try {
    const state = normalizeState(payload.state);
    await applyUserFonts(state.userFonts, payload.assets || {});
    await loadCustomFonts(state.customFonts);
    if (payload.mode === 'tray') {
      await trayPage(state, payload.assets || {}, payload);
      await whenReady(document.body);
      await window.api.printReady(null);
      return;
    }
    if (payload.mode === 'labels' || payload.mode === 'labels-test') {
      labelsPage(state, payload.assets || {}, normalizeSheetConfig(payload.sheet), payload.mode === 'labels-test');
      await whenReady(document.body);
      await window.api.printReady(null);
      return;
    }
    if (payload.mode === 'label-png') {
      const cfg = normalizeSheetConfig(payload.sheet);
      document.body.className = 'png';
      document.body.style.zoom = String((payload.dpi || 300) / 96);
      mountSheet(document.body, renderLabel(state, payload.assets || {}, { diameter: cfg.diameter, hole: cfg.hole, bleed: 0 }));
      await whenReady(document.body);
      await window.api.printReady(null);
      return;
    }
    // Misma escala que calculó el editor (ajuste automático), para que el PDF/PNG sea idéntico.
    let scale = payload.fitScale || 1;
    const cols = payload.fitCols;
    const multi = isMultipage(state);
    // PNG/SVG de un librito de varias páginas: el pliego que se ve; el ajuste
    // de la lista se mide siempre en la página de la lista.
    const spread = multi ? (payload.mode === 'png' && payload.spread?.length ? payload.spread : [listPage(state)]) : null;
    let sheet = renderSheet(scaledState(state, scale, cols), payload.assets || {}, { editor: false, spread: multi ? [listPage(state)] : null });
    const W = sheetWidth(state, spread);

    // Comprobación final: si a este tamaño de página la lista se saliera
    // (redondeos distintos al del editor), se reduce un poco más.
    const refit = async (current, mount) => {
      await whenReady(document.body); // medir con las tipografías ya cargadas
      if (state.autoFit === false) return current;
      let el = current;
      while (verticalOverflow(el) && scale > FIT_MIN_SCALE) {
        scale = Math.max(FIT_MIN_SCALE, scale - 0.02);
        el = renderSheet(scaledState(state, scale, cols), payload.assets || {}, { editor: false, spread: multi ? [listPage(state)] : null });
        mount(el);
      }
      return el;
    };

    if (multi) {
      // Primero se ajusta la lista (fuera de la vista); luego se monta lo pedido con esa escala.
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;left:-1000mm;top:0';
      document.body.appendChild(probe);
      mountSheet(probe, sheet);
      await refit(sheet, (el) => mountSheet(probe, el));
      probe.remove();
      const fitted = scaledState(state, scale, cols);
      if (payload.mode === 'png') {
        document.body.className = 'png';
        document.body.style.zoom = String((payload.dpi || 300) / 96);
        mountSheet(document.body, renderSheet(fitted, payload.assets || {}, { editor: false, spread }));
      } else {
        imposedPages(fitted, payload.assets || {});
      }
      await whenReady(document.body);
      await window.api.printReady(null);
      return;
    }

    if (payload.mode === 'png') {
      document.body.className = 'png';
      // 1 mm CSS = 96/25,4 px; a 300 ppp hacen falta 300/25,4 px por mm.
      document.body.style.zoom = String((payload.dpi || 300) / 96);
      mountSheet(document.body, sheet);
      sheet = await refit(sheet, (el) => mountSheet(document.body, el));
    } else {
      document.body.className = 'pdf';
      const x0 = (A4.w - W) / 2;
      const y0 = (A4.h - PANEL_MM) / 2;
      sheet.style.position = 'absolute';
      sheet.style.left = `${x0}mm`;
      sheet.style.top = `${y0}mm`;
      mountSheet(document.body, sheet);
      sheet = await refit(sheet, (el) => {
        Object.assign(el.style, { position: 'absolute', left: `${x0}mm`, top: `${y0}mm` });
        mountSheet(document.body, el);
      });
      document.body.appendChild(marksSvg(x0, y0, W, PANEL_MM, state.booklet.enabled));
      const note = document.createElement('div');
      note.className = 'note';
      note.style.left = `${x0 + 56}mm`;
      note.style.top = `${A4.h - 11}mm`;
      note.textContent = `IMPRIMIR AL 100 % / TAMAÑO REAL (sin «ajustar a la página»). `
        + `Hoja ${W} × ${PANEL_MM} mm. Recorta por las marcas de las esquinas`
        + `${state.booklet.enabled ? ' y dobla por la marca central' : ''}. La regla de la izquierda debe medir 50 mm.`;
      document.body.appendChild(note);
    }
    await whenReady(document.body);
    await window.api.printReady(null);
  } catch (err) {
    await window.api.printReady(String(err?.stack || err));
  }
}

main();
