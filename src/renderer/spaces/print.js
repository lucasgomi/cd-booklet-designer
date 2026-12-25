// Espacio «Imprimir»: qué se imprime (izquierda), la hoja a escala (centro) y
// sus opciones, la impresora y las comprobaciones (derecha). Lo de las
// pegatinas, paso a paso, está en sticker-assistant.js.
import { locale, percent } from '../i18n.js';
import { h, section, propSection, row, select, toggle, button, numberInput, toast, prompt } from '../ui.js';
import { icon } from '../icons.js';
import { store, commit } from '../store.js';
import { getPref, setPref } from '../prefs.js';
import { artSlot, findArt } from '../art.js';
import { pieceThumb } from '../design-pics.js';
import { hasTray } from '../surfaces.js';
import { setWorkspace } from '../workspace.js';
import { designPicker } from '../collection.js';
import { PAPERS, BLEEDS, printOptions, canDouble, canPair } from '../../print/pages.js';
import { isMultipage, pageCount } from '../../shared/pages.js';
import { blocking } from '../../shared/preflight.js';
import { hasScale, isCalibrated, scaleFrom } from '../../shared/printers.js';
import {
  sheetConfig, setSheet, chooseSheet, sheetFormats, saveFormat, removeFormat, setSlotCount, startedSheets, openStarted, forgetSheet, resetPrinter, newSheet, sheetCode, printer, printerList, setPrinter, usePrinter, addPrinter, removePrinter,
  freeSlots, markPrinted, labelPayload, exportLabelsPdf, exportLabelPng, onPrintingChange,
} from '../printing.js';
import { feedSteps, richText } from '../feed-diagram.js';
import { feedPicture } from '../feed-photo.js';
import { pageView, sheetMap, checksFor, checkList, scaleText } from '../print-parts.js';
import { openAssistant } from './sticker-assistant.js';

let actions = null; // { payload(), exportPdf(extra), exportTray(), exportCalibration(), help() }, los pone app.js
let ui = null;
let item = 'booklet';
let withTray = true;

export function initPrint(a) {
  actions = a;
  onPrintingChange(() => { if (ui && (item === 'label' || item === 'calibration')) { paintOptions(); show(); } });
}

const options = () => printOptions(getPref('print'));
// Sobre lo guardado, no sobre lo saneado: quitar las marcas no debe borrar el sangrado elegido.
const setOption = (patch) => { setPref('print', { ...getPref('print'), ...patch }); paintOptions(); show(); };
/**
 * Formas de repartir las carátulas en el papel, la primera por defecto:
 *   pair    portada (o interior) y trasera juntas en un folio, de pie
 *   fold    portada e interior juntos en un folio, que se dobla
 *   single  sólo el interior
 * El librito de varias páginas tiene la suya propia, sin elección.
 */
function layouts(state = store.state) {
  if (isMultipage(state)) return [];
  const cover = state.booklet.enabled;
  return [
    canPair(state) ? { id: 'pair', title: cover ? 'Portada y contraportada juntas' : 'Interior y contraportada juntos', text: cover ? 'En una hoja, sin el interior' : 'Las dos piezas en una hoja' } : null,
    cover ? { id: 'fold', title: 'Portada e interior juntos', text: 'En una hoja que se dobla por la mitad' } : null,
    cover ? null : { id: 'single', title: 'Solo el interior', text: '120 × 120 mm' },
  ].filter(Boolean);
}
function layout() {
  const all = layouts();
  return (all.find((l) => l.id === getPref('print')?.layout) || all[0])?.id || 'multi';
}
/** Lo que lleva el PDF de las carátulas. Lo usan esta pantalla y el menú Exportar. */
export function printParts() {
  if (layout() === 'pair') return ['pair'];
  return withTray && hasTray() ? ['booklet', 'tray'] : ['booklet'];
}
const paperName = () => PAPERS[options().paper].name;

function items() {
  const { state } = store;
  const multi = isMultipage(state);
  return [
    { id: 'booklet', icon: 'booklet', title: multi ? `Libreto de ${pageCount(state)} páginas` : 'Carátulas', size: multi ? 'A doble cara, para doblar y grapar' : layouts().find((l) => l.id === layout()).title },
    hasTray() ? { id: 'tray', icon: 'tray', title: 'Contraportada', size: '151 × 118 mm, con lomos' } : null,
    { id: 'label', icon: 'disc', title: 'Pegatina del CD', size: `Ø ${sheetConfig().diameter} mm, hoja adhesiva` },
    { id: 'calibration', icon: 'ruler', title: 'Hoja de calibración', size: 'Comprobación de la escala' },
  ].filter(Boolean);
}

/** Trabajo que se ve (y se imprime) para lo elegido. */
function job() {
  if (item === 'calibration') return { mode: 'calibration' };
  // La hoja de pegatinas se enseña como la tienes delante: sin giro ni ajuste.
  if (item === 'label') return { ...labelPayload(), mode: 'labels', sheet: { ...sheetConfig(), rotated: false, offsetX: 0, offsetY: 0 }, scale: null };
  const parts = item === 'tray' ? ['tray'] : printParts();
  return { ...actions.payload(), mode: 'pdf', parts, print: options(), scale: null }; // la corrección de la impresora no se enseña
}

async function show() {
  if (!ui) return;
  const j = job();
  const pages = await ui.view.show(j);
  if (!pages) return;
  const p = pages[0].style;
  const mm = (v) => parseFloat(v).toLocaleString(locale(), { maximumFractionDigits: 1 });
  ui.paper.textContent = item === 'label' ? `${sheetFormats().find((s) => s.id === sheetConfig().sheetId)?.name || 'Pegatinas del disco'} · ${mm(p.width)} × ${mm(p.height)} mm`
    : `${item === 'calibration' ? 'A4 vertical' : `${paperName()} ${parseFloat(p.width) > parseFloat(p.height) ? 'apaisado' : 'vertical'}`} · ${mm(p.width)} × ${mm(p.height)} mm${pages.length > 1 ? ` · ${pages.length} páginas` : ''}`;
  const checks = await checksFor(item, pages);
  ui.checks.replaceChildren(checkList(checks));
  // Lo que no tiene arreglo al imprimir no deja seguir; los demás avisos, sí.
  // (Elegir la pegatina o coger otra hoja se hace en el propio asistente.)
  const stop = blocking(checks.filter((c) => !c.choose));
  const go = ui.foot.querySelector('.primary');
  if (go) { go.disabled = !!stop; go.title = stop?.text || ''; }
}

// ------------------------------------------------------------- montaje

const ASSEMBLY = {
  booklet: () => {
    const { state } = store;
    if (layout() === 'pair') {
      return [['print.case-assembly'], ['Recorta las dos piezas por las marcas de corte.', `Introduce ${state.booklet.enabled ? 'la portada' : 'el interior'} bajo las pestañas de la tapa.`, 'Dobla los dos lomos de la contraportada **hacia el dorso**, con la cara impresa por fuera.', 'Retira el soporte del disco, coloca la contraportada con la cara impresa hacia el exterior de la caja y vuelve a encajar el soporte.']];
    }
    const multi = isMultipage(state);
    return [state.booklet.enabled ? ['print.fold-booklet'] : ['print.case-assembly'], multi
      ? ['Imprime a doble cara, con giro por el **lado corto**.', 'Recorta cada hoja por las marcas de corte.', 'Coloca las hojas una dentro de otra, dóblalas por el centro y grapa el pliegue.', 'Introduce el libreto bajo las pestañas de la tapa.']
      : state.booklet.enabled
        ? ['Recorta por las marcas de corte.', 'Dobla por la marca central, con la portada en la cara exterior.', 'Introduce el libreto doblado bajo las pestañas de la tapa.']
        : ['Recorta por las marcas de corte.', 'Introduce la hoja bajo las pestañas de la tapa.']];
  },
  tray: () => [['print.case-assembly'], ['Recorta por las marcas de corte.', 'Dobla los dos lomos **hacia el dorso** por las marcas discontinuas, con la cara impresa por fuera.', 'Retira con cuidado el soporte negro o transparente del disco.', 'Coloca la contraportada con la cara impresa hacia el exterior de la caja y vuelve a encajar el soporte.']],
  label: () => [[], ['Imprime en la hoja adhesiva y deja secar la tinta unos minutos.', 'Despega la pegatina y céntrala con el agujero del disco.', 'Alísala desde el centro hacia el borde.']],
  calibration: () => null,
};

/** Cómo queda la caja, con las carátulas del proyecto. */
function casePics() {
  const front = item === 'booklet';
  const one = (kind, width, rear, text) => h('figure', {}, h('div', { class: `case${rear ? ' rear' : ''}` }, pieceThumb(kind, width)), h('figcaption', { text }));
  return h('div', { class: 'cases', role: 'img', 'aria-label': 'La caja con las carátulas colocadas' },
    front ? one(store.state.booklet.enabled ? 'cover' : 'inside', 92, false, 'Parte delantera') : null,
    item === 'tray' || printParts().some((x) => x === 'pair' || x === 'tray') ? one('tray', front ? 114 : 190, true, 'Parte trasera') : null);
}

function assembly() {
  const a = ASSEMBLY[item]();
  if (!a) return h('p', { class: 'help', text: 'Imprime la hoja al 100 %, mide las dos reglas y escribe las medidas en «Escala de la impresora».' });
  const [[use], steps] = a;
  return h('div', { class: 'assembly' }, item === 'label' ? null : casePics(), findArt(use)?.ready ? artSlot(use) : null,
    h('ol', { class: 'feed-steps' }, ...steps.map((t) => h('li', {}, h('span', {}, ...richText(t))))));
}

/** El folio en pequeño, con las carátulas de verdad en su sitio. */
function layoutPic(id) {
  const k = 0.2; // puntos por milímetro
  const [w, hh] = id === 'pair' ? [210, 297] : [297, 210];
  const at = (kind, x, y, mm) => { const t = pieceThumb(kind, mm * k); t.style.left = `${x * k}px`; t.style.top = `${y * k}px`; return t; };
  const inside = id === 'pair' ? [at(store.state.booklet.enabled ? 'cover' : 'inside', 45, 14, 120), at('tray', 29.5, 148, 151)]
    : id === 'fold' ? [at('inside', 28.5, 45, 120), at('cover', 148.5, 45, 120)] : [at('inside', 88.5, 45, 120)];
  return h('span', { class: 'layout-pic', 'aria-hidden': 'true' }, h('span', { style: { width: `${w * k}px`, height: `${hh * k}px` } }, ...inside));
}

/** «En qué folio va cada carátula». */
function layoutPicker() {
  const { state } = store;
  const all = layouts();
  const now = layout();
  const pick = (id) => { setPref('print', { ...getPref('print'), layout: id }); paintAll(); };
  const out = [];
  if (all.length > 1) {
    out.push(h('div', { class: 'layouts', role: 'radiogroup', 'aria-label': 'Distribución de las carátulas en las hojas' }, ...all.map((l) => {
      const b = h('button', { type: 'button', role: 'radio', class: `layout-btn${l.id === now ? ' on' : ''}`, 'aria-checked': String(l.id === now), 'data-layout': l.id },
        layoutPic(l.id), h('span', {}, h('b', { text: l.title }), h('small', { text: l.text })));
      b.addEventListener('click', () => pick(l.id));
      return b;
    })));
  }
  if (now !== 'pair' && hasTray()) {
    out.push(toggle(withTray, (v) => { withTray = v; paintAll(); }, 'Añadir la contraportada en otra hoja'));
    if (now === 'fold') out.push(h('p', { class: 'help', text: 'La contraportada necesita otra hoja: la portada y el interior, sin doblar, ocupan casi toda la primera.' }));
  }
  if (!state.booklet.enabled) {
    out.push(button('Añadir la portada', () => { commit((s) => { s.booklet.enabled = true; }, { rebuild: true }); paintAll(); }, { icon: 'plus', class: 'wide-btn', title: canPair(state) ? 'La portada se imprime en la misma hoja que la contraportada' : 'La portada y el interior se imprimen en una misma hoja que se dobla' }));
  }
  return out;
}

function paintItems() {
  const all = items();
  if (!all.some((i) => i.id === item)) item = 'booklet';
  ui.items.replaceChildren(...all.map((i) => {
    const b = h('button', { type: 'button', class: `print-item${i.id === item ? ' on' : ''}`, 'data-print': i.id, 'aria-pressed': String(i.id === item) },
      icon(i.icon, { size: 22 }), h('span', {}, h('b', { text: i.title }), h('small', { text: i.size })));
    b.addEventListener('click', () => { item = i.id; paintAll(); });
    return b;
  }));
  ui.extra.replaceChildren(...(item === 'booklet' ? layoutPicker() : []));
  ui.assembly.replaceChildren(assembly());
}

// ------------------------------------------------------------- opciones

const num = (value, opts, fn) => numberInput(value, opts, fn);
/** Cambios de medidas: se guardan al momento, sin rehacer los campos mientras se escribe. */
let quiet = 0;
const measured = (fn) => (v) => { quiet += 1; fn(v); quiet -= 1; clearTimeout(measured.t); measured.t = setTimeout(show, 250); };

function paperOptions() {
  const o = options();
  return [section('Papel',
    row('Tamaño', select(o.paper, Object.entries(PAPERS).map(([value, p]) => ({ value, label: `${p.name} (${p.w} × ${p.h} mm)` })), (v) => setOption({ paper: v }))),
    item === 'booklet' && layout() === 'single' && canDouble(store.state)
      ? row('Copias por hoja', select(String(o.copies), [{ value: '1', label: 'Una, centrada' }, { value: '2', label: 'Dos, para aprovechar el papel' }], (v) => setOption({ copies: Number(v) }))) : null,
    h('div', { class: 'field' }, toggle(o.marks, (v) => setOption({ marks: v }), 'Marcas de corte y de doblez')),
    o.marks
      ? row('Sangrado', select(String(o.bleed), BLEEDS.map((b) => ({ value: String(b), label: b ? `${b} mm` : 'Sin sangrado' })), (v) => setOption({ bleed: Number(v) })),
        { help: 'Prolonga el diseño más allá del corte para que una pequeña desviación al cortar no deje un borde blanco.' })
      : h('p', { class: 'help', text: 'El sangrado necesita las marcas de corte: sin ellas no se sabría por dónde cortar.' }))];
}

/** Cuál es la impresora y sus botones. */
function printerRow() {
  const p = printer();
  return h('div', { class: 'printer-row' },
    select(p.id, printerList().map((x) => ({ value: x.id, label: x.name })), usePrinter),
    button('Cambiar el nombre', async () => { const v = await prompt('Nombre de la impresora', '', p.name); if (v?.trim()) setPrinter({ name: v.trim() }); }, { class: 'icon ghost icon-only', icon: 'pencil', title: 'Cambiar el nombre' }),
    button('Añadir otra impresora', async () => { const v = await prompt('Nombre de la impresora nueva', '', ''); if (v?.trim()) addPrinter(v.trim()); }, { class: 'icon ghost icon-only', icon: 'plus', title: 'Añadir otra impresora' }),
    printerList().length > 1 ? button('Quitar esta impresora', () => { if (confirm(`¿Quieres quitar «${p.name}» y su calibración?`)) removePrinter(p.id); }, { class: 'icon ghost icon-only', icon: 'trash', title: 'Quitar esta impresora' }) : null);
}

/** Lo que han medido las reglas de la hoja de calibración. */
let rulers = { x: 150, y: 200 };
function scaleSection() {
  const p = printer();
  const set = () => {
    const x = scaleFrom(rulers.x, 150);
    const y = scaleFrom(rulers.y, 200);
    const err = x.error || y.error;
    if (err) {
      toast(err === 'fit' ? 'La diferencia es demasiado grande: es probable que la impresora esté ajustando la hoja al papel. Desactiva «ajustar» en el diálogo de impresión, selecciona el 100 % y vuelve a imprimirla.' : 'Escribe las medidas de las dos reglas, en milímetros.', 'warn', 9000);
      return;
    }
    setPrinter({ scaleX: x.scale, scaleY: y.scale });
    toast(hasScale(printer()) ? 'Corrección guardada. Se aplicará a todas las impresiones.' : 'La impresora no altera la escala: no hace falta ninguna corrección.', 'ok', 6000);
  };
  return section('Escala de la impresora', printerRow(),
    h('p', { class: 'help', text: 'Medidas de las reglas impresas' }),
    row('Regla horizontal de 150 mm', num(rulers.x, { min: 100, max: 200, step: 0.1, unit: 'mm' }, (v) => { rulers.x = v; }), { half: true }),
    row('Regla vertical de 200 mm', num(rulers.y, { min: 140, max: 260, step: 0.1, unit: 'mm' }, (v) => { rulers.y = v; }), { half: true }),
    h('div', { class: 'toolbar' }, button('Guardar', set, { icon: 'check' }),
      hasScale(p) ? button('Quitar la corrección', () => { rulers = { x: 150, y: 200 }; setPrinter({ scaleX: 100, scaleY: 100 }); }, { class: 'ghost' }) : null),
    h('p', { class: `printer-state ${hasScale(p) ? 'ok' : ''}` }, icon(hasScale(p) ? 'check' : 'info', { size: 16 }), h('span', { text: hasScale(p) ? `Escala corregida al ${scaleText(p)}. La hoja de calibración se imprime siempre sin corrección.` : 'Sin corrección.' })));
}

function printerSection() {
  const p = printer();
  const ok = isCalibrated(p);
  return section('Impresora',
    printerRow(),
    h('p', { class: `printer-state ${ok ? 'ok' : 'warn'}` }, icon(ok ? 'check' : 'alert', { size: 16 }), h('span', { text: ok ? 'Orientación de la hoja calibrada.' : 'Orientación de la hoja sin calibrar. La prueba se hace una sola vez por impresora y no gasta pegatinas.' })),
    ok || p.offsetX || p.offsetY || hasScale(p) ? button('Borrar la calibración', () => { if (confirm(`¿Quieres borrar la calibración de «${p.name}»? Se perderán la orientación de la hoja, el desplazamiento y la escala.`)) { resetPrinter(); toast('Calibración borrada. Repite la prueba de orientación.'); } }, { icon: 'rotate', class: 'ghost wide-btn' }) : null,
    button(ok ? 'Repetir la prueba de orientación' : 'Hacer la prueba de orientación…', () => openAssistant('feed'), { icon: 'x', class: 'wide-btn' }));
}

function labelOptions() {
  const sheet = sheetConfig();
  const p = printer();
  const free = freeSlots().length;
  const started = startedSheets();
  return [
    section('Pegatinas del disco',
      h('p', { class: 'sheet-left' }, h('b', { text: free === sheet.slots.length ? 'Sin usar' : `${free === 1 ? 'Queda 1' : `Quedan ${free}`} de ${sheet.slots.length}` }),
        free < sheet.slots.length && sheetCode() ? h('code', { text: sheetCode(), title: 'Código de esta hoja' }) : null),
      h('p', { class: 'help', text: 'Selecciona en la hoja las pegatinas que quieres imprimir.' }),
      designPicker(),
      h('div', { class: 'toolbar' },
        button('Hoja nueva', newSheet, { title: 'Inicia otra hoja, con todas las pegatinas libres' }),
        button('Marcar como usadas', () => {
          if (!sheet.selected.length) { toast('Selecciona primero las pegatinas que ya has impreso.', 'warn'); return; }
          markPrinted();
          toast('Pegatinas marcadas como usadas: no se volverá a imprimir sobre ellas.', 'ok');
        }, { title: 'Registra las pegatinas ya impresas para no volver a imprimir sobre ellas' }))),
    printerSection(),
    isCalibrated(p) ? propSection('Colocación de la hoja', [
      feedPicture(sheet, p),
      h('ol', { class: 'feed-steps small' }, ...feedSteps(sheet, p).map((t) => h('li', {}, h('span', {}, ...richText(t))))),
    ], { icon: 'print', open: true, id: 'print-feed' }) : null,
    propSection('Desplazamiento', [
      h('p', { class: 'help', text: 'Corrige una desviación constante de la impresión. Valores positivos: hacia la derecha y hacia el borde inferior.' }),
      row('Horizontal', num(p.offsetX, { min: -10, max: 10, step: 0.25, unit: 'mm' }, measured((v) => setPrinter({ offsetX: v }))), { half: true }),
      row('Vertical', num(p.offsetY, { min: -10, max: 10, step: 0.25, unit: 'mm' }, measured((v) => setPrinter({ offsetY: v }))), { half: true }),
      row('Sangrado', num(sheet.bleed, { min: 0, max: 3, step: 0.25, unit: 'mm' }, measured((v) => setSheet({ bleed: v }))), { help: 'Prolonga el diseño más allá del contorno de la pegatina para evitar bordes blancos.' }),
      h('div', { class: 'field' }, toggle(sheet.marks !== false, (v) => setSheet({ marks: v }), 'Imprimir las marcas de orientación, los números y el código')),
    ], { icon: 'sliders', id: 'print-fine' }),
    propSection('Medidas de la hoja', [
      row('Formato', select(sheet.sheetId, sheetFormats().map((s) => ({ value: s.id, label: s.name })), chooseSheet)),
      h('p', { class: 'help', text: 'Si tu hoja tiene otras medidas, tómalas con una regla desde la esquina superior izquierda y guárdalas con un nombre.' }),
      row('Papel', select(sheet.page.w > 212 ? 'letter' : 'a4', Object.entries(PAPERS).map(([value, x]) => ({ value, label: x.name })), (v) => setSheet({ page: { w: PAPERS[v].w, h: PAPERS[v].h } })), { half: true }),
      row('Pegatinas', num(sheet.slots.length, { min: 1, max: 8, step: 1 }, setSlotCount), { half: true }),
      row('Pegatina', num(sheet.diameter, { min: 80, max: 125, step: 0.5, unit: 'mm' }, measured((v) => setSheet({ diameter: v }))), { half: true }),
      row('Agujero', num(sheet.hole, { min: 0, max: 46, step: 0.5, unit: 'mm' }, measured((v) => setSheet({ hole: v }))), { half: true }),
      ...sheet.slots.flatMap((s, i) => ['x', 'y'].map((k) => row(`Centro ${i + 1}, ${k === 'x' ? 'izquierda' : 'arriba'}`,
        num(s[k], { min: 0, max: k === 'x' ? sheet.page.w : sheet.page.h, step: 0.5, unit: 'mm' }, measured((v) => setSheet({ slots: sheetConfig().slots.map((o, j) => (j === i ? { ...o, [k]: v } : o)) }))), { half: true }))),
      h('div', { class: 'toolbar' },
        button('Guardar como formato…', async () => { const v = await prompt('Nombre del formato', 'Marca o modelo de la hoja adhesiva', ''); if (v?.trim()) { saveFormat(v); toast('Formato guardado en este equipo.', 'ok'); } }, { icon: 'save' }),
        sheetFormats().find((f) => f.id === sheet.sheetId)?.own ? button('Borrar este formato', () => { if (confirm('¿Quieres borrar este formato?')) removeFormat(sheet.sheetId); }, { icon: 'trash', class: 'ghost' }) : null),
    ], { icon: 'ruler', id: 'print-measures' }),
    started.length ? propSection('Hojas empezadas', [
      h('p', { class: 'help', text: 'Hojas registradas en este equipo. Selecciona una para continuar con ella.' }),
      h('ul', { class: 'started-list' }, ...started.map((s) => h('li', {},
        button(`${s.code || s.id} · ${s.left === 1 ? 'queda 1' : `quedan ${s.left}`} de ${s.total}`, () => openStarted(s.id), { icon: 'disc' }),
        button('Borrar esta hoja del registro', () => { if (confirm('¿Quieres borrar esta hoja del registro? El código impreso en ella seguirá siendo válido.')) forgetSheet(s.id); }, { class: 'icon ghost icon-only', icon: 'trash', title: 'Borrar esta hoja del registro' })))),
    ], { icon: 'disc', id: 'print-started' }) : null,
    propSection('Otros formatos y pruebas', [
      h('div', { class: 'toolbar col' },
        button('Imprimir sin el asistente', () => exportLabelsPdf(false), { icon: 'print' }),
        window.api.separatePdf?.() ? button('Guardar las pegatinas en PDF', () => exportLabelsPdf(false, { asPdf: true }), { icon: 'download' }) : null,
        button('Imprimir solo los contornos', () => exportLabelsPdf(true), { icon: 'ruler' }),
        button(`Pegatina en PNG (${getPref('dpi')} ppp)`, exportLabelPng, { icon: 'download' })),
    ], { icon: 'sliders', id: 'print-other' }),
  ].filter(Boolean);
}

function paintOptions() {
  if (quiet || !ui) return;
  const top = ui.options.scrollTop;
  const checks = h('section', { class: 'panel-section' }, h('h3', { text: 'Antes de imprimir' }), ui.checks);
  ui.options.replaceChildren(...(item === 'label' ? labelOptions() : item === 'calibration' ? [scaleSection()] : paperOptions()), checks);
  ui.options.scrollTop = top;
  const web = document.documentElement.classList.contains('web');
  // En Safari (Mac) el diálogo de imprimir no da un PDF exacto: va aparte.
  const apart = !!window.api.separatePdf?.();
  const verb = apart ? 'Imprimir…' : web ? 'Imprimir o guardar PDF…' : 'Guardar PDF para imprimir…';
  const send = (asPdf = false) => (item === 'calibration' ? actions.exportCalibration({ asPdf }) : item === 'tray' ? actions.exportTray({ asPdf }) : actions.exportPdf({ parts: job().parts, asPdf }));
  ui.foot.replaceChildren(...(item === 'label' ? [
    button('Imprimir pegatinas…', () => openAssistant(), { class: 'primary wide-btn', icon: 'print' }),
  ] : [
    apart ? button('Guardar PDF', () => send(true), { class: 'ghost', icon: 'download' }) : null,
    button(verb, () => send(), { class: 'primary wide-btn', icon: 'print' }),
  ].filter(Boolean)));
}

function paintAll() { paintItems(); paintOptions(); show(); }

function build(root) {
  const view = h('div', { class: 'print-view', tabindex: 0, 'aria-label': 'Vista previa de la hoja, a escala' });
  ui = { items: h('div', { class: 'print-items' }), extra: h('div', { class: 'print-extra' }), assembly: h('div', {}), options: h('div', { class: 'print-options' }), foot: h('footer', { class: 'print-foot' }), paper: h('span', { class: 'print-paper' }), checks: h('div', {}), pct: h('span', { class: 'print-pct' }) };
  let fit = true;
  const zoomBtn = button('Tamaño real', () => { fit = !fit; ui.view.setZoom(fit ? 'fit' : 1); zoomBtn.lastChild.textContent = fit ? 'Tamaño real' : 'Ajustar'; }, { icon: 'expand', class: 'ghost' });
  root.replaceChildren(
    h('aside', { class: 'print-side block' }, h('div', { class: 'tool-head' }, h('h2', { text: 'Imprimir' }), button('Ayuda', () => actions.help(), { class: 'icon ghost icon-only', icon: 'help', title: 'Ayuda' })),
      h('div', { class: 'print-side-body' }, ui.items, ui.extra, h('section', { class: 'panel-section desk-only' }, h('h3', { text: 'Montaje' }), ui.assembly))),
    h('section', { class: 'print-stage block', id: 'print-stage' }, h('header', { class: 'print-bar' }, ui.paper, h('span', { class: 'spacer' }), ui.pct, zoomBtn, button('Editar el diseño', () => setWorkspace('design'), { icon: 'brush', class: 'ghost' })), view),
    h('aside', { class: 'print-right block', id: 'tab-print' }, ui.options, ui.foot));
  ui.view = pageView(view, {
    overlay: (page) => (item === 'label' && page.dataset.label === 'Pegatinas del disco' ? sheetMap({ over: true }) : null),
    onChange: (pct) => { ui.pct.textContent = percent(pct); },
  });
}

export function renderPrint(root) {
  if (!ui) build(root);
  paintAll();
}

/** Abre el asistente con la pegatina elegida como trabajo. */
export function openStickerAssistant() {
  item = 'label';
  if (ui) paintAll();
  openAssistant();
}
