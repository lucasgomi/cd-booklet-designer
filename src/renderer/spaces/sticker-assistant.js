// Asistente para imprimir pegatinas: de la hoja que tienes en casa a la
// pegatina bien puesta. Lo que explica sale de la calibración real (perfil de
// la impresora) y de la hoja; las combinaciones están en
// docs/rediseno/orientacion-papel.md.
import { h, row, select, button, numberInput, toast } from '../ui.js';
import { icon } from '../icons.js';
import { artSlot } from '../art.js';
import { pictogram } from '../pictograms.js';
import { LABEL_SHEETS } from '../../shared/disc-label.js';
import { isCalibrated, correctOffsets, effectiveSheet } from '../../shared/printers.js';
import { sheetConfig, setSheet, chooseSheet, printer, setPrinter, freeSlots, markPrinted, labelPayload, exportLabelsPdf } from '../printing.js';
import { feedDiagram, feedSteps, richText, faceIcon } from '../feed-diagram.js';
import { sheetMotion } from '../motion.js';
import { pageView, sheetMap } from '../print-parts.js';
import { setWorkspace } from '../workspace.js';

const STEPS = ['Formato', 'Pegatinas', 'Alimentación', 'Cara que imprime', 'Borde de entrada', 'Ajuste fino', 'Cómo meterla', 'Vista previa', 'Imprimir', 'Comprobar'];
const p = (t) => h('p', {}, ...richText(t));
const lead = (t) => h('p', { class: 'sa-lead' }, ...richText(t));

/** Tarjetas para elegir una respuesta. */
function choices(options, current, onPick) {
  return h('div', { class: 'wz-choices sa-choices' }, ...options.map((o) => {
    const b = h('button', { type: 'button', class: `wz-choice${o.value === current ? ' on' : ''}`, 'aria-pressed': String(o.value === current), 'data-value': o.value },
      o.pic || (o.icon ? icon(o.icon, { size: 22 }) : null), h('span', {}, h('b', { text: o.title }), o.text ? h('small', { text: o.text }) : null));
    b.addEventListener('click', () => onPick(o.value));
    return b;
  }));
}
/** Paso con dibujo a la izquierda y explicación a la derecha. */
const split = (pic, ...rest) => h('div', { class: 'sa-split' }, h('div', { class: 'sa-pic' }, pic), h('div', { class: 'sa-text' }, ...rest));

/** Esquema exacto del folio de prueba: la cruz arriba (entró primero) y la flecha en ese borde o en el otro. */
function edgePic(first) {
  const wrap = h('span', { class: 'sa-mini' });
  wrap.innerHTML = `<svg viewBox="0 0 74 104"><rect x="2" y="2" width="70" height="100" rx="3"/><path d="M12 10l9 9m0-9l-9 9" stroke="#c8321f" stroke-width="3" stroke-linecap="round"/><path d="${first ? 'M46 24V10m-6 6l6-6 6 6' : 'M46 80v14m-6-6l6 6 6-6'}" stroke="#0f7bb3" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
  return wrap;
}

/** Mapa pequeño de un formato de hoja. */
function miniSheet(s) {
  const wrap = h('span', { class: 'sa-mini' });
  wrap.innerHTML = `<svg viewBox="0 0 ${s.page.w} ${s.page.h}"><rect x="2" y="2" width="${s.page.w - 4}" height="${s.page.h - 4}" rx="4"/>${s.slots.map((o) => `<circle cx="${o.x}" cy="${o.y}" r="${s.diameter / 2}"/><circle class="hole" cx="${o.x}" cy="${o.y}" r="${s.hole / 2}"/>`).join('')}</svg>`;
  return wrap;
}

/** Dibujo de la hoja entrando y, si hay que voltearla o girarla, el movimiento. */
function feedPic(s, pr) {
  const host = h('div', { class: 'feed-pic' });
  const move = isCalibrated(pr) ? sheetMotion(s, pr) : null;
  if (!move) { host.append(feedDiagram(s, pr)); return host; }
  const show = (v) => {
    const tabs = [['end', 'Cómo queda'], ['move', 'Cómo se coloca']].map(([id, text]) => {
      const b = h('button', { type: 'button', class: `insp-tab${id === v ? ' on' : ''}`, 'aria-pressed': String(id === v), text });
      b.addEventListener('click', () => show(id));
      return b;
    });
    host.replaceChildren(h('div', { class: 'insp-tabs' }, ...tabs), v === 'move' ? sheetMotion(s, pr) : feedDiagram(s, pr));
  };
  show('end');
  return host;
}

/** Hoja de prueba para averiguar cara y borde: sin giro ni ajuste, aunque ya hubiera calibración. */
async function printRawTest() {
  const payload = labelPayload();
  payload.sheet = { ...sheetConfig(), rotated: false, offsetX: 0, offsetY: 0 };
  try { return await window.api.exportLabels(payload, { test: true }); } catch (err) { toast(`No se pudo imprimir: ${err.message}`, 'bad', 8000); return null; }
}

let dlg = null;

/** Abre el asistente en un paso (1–10). */
export function openAssistant(start = 1) {
  dlg?.remove();
  setWorkspace('print');
  let step = start;
  let good = null;      // paso 10: ¿ha salido bien?
  let dx = 0;
  let dy = 0;
  const body = h('div', { class: 'sa-body' });
  const list = h('ol', { class: 'sa-steps' });
  const foot = h('footer', { class: 'dialog-actions' });
  const go = (n) => { step = n; paint(); body.scrollTop = 0; body.focus({ preventScroll: true }); };
  const known = () => isCalibrated(printer());

  const views = {
    1: () => [
      lead('¿Qué hoja de pegatinas tienes?'),
      choices(LABEL_SHEETS.map((s) => ({ value: s.id, title: s.name.replace(/^.*?· /, ''), text: s.name.split(' · ')[0], pic: miniSheet(s) })), sheetConfig().sheetId, (v) => { if (v !== sheetConfig().sheetId) chooseSheet(v); paint(); }),
      h('p', { class: 'help', text: 'Si tu marca coloca los discos en otro sitio, elige la más parecida y corrige las medidas después, en «Medidas de la hoja».' }),
    ],
    2: () => {
      const s = sheetConfig();
      const free = freeSlots().length;
      return [lead('¿En cuáles se imprime?'), split(sheetMap({ onChange: paint }),
        p('Toca las pegatinas en las que quieres imprimir. **ARRIBA** es el borde más cercano a la pegatina 1.'),
        p(free === s.slots.length ? 'La hoja está entera.' : `Quedan **${free}** libres. En las usadas no se imprime nunca; si te has equivocado, tócalas para dejarlas libres.`),
        h('div', { class: 'toolbar' }, button('Todas las libres', () => { setSheet({ selected: freeSlots() }); paint(); }), button('Es una hoja nueva', () => { setSheet({ used: [], selected: [0] }); paint(); })))];
    },
    3: () => [
      lead('¿Por dónde metes la hoja?'),
      choices([
        { value: 'rear', title: 'Bandeja trasera', text: 'La hoja se apoya de pie, por detrás', pic: artSlot('print.rear-feed', { cls: 'sa-art' }) },
        { value: 'front', title: 'Cajón de delante', text: 'La hoja va tumbada dentro del cajón', pic: artSlot('print.front-cassette', { cls: 'sa-art' }) },
        { value: 'manual', title: 'Ranura manual', text: 'Una rendija para meter hojas de una en una', icon: 'print' },
      ], printer().feed, (v) => { setPrinter({ feed: v }); paint(); }),
      h('p', { class: 'help', text: 'Si puedes elegir, usa la trasera o la manual: la hoja se dobla menos y las pegatinas no se despegan dentro.' }),
    ],
    4: () => [
      lead('¿Qué cara imprime?'),
      split(artSlot('print.mark-sheet', { fallback: pictogram('marcar') }),
        h('ol', { class: 'feed-steps' },
          h('li', {}, h('span', {}, ...richText('Haz una **cruz a lápiz** en un folio, cerca de un borde corto.'))),
          h('li', {}, h('span', {}, ...richText('Mételo **viendo la cruz** y con ese borde **entrando primero**.'))),
          h('li', {}, h('span', {}, ...richText('Imprime la hoja de prueba:')), button('Imprimir hoja de prueba…', printRawTest, { class: 'primary', icon: 'print' }))),
        h('b', { text: '¿Dónde ha salido lo impreso?' }),
        choices([
          { value: 'up', title: 'En la cara de la cruz', pic: faceIcon('up') },
          { value: 'down', title: 'En la otra cara', pic: faceIcon('down') },
        ], printer().face, (v) => { setPrinter({ face: v }); paint(); })),
    ],
    5: () => [
      lead('¿Hacia dónde sale la flecha?'),
      h('div', { class: 'sa-text' },
        p('En el mismo folio, busca la flecha **▲ ARRIBA DE LA HOJA**. ¿Junto a qué borde está?'),
        printer().face === 'down' ? p('La cruz está en la otra cara: mira el folio **a contraluz** para ver los dos a la vez.') : null,
        choices([
          { value: 'first', title: 'En el borde de la cruz', text: 'Es lo más habitual', pic: edgePic(true) },
          { value: 'last', title: 'En el borde contrario', text: 'La app girará lo impreso para compensarlo', pic: edgePic(false) },
        ], printer().arrow, (v) => { setPrinter({ arrow: v }); paint(); })),
    ],
    6: () => {
      const pr = printer();
      return [
        lead('¿Cae en su sitio?'),
        split(artSlot('print.against-light', { fallback: pictogram('contraluz') }),
          p('Imprime otra prueba en un folio y ponla **encima de la hoja de pegatinas**, las dos con ARRIBA hacia arriba, contra una ventana.'),
          button('Imprimir hoja de prueba…', () => exportLabelsPdf(true), { icon: 'print' }),
          h('b', { text: '¿Cuánto se ha movido lo impreso?' }),
          h('div', { class: 'fields' },
            row('A la derecha', numberInput(dx, { min: -10, max: 10, step: 0.5, unit: 'mm' }, (v) => { dx = v; }), { half: true }),
            row('Hacia abajo', numberInput(dy, { min: -10, max: 10, step: 0.5, unit: 'mm' }, (v) => { dy = v; }), { half: true })),
          h('p', { class: 'help', text: `En negativo, a la izquierda o hacia arriba. Ajuste guardado: ${pr.offsetX} mm y ${pr.offsetY} mm.` }),
          h('div', { class: 'toolbar' },
            button('Corregir', () => {
              if (!dx && !dy) { toast('Escribe primero cuánto se ha movido.', 'warn'); return; }
              setPrinter(correctOffsets(pr, dx, dy, effectiveSheet(sheetConfig(), pr).rotated));
              dx = 0; dy = 0;
              toast('Corregido. Imprime otra prueba para comprobarlo.', 'ok');
              paint();
            }, { icon: 'check' }),
            button('Poner a cero', () => { setPrinter({ offsetX: 0, offsetY: 0 }); paint(); }, { class: 'ghost' }))),
      ];
    },
    7: () => {
      const s = sheetConfig();
      const pr = printer();
      return [
        lead('Mete la hoja así'),
        known() ? null : h('p', { class: 'context-note' }, ...richText('Faltan pasos de la calibración: el dibujo **no es seguro** hasta que los hagas (3, 4 y 5).')),
        split(feedPic(s, pr),
          h('ol', { class: 'feed-steps' }, ...feedSteps(s, pr).map((t) => h('li', {}, h('span', {}, ...richText(t))))),
          row('Esta hoja la meto', select(s.rotated ? 'r' : 'n', [{ value: 'n', label: 'Normal: ARRIBA entra primero' }, { value: 'r', label: 'Girada: ARRIBA entra la última' }], (v) => { setSheet({ rotated: v === 'r' }); paint(); }),
            { help: 'Gírala si la impresora no coge bien el borde donde ya faltan pegatinas. Girar es dar media vuelta sobre la mesa, sin volverla del otro lado.' }),
          h('p', { class: 'help', text: `Según la calibración de «${pr.name}».` })),
      ];
    },
    8: () => {
      const host = h('div', { class: 'print-view sa-preview' });
      const view = pageView(host);
      requestAnimationFrame(() => view.show({ ...labelPayload(), mode: 'labels' }));
      const turned = effectiveSheet(sheetConfig(), printer()).rotated;
      return [lead('Esto es lo que se manda a la impresora'), split(host,
        p(`Se imprime en: **${sheetConfig().selected.map((i) => i + 1).join(', ') || 'ninguna'}**.`),
        turned ? p('La página sale **girada 180°** a propósito: así el dibujo cae derecho sobre tus pegatinas.') : p('La página sale derecha, como ves la hoja.'),
        p('El diseño sobresale un poco de cada pegatina para que no queden filos blancos.'))];
    },
    9: () => [
      lead('Imprime'),
      split(artSlot('print.side-guides', { fallback: pictogram('guias') }),
        h('ol', { class: 'feed-steps' },
          h('li', {}, h('span', {}, ...richText('Arrima las **guías** a los lados de la hoja, sin apretar.'))),
          h('li', {}, h('span', {}, ...richText('En el diálogo de impresión: escala **100 %** o «tamaño real», sin «ajustar a la página».'))),
          h('li', {}, h('span', {}, ...richText('Tipo de papel: **etiquetas** o papel grueso, si lo tiene.')))),
        button('Imprimir pegatinas…', async () => { if (await exportLabelsPdf(false)) go(10); }, { class: 'primary', icon: 'print' })),
    ],
    10: () => [
      lead('¿Ha salido bien?'),
      choices([
        { value: 'yes', title: 'Sí, todo en su sitio', text: 'Se marcan como usadas', icon: 'check' },
        { value: 'moved', title: 'Se ha movido', text: 'Volver al ajuste fino', icon: 'ruler' },
        { value: 'wrong', title: 'Ha salido en la otra cara o al revés', text: 'Repetir la calibración', icon: 'rotate' },
        { value: 'no', title: 'No la he impreso', text: 'La hoja se queda como estaba', icon: 'x' },
      ], good, (v) => {
        good = v;
        if (v === 'yes') { markPrinted(); setPrinter({ checked: true }); dlg.close(); toast('Hecho. Esas pegatinas quedan marcadas como usadas.', 'ok', 5000); return; }
        // La pegatina ya está gastada aunque haya salido mal.
        if (v === 'moved' || v === 'wrong') { if (confirm('¿Marcar esas pegatinas como usadas, para no volver a imprimir encima?')) markPrinted(); }
        if (v === 'moved') go(6); else if (v === 'wrong') go(3); else dlg.close();
      }),
    ],
  };

  // Lo que falta para poder seguir desde cada paso.
  const missing = (n) => ({
    2: !sheetConfig().selected.length && 'Elige al menos una pegatina.',
    3: !printer().feed && 'Elige por dónde metes la hoja.',
    4: !printer().face && 'Di en qué cara ha salido.',
    5: !printer().arrow && 'Di junto a qué borde está la flecha.',
  }[n] || '');
  const done = (n) => (n < 3 ? step > n && !missing(n) : n <= 5 ? !missing(n) : n === 6 ? known() && step > 6 : step > n);

  function paint() {
    list.replaceChildren(...STEPS.map((name, i) => {
      const n = i + 1;
      const b = h('button', { type: 'button', class: `ghost${n === step ? ' on' : ''}${done(n) ? ' done' : ''}`, 'aria-current': n === step ? 'step' : null }, h('i', {}, done(n) && n !== step ? icon('check', { size: 14 }) : document.createTextNode(String(n))), h('span', { text: name }));
      b.addEventListener('click', () => go(n));
      return h('li', {}, b);
    }));
    list.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    body.replaceChildren(...views[step]().filter(Boolean));
    // Con la impresora ya calibrada, de «Pegatinas» se pasa a «Cómo meterla».
    const next = step === 2 && known() ? 7 : step + 1;
    const prev = step === 7 && known() ? 2 : step - 1;
    const why = missing(step);
    foot.replaceChildren(...[
      step > 1 ? button('Atrás', () => go(prev), { class: 'ghost', icon: 'chevron-left' }) : null,
      h('span', { class: 'spacer sa-why', text: why || (step === 2 && known() ? `«${printer().name}» ya está calibrada: se saltan los pasos 3 a 6.` : '') }),
      step < 10 ? button(step === 9 ? 'Ya la he impreso' : 'Siguiente', () => (why ? toast(why, 'warn') : go(next)), { class: step === 9 ? '' : 'primary' }) : button('Cerrar', () => dlg.close()),
    ].filter(Boolean));
  }

  body.tabIndex = -1;
  dlg = h('dialog', { class: 'sticker-assistant', 'aria-labelledby': 'sa-title' },
    h('header', {}, h('h2', { id: 'sa-title', text: 'Imprimir pegatinas' }), button('✕', () => dlg.close(), { class: 'icon ghost', title: 'Cerrar' })),
    list, body, foot);
  dlg.addEventListener('close', () => { dlg.remove(); dlg = null; });
  document.body.appendChild(dlg);
  paint();
  dlg.showModal();
  body.focus({ preventScroll: true });
}
