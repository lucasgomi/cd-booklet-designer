// Montaje de las hojas de impresión a tamaño real (en mm). Lo usan la página
// de exportación (print.js → PDF) y la vista previa a escala del espacio
// «Imprimir», así que lo que se ve es exactamente lo que se imprime.
import { renderSheet, mountSheet, whenReady, scaledState, verticalOverflow, FIT_MIN_SCALE } from '../shared/render.js';
import { cloneDesign } from '../shared/dom.js';
import { sheetWidth, PANEL_MM } from '../shared/model.js';
import { isMultipage, imposition, listPage, pageCount } from '../shared/pages.js';
import { renderLabel, guideSvg, normalizeSheetConfig } from '../shared/disc-label.js';
import { renderTray, fitTray, TRAY } from '../shared/tray.js';
import { tr, langReady } from '../renderer/i18n.js';
import { X_SIZE, X_STROKE, xColor, xPlace } from '../shared/print-trial.js';

export const PAPERS = {
  a4: { name: 'A4', w: 210, h: 297 },
  letter: { name: 'Carta (EE. UU.)', w: 215.9, h: 279.4 },
};
const MARK_OFFSET = 3;  // mm entre el corte y la marca
const MARK_LEN = 6;     // mm de largo de cada marca
/** Sangrado del librito y la trasera (mm): no pasa de MARK_OFFSET, para no tapar las marcas. */
export const BLEEDS = [0, 2, 3];
const NS = 'http://www.w3.org/2000/svg';

/**
 * Opciones del papel, saneadas: { paper, copies (hojas sueltas por página),
 * marks, bleed (mm) }. Sin marcas no hay sangrado: no se sabría por dónde cortar.
 */
export function printOptions(o = {}) {
  const marks = o?.marks !== false;
  const bleed = BLEEDS.includes(Number(o?.bleed ?? 3)) ? Number(o?.bleed ?? 3) : 3;
  return { paper: Object.hasOwn(PAPERS, o?.paper) ? o.paper : 'a4', copies: Number(o?.copies) === 2 ? 2 : 1, marks, bleed: marks ? bleed : 0 };
}
const landscape = (id) => ({ w: PAPERS[id].h, h: PAPERS[id].w });

/** ¿Cabe este tamaño dos veces en la página? (sólo hojas sueltas de 120 × 120 mm) */
export const canDouble = (state) => !state.booklet?.enabled;

/**
 * ¿Caben una carátula suelta (120 × 120) y la trasera (151 × 118) en el mismo
 * folio? De pie sobran 39 mm, pero el librito abierto (240 mm) no cabe con nada
 * más, y el de varias páginas va a doble cara.
 */
export const canPair = (state) => (state.box || 'jewel') === 'jewel' && !isMultipage(state);

function newPage(root, size) {
  const page = document.createElement('div');
  page.className = 'print-page';
  page.style.cssText = `position:relative;width:${size.w}mm;height:${size.h}mm;overflow:hidden;background:#fff`;
  root.appendChild(page);
  return page;
}

function layer(page, size) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
  svg.style.cssText = `position:absolute;left:0;top:0;width:${size.w}mm;height:${size.h}mm;pointer-events:none`;
  page.appendChild(svg);
  const el = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    svg.appendChild(n);
    return n;
  };
  const line = (x1, y1, x2, y2, dash, width = 0.12) => el('line', { x1, y1, x2, y2, stroke: '#000', 'stroke-width': width, ...(dash ? { 'stroke-dasharray': dash } : {}) });
  return { svg, el, line };
}

function note(page, text, css) {
  const n = document.createElement('div');
  n.className = 'print-note';
  n.style.cssText = `position:absolute;font:7pt/1.3 Inter,sans-serif;color:#444;${css}`;
  n.textContent = tr(text);
  page.appendChild(n);
  return n;
}

/** Marcas de corte en las esquinas y de doblez en `folds` (posiciones x). */
function marks(L, x0, y0, w, hgt, folds = []) {
  const x1 = x0 + w;
  const y1 = y0 + hgt;
  const o = MARK_OFFSET;
  const e = o + MARK_LEN;
  for (const [x, y, sx, sy] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]]) {
    L.line(x + sx * o, y, x + sx * e, y);
    L.line(x, y + sy * o, x, y + sy * e);
  }
  for (const x of folds) {
    L.line(x, y0 - o, x, y0 - e, '1 0.8');
    L.line(x, y1 + o, x, y1 + e, '1 0.8');
  }
}

/** Regla de control de 50 mm. */
function ruler(L, x, y, width = 0.12) {
  L.line(x, y, x + 50, y, null, width);
  for (let i = 0; i <= 50; i += 10) L.line(x + i, y - (i % 50 === 0 ? 1.6 : 1), x + i, y, null, width);
}

/** Pone la hoja en la página y ejecuta sus ajustes de después de montarla (como el editor). */
async function placeSheet(page, sheet, x, y) {
  Object.assign(sheet.style, { position: 'absolute', left: `${x}mm`, top: `${y}mm` });
  page.appendChild(sheet);
  await whenReady(sheet);
  for (const fn of sheet._afterMount || []) fn();
}

/**
 * Sangrado: el diseño sigue `b` mm más allá del corte, reflejado como en un
 * espejo. Así, si la tijera se va un poco, no queda un filo blanco, y vale
 * para cualquier plantilla sin tocarla. Son copias de `piece` (ya terminada)
 * recortadas por fuera de cada lado y de cada esquina.
 */
function addBleed(page, piece, x0, y0, w, hgt, b) {
  if (!b) return;
  // El navegador redondea los filos a píxeles enteros (0,26 mm) y dejaría un hilo
  // blanco en el corte. Por eso se empalma `c` mm hacia dentro, donde todo es
  // macizo; con la copia metida el doble, los dos lados enseñan ahí lo mismo.
  const c = 0.3;
  const o = 2 * c;
  // El blanco que lleva debajo asomaría un punto en ese filo; la página ya es blanca.
  piece.style.background = 'transparent';
  const cover = piece.querySelector('.cdb-panel-cover');
  if (cover && !cover.querySelector(':scope > img')) cover.style.background = 'transparent';
  for (const sy of [-1, 0, 1]) {
    for (const sx of [-1, 0, 1]) {
      if (!sx && !sy) continue;
      const box = document.createElement('div');
      box.className = 'print-bleed';
      box.setAttribute('aria-hidden', 'true');
      const left = sx < 0 ? -b : sx > 0 ? w - o : 0;
      const top = sy < 0 ? -b : sy > 0 ? hgt - o : 0;
      box.style.cssText = `position:absolute;overflow:hidden;left:${x0 + left}mm;top:${y0 + top}mm;width:${sx ? b + o : w}mm;height:${sy ? b + o : hgt}mm`;
      const copy = cloneDesign(piece);
      // Los lomos son tan estrechos que se colarían sus letras del revés: ahí, sólo el fondo.
      for (const t of copy.querySelectorAll('.cdb-spine > *')) t.remove();
      // Reflejada sobre su propio borde: el filo de la copia toca el del diseño.
      Object.assign(copy.style, {
        position: 'absolute', transformOrigin: '50% 50%', transform: `scale(${sx ? -1 : 1}, ${sy ? -1 : 1})`,
        left: `${sx < 0 ? b + o - w : 0}mm`, top: `${sy < 0 ? b + o - hgt : 0}mm`,
      });
      box.appendChild(copy);
      page.insertBefore(box, page.firstChild);
    }
  }
  piece.style.clipPath = `inset(${c}mm)`;
}

// ------------------------------------------------------------- librito

/**
 * Lista ajustada: misma escala que calculó el editor y, si a este tamaño se
 * saliera (redondeos distintos), un poco menos. Devuelve el estado final.
 */
export async function fittedState(root, state, assets, payload) {
  let scale = payload.fitScale || 1;
  const cols = payload.fitCols;
  if (state.autoFit === false) return scaledState(state, scale, cols);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:-1000mm;top:0';
  root.appendChild(probe);
  const spread = isMultipage(state) ? [listPage(state)] : null;
  for (;;) {
    const el = renderSheet(scaledState(state, scale, cols), assets, { editor: false, spread });
    mountSheet(probe, el);
    await whenReady(probe);
    if (!verticalOverflow(el) || scale <= FIT_MIN_SCALE) break;
    scale = Math.max(FIT_MIN_SCALE, scale - 0.02);
  }
  probe.remove();
  return scaledState(state, scale, cols);
}

async function bookletPages(root, state, assets, payload, opt) {
  const size = landscape(opt.paper);
  const fitted = await fittedState(root, state, assets, payload);
  const y0 = (size.h - PANEL_MM) / 2;
  if (isMultipage(state)) {
    // Una página por cara, ya montada (imposición a caballete).
    const n = pageCount(state);
    const W = 2 * PANEL_MM;
    const x0 = (size.w - W) / 2;
    const faces = [];
    for (const [i, face] of imposition(n).entries()) {
      const page = newPage(root, size);
      const sheet = renderSheet(fitted, assets, { editor: false, spread: face.pages });
      await placeSheet(page, sheet, x0, y0);
      addBleed(page, sheet, x0, y0, W, PANEL_MM, opt.bleed);
      const L = layer(page, size);
      if (opt.marks) marks(L, x0, y0, W, PANEL_MM, [x0 + W / 2]);
      if (i === 0) ruler(L, x0, size.h - 9);
      note(page, `Hoja ${face.sheet} de ${n / 4} · cara ${face.side === 'fuera' ? 'de fuera' : 'de dentro'} (páginas ${face.pages[0]} y ${face.pages[1]}). ${i === 0 ? 'IMPRIMIR AL 100 %, A DOBLE CARA, CON GIRO POR EL LADO CORTO. La regla debe medir 50 mm. ' : ''}Recorta por las marcas de corte, dobla todas las hojas juntas por el centro y grápalas por el pliegue.`, `left:${i === 0 ? x0 + 56 : x0}mm;top:${size.h - 11}mm`);
      page.dataset.label = `Hoja ${face.sheet} · ${face.side === 'fuera' ? 'fuera' : 'dentro'}`;
      faces.push(page);
    }
    return faces;
  }
  const W = sheetWidth(state);
  const copies = canDouble(state) ? opt.copies : 1;
  const gap = 20; // sitio para las marcas de corte de las dos copias
  const x0 = (size.w - W * copies - gap * (copies - 1)) / 2;
  const page = newPage(root, size);
  const L = [];
  for (let c = 0; c < copies; c += 1) {
    const x = x0 + c * (W + gap);
    const sheet = renderSheet(fitted, assets, { editor: false });
    await placeSheet(page, sheet, x, y0);
    addBleed(page, sheet, x, y0, W, PANEL_MM, opt.bleed);
    L.push(x);
  }
  const top = layer(page, size);
  if (opt.marks) for (const x of L) marks(top, x, y0, W, PANEL_MM, state.booklet.enabled ? [x + W / 2] : []);
  ruler(top, x0, size.h - 9);
  note(page, `IMPRIMIR AL 100 % (TAMAÑO REAL), sin «ajustar a la página». Hoja de ${W} × ${PANEL_MM} mm. ${opt.marks ? `Recorta por las marcas de corte${state.booklet.enabled ? ' y dobla por la marca central' : ''}. ` : ''}La regla de la izquierda debe medir 50 mm.`,
  `left:${x0 + 56}mm;top:${size.h - 11}mm;right:10mm`);
  page.dataset.label = state.booklet.enabled ? 'Libreto' : 'Hoja interior';
  return [page];
}

// ------------------------------------------------------------- trasera

/** Trasera de la caja normal, con marcas de corte y de pliegue de los lomos. */
async function placeTray(page, x0, y0, state, assets, payload, opt) {
  let scale = payload.fitScale || 1;
  const holder = document.createElement('div');
  holder.style.cssText = `position:absolute;left:${x0}mm;top:${y0}mm`;
  page.appendChild(holder);
  const draw = () => mountSheet(holder, renderTray(scaledState(state, scale, payload.fitCols), assets));
  draw();
  await whenReady(holder);
  if (state.layout >= 2) {
    // Medida con las letras ya cargadas.
    mountSheet(holder, renderTray(fitTray(state, assets, null, (el) => mountSheet(holder, el)), assets));
    await whenReady(holder);
    addBleed(page, holder.firstElementChild, x0, y0, TRAY.w, TRAY.h, opt.bleed);
    return;
  }
  // La parte de la lista es un poco más baja (118 mm): si no cabe, se reduce.
  while (state.autoFit !== false && verticalOverflow(holder) && scale > FIT_MIN_SCALE) {
    scale = Math.max(FIT_MIN_SCALE, scale - 0.02);
    draw();
    await whenReady(holder);
  }
  addBleed(page, holder.firstElementChild, x0, y0, TRAY.w, TRAY.h, opt.bleed);
}
const trayFolds = (x0) => [x0 + TRAY.spine, x0 + TRAY.w - TRAY.spine];

async function trayPages(root, state, assets, payload, opt) {
  const size = landscape(opt.paper);
  const x0 = (size.w - TRAY.w) / 2;
  const y0 = (size.h - TRAY.h) / 2;
  const page = newPage(root, size);
  await placeTray(page, x0, y0, state, assets, payload, opt);
  const L = layer(page, size);
  if (opt.marks) marks(L, x0, y0, TRAY.w, TRAY.h, trayFolds(x0));
  ruler(L, x0, size.h - 9);
  note(page, `IMPRIMIR AL 100 % (TAMAÑO REAL). Contraportada de caja de CD estándar (${TRAY.w} × ${TRAY.h} mm). ${opt.marks ? 'Recorta por las marcas de corte y dobla los lomos por las marcas discontinuas. ' : ''}La regla debe medir 50 mm.`,
    `left:${x0 + 56}mm;top:${size.h - 11}mm;right:10mm`);
  page.dataset.label = 'Contraportada y lomos';
  return [page];
}

// ----------------------------------------------- dos carátulas en un folio

/** Un folio de pie con la carátula de delante (la portada o, si no hay, el interior) y la trasera debajo. */
async function pairPage(root, state, assets, payload, opt) {
  const size = { w: PAPERS[opt.paper].w, h: PAPERS[opt.paper].h };
  const page = newPage(root, size);
  const cover = state.booklet.enabled;
  const top = 14;
  const gap = 14; // las marcas de una y otra caen a distinta altura de x: no se tocan
  const xa = (size.w - PANEL_MM) / 2;
  const xb = (size.w - TRAY.w) / 2;
  const yb = top + PANEL_MM + gap;
  const fitted = await fittedState(root, state, assets, payload);
  const sheet = renderSheet(fitted, assets, { editor: false, face: cover ? 'cover' : null });
  await placeSheet(page, sheet, xa, top);
  addBleed(page, sheet, xa, top, PANEL_MM, PANEL_MM, opt.bleed);
  await placeTray(page, xb, yb, state, assets, payload, opt);
  const L = layer(page, size);
  if (opt.marks) {
    marks(L, xa, top, PANEL_MM, PANEL_MM);
    marks(L, xb, yb, TRAY.w, TRAY.h, trayFolds(xb));
  }
  ruler(L, xa, size.h - 6);
  note(page, 'IMPRIMIR AL 100 % (TAMAÑO REAL). La regla debe medir 50 mm.', `left:${xa + 54}mm;top:${size.h - 8.5}mm;width:78mm`);
  page.dataset.label = `${cover ? 'Portada' : 'Interior'} y contraportada`;
  return [page];
}

// ------------------------------------------------------------- pegatinas

const CODE_W = 36;   // mm que ocupa el código de la hoja
const CODE_LINE = 5; // mm por línea (una por impresión)

/** Hueco de la hoja para el código, lejos de las pegatinas, del borde y de las X de la prueba; null si no cabe. */
export function codeSpot(cfg) {
  const { w, h: hgt } = cfg.page;
  const R = cfg.diameter / 2 + cfg.bleed + 2;
  const tall = CODE_LINE * cfg.slots.length;
  for (let y = 30; y <= hgt - 30 - tall; y += 4) {
    for (let x = 10; x <= w - 10 - CODE_W; x += 4) {
      if (cfg.slots.every((s) => Math.hypot(Math.max(x - s.x, 0, s.x - x - CODE_W), Math.max(y - s.y, 0, s.y - y - tall)) > R)) return { x, y };
    }
  }
  return null;
}

/** Prueba de las X (print-trial.js): una X pequeña en una esquina sin CDs, sin giro ni ajuste. */
function trialPage(root, n, cfg) {
  const at = xPlace(n, cfg);
  if (!at) throw new Error('Esta hoja no tiene ninguna esquina sin pegatinas para imprimir la marca');
  const page = newPage(root, cfg.page);
  const { id, color } = xColor(n);
  const { el } = layer(page, cfg.page);
  const r = X_SIZE / 2;
  for (const k of [1, -1]) el('line', { x1: at.x - r, y1: at.y - r * k, x2: at.x + r, y2: at.y + r * k, stroke: color, 'stroke-width': X_STROKE, 'stroke-linecap': 'round' });
  page.dataset.label = `X ${id}`;
  return [page];
}

/** Hoja de pegatinas (o la hoja de prueba con sólo los contornos). */
function labelsPage(root, state, assets, cfg, test, others = []) {
  const { w, h: hgt } = cfg.page;
  const page = newPage(root, cfg.page);
  const S = cfg.diameter + 2 * cfg.bleed;
  // Página girada 180°: cada punto de la hoja cae en el lado contrario y todo
  // se imprime girado (ver docs/rediseno/orientacion-papel.md).
  const rot = !!cfg.rotated;
  const toPage = (x, y) => (rot ? { x: w - x, y: hgt - y } : { x, y });
  const turn = rot ? 'transform:rotate(180deg);' : '';
  const mark = (x, y, textValue, size = 7) => {
    const p = toPage(x, y);
    note(page, textValue, `left:${p.x + cfg.offsetX - 40}mm;top:${p.y + cfg.offsetY - 3}mm;width:80mm;height:6mm;line-height:6mm;text-align:center;font-size:${size}pt;color:#888;${turn}`);
  };
  cfg.slots.forEach((slot, i) => {
    const chosen = cfg.selected.includes(i);
    const used = (cfg.used || []).includes(i);
    if (!test && !chosen) return;
    const p = toPage(slot.x, slot.y);
    const holder = document.createElement('div');
    holder.style.cssText = `position:absolute;left:${p.x + cfg.offsetX - S / 2}mm;top:${p.y + cfg.offsetY - S / 2}mm;width:${S}mm;height:${S}mm;${turn}`;
    page.appendChild(holder);
    if (test) {
      holder.style.opacity = used ? '0.35' : '1';
      holder.appendChild(guideSvg(S, cfg.diameter, cfg.hole, { cross: true }));
      note(holder, `Pegatina ${i + 1}${used ? ' (usada)' : chosen ? ' (seleccionada)' : ''}`, `left:0;right:0;top:${S / 2 + cfg.hole / 2 + 3}mm;text-align:center;font-size:10pt`);
    } else {
      const own = others.find((o) => o.slot === i); // otro disco de la misma colección
      mountSheet(holder, renderLabel(own?.state || state, own?.assets || assets, { diameter: cfg.diameter, hole: cfg.hole, bleed: cfg.bleed }));
    }
  });
  // Marcas de orientación: flecha hacia la parte de arriba de la hoja y el
  // número de cada pegatina dentro de su agujero (zona que se tira).
  if (cfg.marks !== false || test) mark(w / 2, 4.5, '▲  ARRIBA DE LA HOJA  ▲');
  if (cfg.marks !== false) cfg.slots.forEach((slot, i) => { if (!(cfg.used || []).includes(i) && cfg.hole >= 12) mark(slot.x, slot.y, String(i + 1), 9); });
  if (!test && cfg.marks !== false && cfg.code) {
    // Código de la hoja, en un hueco sin pegatinas. Cada impresión añade el suyo
    // debajo del anterior: vale el último.
    const spot = codeSpot(cfg);
    if (spot) mark(spot.x + CODE_W / 2, spot.y + CODE_LINE * ((cfg.used || []).length + 0.5), `${cfg.code} · quedan ${cfg.slots.length - (cfg.used || []).length - cfg.selected.length}`, 9);
  }
  if (test) {
    // La nota va en un hueco donde no haya ningún disco (si no, encima, a lo ancho).
    const top0 = 9;
    const R = cfg.diameter / 2;
    const free = (x, y, bw, bh) => cfg.slots.every((sl) => {
      const p = toPage(sl.x, sl.y);
      const dx = Math.max(x - p.x, 0, p.x - (x + bw));
      const dy = Math.max(y - p.y, 0, p.y - (y + bh));
      return Math.hypot(dx, dy) > R + 1;
    });
    const spots = [[8, top0, w - 16], [8, top0, 72], [w - 80, top0, 72], [8, hgt - 40, 72], [w - 80, hgt - 40, 72]];
    const [nx, ny, nw] = spots.find(([x, y, bw]) => free(x, y, bw, bw > 100 ? 8 : 16)) || spots[0];
    note(page, 'HOJA DE PRUEBA. Imprímela al 100 % en papel normal, superponla a la hoja adhesiva y míralas a contraluz. Si los contornos no coinciden, corrige el valor en Imprimir > Desplazamiento y repite la prueba.', `left:${nx}mm;width:${nw}mm;top:${ny}mm;text-align:${nw > 100 ? 'center' : 'left'}`);
    ruler(layer(page, cfg.page), 10, hgt - 6, 0.15);
    note(page, '← mide 50 mm', `left:62mm;top:${hgt - 8.2}mm`);
  }
  page.dataset.label = test ? 'Hoja de prueba' : 'Pegatinas del disco';
  return [page];
}

// ------------------------------------------------------------ calibración

/**
 * Hoja de calibración (vertical): reglas en milímetros, el cuadrado de 120 mm
 * del librito y el círculo de 117 mm de la pegatina. Si al imprimirla las
 * medidas no coinciden, la impresora está escalando.
 */
function calibrationPage(root) {
  const size = { w: PAPERS.a4.w, h: PAPERS.a4.h };
  const { w: W, h: H } = size;
  const page = newPage(root, size);
  const { el } = layer(page, size);
  const font = { 'font-family': 'Inter, sans-serif', fill: '#111' };
  const text = (x, y, s, t, extra = {}) => el('text', { x, y, 'font-size': s, ...font, ...extra }, tr(t));
  const mid = { 'text-anchor': 'middle' };
  text(15, 16, 6, 'Disc Studio · hoja de calibración', { 'font-weight': 700 });
  text(15, 22, 3.2, 'Imprímela al 100 % («tamaño real»), sin «ajustar a la página». Mide con una regla:');
  text(15, 26.5, 3.2, 'si la regla de 150 mm no mide 150 mm, la impresora altera la escala y las carátulas no encajarán en la caja.');
  const scale = (x, y, len, vertical) => {
    const L = (a1, a2, sw) => el('line', { ...a1, ...a2, stroke: '#000', 'stroke-width': sw });
    L({ x1: x, y1: y }, vertical ? { x2: x, y2: y + len } : { x2: x + len, y2: y }, 0.2);
    for (let i = 0; i <= len; i += 1) {
      const t = i % 10 === 0 ? 5 : i % 5 === 0 ? 3.2 : 1.8;
      const sw = i % 10 === 0 ? 0.2 : 0.1;
      if (vertical) L({ x1: x, y1: y + i }, { x2: x + t, y2: y + i }, sw); else L({ x1: x + i, y1: y }, { x2: x + i, y2: y + t }, sw);
      if (i % 10 === 0 && (i || !vertical)) text(vertical ? x + 6.5 : x + i, vertical ? y + i + 1 : y + 8.5, 2.6, String(i / 10), vertical ? {} : mid);
    }
  };
  scale(30, 40, 150, false);
  text(105, 37.5, 3, '150 mm (en centímetros)', mid);
  scale(15, 60, 200, true);
  text(17, 57, 3, '200 mm');
  // Cuadrado de 120 mm (librito) con el círculo de 117 mm y el agujero de 15 mm (pegatina).
  const sx = 45;
  const sy = 62;
  const blue = { fill: 'none', stroke: '#3cb4e6' };
  el('rect', { x: sx, y: sy, width: 120, height: 120, fill: 'none', stroke: '#000', 'stroke-width': 0.25 });
  el('circle', { cx: sx + 60, cy: sy + 60, r: 58.5, ...blue, 'stroke-width': 0.3 });
  el('circle', { cx: sx + 60, cy: sy + 60, r: 7.5, ...blue, 'stroke-width': 0.3 });
  el('line', { x1: sx + 1.5, y1: sy + 60, x2: sx + 118.5, y2: sy + 60, ...blue, 'stroke-width': 0.15, 'stroke-dasharray': '1 1' });
  text(sx + 60, sy + 126, 3.2, 'Cuadrado: 120 × 120 mm (libreto de CD)', mid);
  text(sx + 60, sy + 82, 3, 'Círculo: 117 mm · agujero 15 mm (pegatina)', { ...mid, fill: '#1f7fa8' });
  el('rect', { x: 45, y: 205, width: 50, height: 50, fill: 'none', stroke: '#000', 'stroke-width': 0.25 });
  text(70, 231, 3.2, '50 × 50 mm', mid);
  // Margen de 5 mm hasta el borde: si no se ve entero, la impresora no llega.
  el('rect', { x: 5, y: 5, width: W - 10, height: H - 10, fill: 'none', stroke: '#999', 'stroke-width': 0.15, 'stroke-dasharray': '2 1.5' });
  ['El recuadro discontinuo está a 5 mm del borde:', 'si no aparece completo, la impresora no alcanza ese margen', 'del borde (deja ese margen en tus diseños).'].forEach((t, i) => text(105, 213 + i * 4.5, 3, t));
  ['Para las pegatinas, usa además la «Hoja de prueba»', 'del espacio Imprimir de la aplicación.'].forEach((t, i) => text(105, 233 + i * 4.5, 3, t));
  page.dataset.label = 'Hoja de calibración';
  return [page];
}

/** Corrige la escala de la impresora (`scale`: % en cada sentido) desde el centro de la hoja. */
function applyScale(pages, scale) {
  const k = (v) => Math.min(1.03, Math.max(0.97, (Number(v) || 100) / 100));
  const [x, y] = [k(scale?.x), k(scale?.y)];
  if (x === 1 && y === 1) return;
  for (const page of pages) {
    const all = document.createElement('div');
    all.style.cssText = `position:absolute;inset:0;transform:scale(${x},${y});transform-origin:50% 50%`;
    all.append(...page.childNodes);
    page.appendChild(all);
  }
}

/**
 * Monta en `root` todas las páginas de un trabajo y devuelve sus elementos.
 * `payload.mode`: pdf (con `parts`: booklet y/o tray, o pair), tray, labels,
 * labels-test, labels-x (con `trial`: número de intento) o calibration. `payload.print`: papel, copias y marcas;
 * `payload.scale`: corrección de la impresora (la calibración sale siempre sin ella: es la que mide).
 */
export async function buildPages(root, payload, state) {
  await langReady; // las notas impresas van en el idioma de la app
  const assets = payload.assets || {};
  const opt = printOptions(payload.print);
  const finish = async (list) => { await whenReady(root); if (payload.mode !== 'calibration') applyScale(list, payload.scale); return list; };
  let pages;
  if (payload.mode === 'calibration') pages = calibrationPage(root);
  else if (payload.mode === 'labels-x') pages = trialPage(root, Number(payload.trial) || 0, normalizeSheetConfig(payload.sheet));
  else if (payload.mode === 'labels' || payload.mode === 'labels-test') {
    pages = labelsPage(root, state, assets, normalizeSheetConfig(payload.sheet), payload.mode === 'labels-test', payload.others);
  } else {
    const parts = payload.mode === 'tray' ? ['tray'] : (payload.parts?.length ? payload.parts : ['booklet']);
    pages = [];
    if (parts.includes('pair') && canPair(state)) return finish(await pairPage(root, state, assets, payload, opt));
    if (parts.includes('booklet') || parts.includes('pair')) pages.push(...await bookletPages(root, state, assets, payload, opt));
    if (parts.includes('tray')) pages.push(...await trayPages(root, state, assets, payload, opt));
  }
  return finish(pages);
}
