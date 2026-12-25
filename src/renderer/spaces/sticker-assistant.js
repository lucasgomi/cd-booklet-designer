// Asistente para imprimir pegatinas. Dos modos, a elegir arriba del todo:
//   guiado          pegatinas → (la primera vez) bandeja y prueba de las X →
//                   cómo se mete la hoja, con foto → ¿ha salido bien?
//   ya sé lo que hago   pegatinas e imprimir, en una sola pantalla
// Lo que explica sale de la prueba real y de la hoja; las combinaciones están
// en docs/rediseno/orientacion-papel.md y la prueba, en shared/print-trial.js.
import { h, row, select, button, numberInput, toggle, toast } from '../ui.js';
import { icon } from '../icons.js';
import { artSlot } from '../art.js';
import { pictogram } from '../pictograms.js';
import { getPref, setPref } from '../prefs.js';
import { isCalibrated, correctOffsets, effectiveSheet, facesDown } from '../../shared/printers.js';
import { firstWay, nextWay, xColor, xPlace, looksSameTurned } from '../../shared/print-trial.js';
import {
  sheetConfig, setSheet, chooseSheet, sheetFormats, newSheet, openSheetCode, openStarted, startedSheets, sheetCode, saveTrial,
  printer, setPrinter, freeSlots, markPrinted, exportLabelsPdf,
} from '../printing.js';
import { feedSteps, richText } from '../feed-diagram.js';
import { paperName } from '../../shared/disc-label.js';
import { feedGuide, hasGuide } from '../feed-photo.js';
import { sheetMap } from '../print-parts.js';
import { setWorkspace } from '../workspace.js';
import { designPicker } from '../collection.js';

const NAMES = { stickers: 'Pegatinas', feed: 'Alimentación', test: 'Orientación', load: 'Imprimir', done: 'Resultado', fine: 'Desplazamiento' };
const p = (t) => h('p', {}, ...richText(t));
const lead = (t) => h('p', { class: 'sa-lead' }, ...richText(t));
const steps = (...list) => h('ol', { class: 'feed-steps' }, ...list.filter(Boolean).map((t) => h('li', {}, h('span', {}, ...richText(t)))));
/** Lo que hay que mirar, sin numerar: los pasos ya van contados en los gestos de al lado. */
const facts = (...list) => h('ul', { class: 'sa-facts' }, ...list.map((t) => h('li', {}, icon('check', { size: 18 }), h('span', {}, ...richText(t)))));
/** Boca abajo, lo pintado encima de la foto no se ve en la hoja de verdad: hay que decirlo. */
const outlineNote = (pr) => (pr.face === 'down' ? h('p', { class: 'help', text: 'Los contornos y los números indican la posición de las pegatinas en la otra cara; no están impresos en el dorso.' }) : null);
/** Dibujo a la izquierda y explicación a la derecha. */
const split = (pic, ...rest) => h('div', { class: 'sa-split' }, h('div', { class: 'sa-pic' }, pic), h('div', { class: 'sa-text' }, ...rest.filter(Boolean)));

/** Tarjetas para elegir una respuesta. */
function choices(options, current, onPick, cls = '') {
  return h('div', { class: `wz-choices sa-choices ${cls}` }, ...options.map((o) => {
    const b = h('button', { type: 'button', class: `wz-choice${o.value === current ? ' on' : ''}`, 'aria-pressed': String(o.value === current), 'data-value': o.value },
      o.pic || (o.icon ? icon(o.icon, { size: 22 }) : null), h('span', {}, h('b', { text: o.title }), o.text ? h('small', { text: o.text }) : null));
    b.addEventListener('click', () => onPick(o.value));
    return b;
  }));
}

/**
 * La hoja vista de frente con la X en su sitio ('ok'), en la esquina contraria
 * ('end') o en el dorso ('back'). `marked`: también lleva la roja, que marca ARRIBA.
 */
function xPic(n, where, marked = false) {
  const cfg = sheetConfig();
  const { w, h: hh } = cfg.page;
  const at = xPlace(n, cfg);
  const [x, y] = where === 'ok' ? [at.x, at.y] : where === 'end' ? [w - at.x, hh - at.y] : [w - at.x, at.y];
  const r = 7; // algo mayor que la de verdad, para que se vea en pequeño
  const draw = (px, py, k) => {
    const cx = Math.max(12, Math.min(w - 12, px));
    const cy = Math.max(12, Math.min(hh - 12, py));
    return `<path d="M${cx - r} ${cy - r}l${2 * r} ${2 * r}m0-${2 * r}l-${2 * r} ${2 * r}" fill="none" stroke="${xColor(k).color}" stroke-width="6" stroke-linecap="round"/>`;
  };
  const red = marked && where !== 'back' ? xPlace(0, cfg) : null;
  // Muy juntas se taparían en un dibujo tan pequeño: la nueva, algo más allá.
  const gap = red && where === 'ok' ? Math.max(0, 24 - Math.hypot(x - red.x, y - red.y)) : 0;
  const discs = where === 'back' ? `<path class="fold" d="M${w - 56} ${hh - 2}h54v-54z"/>`
    : cfg.slots.map((o) => `<circle cx="${o.x}" cy="${o.y}" r="${cfg.diameter / 2}"/><circle class="hole" cx="${o.x}" cy="${o.y}" r="${Math.max(6, cfg.hole / 2)}"/>`).join('');
  const s = h('span', { class: 'sa-x', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 ${w} ${hh}"><rect x="1" y="1" width="${w - 2}" height="${hh - 2}" rx="4"/>${discs}${red ? draw(red.x, red.y, 0) : ''}${draw(x + gap, y, n)}</svg>`;
  return s;
}

let dlg = null;

/** Abre el asistente en un paso: 'stickers', 'feed' (bandeja y prueba), 'load'… */
export function openAssistant(start = 'stickers') {
  dlg?.remove();
  setWorkspace('print');
  const known = () => isCalibrated(printer());
  const saved = () => (getPref('stickerMode') === 'expert' ? 'expert' : 'guided');
  // Quien pide la prueba la quiere guiada, aunque para lo demás vaya por libre.
  let mode = start === 'feed' ? 'guided' : saved();
  let testing = !known() || start === 'feed'; // ¿entran la bandeja y la prueba en el recorrido?
  let step = start;
  let finished = null; // tras imprimir: { code, left }
  let trial = null;
  const resetTrial = () => { trial = { n: 0, way: firstWay(printer().feed), stage: 'print', wrong: null, backs: 0, marked: false }; };
  resetTrial();
  let dx = 0;
  let dy = 0;

  const flow = () => (mode === 'expert' ? ['stickers', 'done'] : ['stickers', ...(testing ? ['feed', 'test'] : []), 'load', 'done']);
  const body = h('div', { class: 'sa-body' });
  const list = h('ol', { class: 'sa-steps' });
  const foot = h('footer', { class: 'dialog-actions' });
  const go = (n) => { step = n; paint(); body.scrollTop = 0; body.focus({ preventScroll: true }); };
  const print = async () => { if (await exportLabelsPdf(false, { open: true })) go('done'); };

  // ---------------------------------------------------- 1. pegatinas

  function modePicker() {
    const opt = (id, title, text) => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(mode === id), class: `sa-mode${mode === id ? ' on' : ''}`, 'data-mode': id },
        h('i', {}, mode === id ? icon('check', { size: 14 }) : null), h('span', {}, h('b', { text: title }), h('small', { text })));
      b.addEventListener('click', () => { mode = id; setPref('stickerMode', id); paint(); });
      return b;
    };
    return h('div', { class: 'sa-modes', role: 'radiogroup', 'aria-label': 'Modo del asistente' },
      opt('guided', 'Guiado', 'Con instrucciones para colocar la hoja'), opt('expert', 'Directo', 'Selección e impresión, sin instrucciones'));
  }

  function sheetBox() {
    const s = sheetConfig();
    const left = freeSlots().length;
    const input = h('input', { type: 'text', class: 'sa-code', maxlength: 7, placeholder: 'K7-M3', 'aria-label': 'Código de la hoja', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
    const bad = h('p', { class: 'help warn-text', role: 'alert', text: 'Código no reconocido. Debe tener cuatro letras o números, como K7-M3.' });
    bad.hidden = true;
    const open = () => {
      const got = openSheetCode(input.value);
      if (!got) { bad.hidden = false; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      const free = got.slots.length - got.used.length;
      toast(free ? `Hoja reconocida: ${free === 1 ? 'queda 1 pegatina' : `quedan ${free} pegatinas`}.` : 'Esa hoja no tiene pegatinas libres.', free ? 'ok' : 'warn', 5000);
      paint();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(); } });
    const others = startedSheets().slice(0, 4);
    return h('div', { class: 'sa-sheet' },
      h('p', { class: 'sa-left' }, h('b', { text: s.used.length ? `Hoja empezada: ${left === 1 ? 'queda 1' : `quedan ${left}`} de ${s.slots.length}` : 'Hoja nueva' }),
        s.used.length && sheetCode() ? h('code', { text: sheetCode(), title: 'Código de esta hoja' }) : null),
      s.used.length ? button('Empezar una hoja nueva', () => { newSheet(); paint(); }, { icon: 'plus' }) : null,
      h('div', { class: 'field' }, h('label', { text: 'Para continuar una hoja empezada, escribe el último código impreso en ella' }),
        h('div', { class: 'sa-code-row' }, input, button('Abrir', open)), bad),
      others.length ? h('div', { class: 'toolbar', role: 'group', 'aria-label': 'Hojas empezadas en este equipo' }, ...others.map((o) => button(`${o.code || o.id} · ${o.left === 1 ? 'queda 1' : `quedan ${o.left}`}`, () => { openStarted(o.id); paint(); }))) : null,
      row('Formato', select(s.sheetId, sheetFormats().map((x) => ({ value: x.id, label: x.name })), (v) => { chooseSheet(v); paint(); })));
  }

  /** Lo único que hace falta decidir si ya se sabe meter la hoja. */
  function expertBox() {
    const pr = printer();
    const turned = effectiveSheet(sheetConfig(), pr).rotated;
    const how = known() ? feedSteps(sheetConfig(), pr).slice(1, 3) : null;
    return h('div', { class: 'sa-expert' },
      how ? h('p', { class: 'context-note' }, h('b', { text: pr.name, 'data-raw': '' }), document.createTextNode(' · '), ...richText(how.join(' '))) : null,
      toggle(turned, (v) => { setSheet({ rotated: v !== (pr.arrow === 'last') }); paint(); }, 'Girar la impresión 180°'),
      h('p', { class: 'help', text: `Configuración de impresión: ${paperName(sheetConfig())}, escala del 100 % y una cara.` }));
  }

  // ---------------------------------------------------- 3. prueba de las X

  async function printX() {
    if (!(await exportLabelsPdf(false, { trial: trial.n, open: true }))) return;
    trial.stage = 'look';
    go('test');
  }
  // Sin estrenar y simétrica: aún no hay nada que diga cuál es el borde de arriba.
  const needsMark = () => !trial.marked && looksSameTurned(sheetConfig()) && !sheetConfig().used.length;
  function answer(where) {
    if (where === 'ok' && needsMark()) {
      trial = { ...trial, n: trial.n + 1, stage: 'print', wrong: null, backs: 0, marked: xColor(trial.n).id };
      go('test');
      return;
    }
    if (where === 'ok') {
      saveTrial(trial.way);
      resetTrial();
      toast('Orientación guardada. No hace falta repetir la prueba con esta impresora.', 'ok', 5000);
      go('load');
      return;
    }
    trial.backs = where === 'back' ? trial.backs + 1 : 0;
    trial.wrong = xColor(trial.n).id;
    trial.way = nextWay(trial.way, where, printer().feed, trial.backs);
    trial.wrongFace = where === 'back' && facesDown(printer().feed) && trial.backs < 2;
    if (trial.backs >= 2) trial.backs = 0;
    trial.n += 1;
    trial.stage = 'print';
    go('test');
  }
  function testView() {
    const x = xColor(trial.n).id;
    if (trial.stage === 'print') {
      // La hoja y la impresora como si esta forma de meterla fuera la buena.
      const cfg = { ...sheetConfig(), rotated: trial.way.lead === 'bottom', selected: [] };
      const pr = { ...printer(), face: trial.way.visible ? 'up' : 'down' };
      const [where, side, anyEdge] = feedSteps(cfg, pr);
      const edge = trial.marked ? (trial.way.lead === 'top' ? `Introduce primero **el borde de la X ${trial.marked}**.` : `Introduce primero **el borde opuesto a la X ${trial.marked}**.`)
        : needsMark() ? 'Introduce primero **cualquiera de los dos bordes cortos**.' : anyEdge;
      const last = `Imprime la X ${x} con esta configuración: ${paperName(sheetConfig())}, escala del **100 %** y una cara.`;
      return [lead(trial.wrong || trial.marked ? 'Vuelve a colocar la misma hoja en esta posición' : 'Coloca la hoja adhesiva en esta posición'),
        trial.wrong ? h('p', { class: 'context-note' }, ...richText(trial.wrongFace
          ? `La X ${trial.wrong} se ha impreso en el dorso. En el cajón frontal, la cara imprimible va **hacia abajo**. Coloca la hoja como se indica, desactiva la **impresión a doble cara** e imprime la X **${x}**.`
          : `La X ${trial.wrong} no ha quedado en la posición correcta. Cambia la colocación de la hoja como se indica e imprime la X **${x}**.`)) : null,
        trial.marked && !trial.wrong ? h('p', { class: 'context-note' }, ...richText(`La cara es correcta. La X ${trial.marked} identifica el **borde superior** de la hoja. Falta comprobar que ese borde entra primero.`)) : null,
        trial.n >= 4 ? h('p', { class: 'context-note' }, ...richText(`La orientación sigue sin determinarse. Comprueba que en cada prueba colocas la hoja **como en la imagen** y que el diálogo de impresión indica **${paperName(sheetConfig())}, vertical y 100 %**.`)) : null,
        trial.backs > 1 && !trial.wrongFace ? h('p', { class: 'context-note' }, ...richText('La marca se ha impreso dos veces en el dorso. Comprueba que la **impresión a doble cara** está desactivada.')) : null,
        split(feedGuide(cfg, pr),
          hasGuide(cfg, pr) ? facts(side, edge, last) : steps(where, side, edge, last), outlineNote(pr),
          h('p', { class: 'help', text: `${trial.wrong || trial.marked ? '' : 'Esta prueba determina la orientación de la hoja y se hace una sola vez por impresora. '}La X se imprime en una esquina sin pegatinas: la prueba no gasta ninguna.` }),
          button('Ya se ha impreso', () => { trial.stage = 'look'; go('test'); }, { class: 'ghost mobile-only' }),
          known() ? button('Conservar la calibración actual', () => go('load'), { class: 'ghost' }) : null)];
    }
    const mark = needsMark();
    const bad = 'Requiere otra prueba';
    return [lead(`Indica dónde se ha impreso la X ${x}`),
      mark ? null : p(trial.marked ? `Observa la hoja por la cara de las pegatinas, con **la X ${trial.marked} en la parte superior**.` : 'Observa la hoja por la cara de las pegatinas, con ellas en la misma posición que **en la imagen**.'),
      choices([
        { value: 'ok', title: mark ? 'En la cara de las pegatinas' : trial.marked ? `Junto a la X ${trial.marked}` : 'En esta esquina', text: 'Posición correcta', pic: xPic(trial.n, 'ok', !!trial.marked) },
        mark ? null : { value: 'end', title: 'En la esquina opuesta', text: bad, pic: xPic(trial.n, 'end', !!trial.marked) },
        { value: 'back', title: 'En el dorso', text: bad, pic: xPic(trial.n, 'back') },
      ].filter(Boolean), null, answer, 'sa-three'),
      button('No se ha impreso: repetir', () => { trial.stage = 'print'; go('test'); }, { class: 'ghost', icon: 'rotate' })];
  }

  // ------------------------------------------------------------- pasos

  const views = {
    stickers: () => [
      modePicker(),
      split(sheetMap({ onChange: paint }),
        h('b', { class: 'sa-ask', text: 'Selecciona las pegatinas que quieres imprimir' }), designPicker(paint), sheetBox(),
        freeSlots().length > 1 ? button('Seleccionar todas las libres', () => { setSheet({ selected: freeSlots() }); paint(); }, { class: 'ghost' }) : null,
        mode === 'expert' ? expertBox() : null),
    ],
    feed: () => [
      lead('Selecciona la alimentación de papel'),
      choices([
        { value: 'rear', title: 'Bandeja trasera', text: 'La hoja se coloca en vertical', pic: artSlot('print.rear-feed', { cls: 'sa-art' }) },
        { value: 'front', title: 'Cajón frontal', text: 'La hoja se coloca en horizontal', pic: artSlot('print.front-cassette', { cls: 'sa-art' }) },
        { value: 'manual', title: 'Ranura manual', text: 'Se introduce una hoja cada vez', icon: 'print' },
      ], printer().feed, (v) => { if (v !== printer().feed) setPrinter({ feed: v, face: '', arrow: '', checked: false }); resetTrial(); go('test'); }, 'sa-three'),
      h('p', { class: 'help', text: 'Si la impresora lo permite, elige la bandeja trasera o la ranura manual: la hoja se curva menos.' }),
    ],
    test: testView,
    load: () => {
      const s = sheetConfig();
      const pr = printer();
      const how = [...feedSteps(s, pr), `Configuración: ${paperName(sheetConfig())}, escala del **100 %** e impresión a una cara.`];
      const more = h('details', { class: 'sa-more' }, h('summary', { text: 'Problemas de alimentación del papel' }),
        row('Borde de entrada', select(s.rotated ? 'r' : 'n', [{ value: 'n', label: 'Borde superior (junto a la pegatina 1)' }, { value: 'r', label: 'Borde inferior (opuesto a la pegatina 1)' }], (v) => { setSheet({ rotated: v === 'r' }); paint(); }),
          { help: 'Si la impresora no toma la hoja por un borde, elige el otro. La impresión se gira para que coincida con las pegatinas.' }));
      return [
        lead('Coloca la hoja en esta posición e imprime'),
        known() ? null : h('p', { class: 'context-note' }, ...richText('La orientación de la hoja **no está comprobada** en esta impresora. Haz la prueba de orientación antes de imprimir sobre pegatinas.')),
        // Por dónde se mete y lo de las guías ya lo dicen los gestos.
        split(feedGuide(s, pr), hasGuide(s, pr) ? facts(...how.filter((_, i) => i !== 0 && i !== 4)) : steps(...how), outlineNote(pr), more),
      ];
    },
    done: () => {
      if (finished) {
        return [h('div', { class: 'sa-end' }, icon('check', { size: 34 }), lead(finished.left ? `Te ${finished.left === 1 ? 'queda 1 pegatina' : `quedan ${finished.left} pegatinas`} en esta hoja` : 'Hoja terminada'),
          finished.left && finished.code ? h('p', { class: 'sa-bigcode' }, h('code', { text: finished.code })) : null,
          finished.left ? p(finished.code ? 'Código impreso en la hoja. **Escríbelo** la próxima vez para recuperar qué pegatinas quedan libres, también en otro equipo.' : 'Las pegatinas usadas quedan registradas en este equipo.') : p('No quedan pegatinas libres. La próxima impresión empezará con una hoja nueva.'))];
      }
      return [
        lead('Resultado de la impresión'),
        choices([
          { value: 'yes', title: 'Correcta', text: 'Marca las pegatinas como usadas', icon: 'check' },
          { value: 'moved', title: 'Desplazada', text: 'Permite corregir la posición, en milímetros', icon: 'ruler' },
          { value: 'wrong', title: 'En el dorso o invertida', text: 'Repite la prueba de orientación', icon: 'rotate' },
          { value: 'no', title: 'No se ha impreso', text: 'Las pegatinas siguen libres', icon: 'x' },
        ], null, (v) => {
          if (v === 'yes') { markPrinted(); finished = { code: sheetCode(), left: freeSlots().length }; go('done'); return; }
          if (v === 'no') { dlg.close(); return; }
          // Si la tinta ha caído en la pegatina, ya está gastada aunque haya salido mal.
          if (confirm('¿Quieres marcar esas pegatinas como usadas? No se volverá a imprimir sobre ellas.')) markPrinted();
          if (v === 'moved') { go('fine'); return; }
          mode = 'guided';
          testing = true;
          resetTrial();
          go('feed');
        }),
      ];
    },
    fine: () => {
      const pr = printer();
      return [
        lead('Mide el desplazamiento'),
        split(artSlot('print.against-light', { fallback: pictogram('contraluz') }),
          p('Imprime los contornos en papel normal y superpón la hoja impresa **a la hoja adhesiva**, a contraluz y con los bordes marcados como ARRIBA alineados.'),
          button('Imprimir los contornos…', () => exportLabelsPdf(true, { open: true }), { icon: 'print' }),
          h('div', { class: 'fields' },
            row('Hacia la derecha', numberInput(dx, { min: -10, max: 10, step: 0.5, unit: 'mm' }, (v) => { dx = v; }), { half: true }),
            row('Hacia el borde inferior', numberInput(dy, { min: -10, max: 10, step: 0.5, unit: 'mm' }, (v) => { dy = v; }), { half: true })),
          h('p', { class: 'help', text: `Usa valores negativos para la izquierda y el borde superior. Desplazamiento guardado: ${pr.offsetX} mm y ${pr.offsetY} mm.` }),
          h('div', { class: 'toolbar' },
            button('Aplicar corrección', () => {
              if (!dx && !dy) { toast('Escribe primero el desplazamiento medido.', 'warn'); return; }
              setPrinter(correctOffsets(pr, dx, dy, effectiveSheet(sheetConfig(), pr).rotated));
              dx = 0; dy = 0;
              toast('Corrección aplicada. Imprime de nuevo los contornos para comprobarla.', 'ok');
              paint();
            }, { icon: 'check', class: 'primary' }),
            button('Restablecer a cero', () => { setPrinter({ offsetX: 0, offsetY: 0 }); paint(); }, { class: 'ghost' }))),
      ];
    },
  };

  // ------------------------------------------------------------- marco

  function footer() {
    const all = flow();
    const at = all.indexOf(step);
    const back = step === 'fine' ? 'stickers' : step === 'test' && trial.stage === 'look' ? null : all[at - 1];
    const none = !sheetConfig().selected.length && (step === 'stickers' || step === 'load');
    const out = [];
    if (step === 'test' && trial.stage === 'look') out.push(button('Atrás', () => { trial.stage = 'print'; go('test'); }, { class: 'ghost', icon: 'chevron-left' }));
    else if (back && !finished) out.push(button('Atrás', () => go(back), { class: 'ghost', icon: 'chevron-left' }));
    out.push(h('span', { class: 'spacer sa-why', text: none ? (freeSlots().length ? 'Selecciona al menos una pegatina.' : 'Esta hoja no tiene pegatinas libres.') : '' }));
    const next = (text, fn, cls = 'primary', ic = null) => { const b = button(text, fn, { class: cls, ...(ic ? { icon: ic } : {}) }); b.disabled = none; out.push(b); };
    if (step === 'stickers' && mode === 'guided') next('Siguiente', () => go(all[1]));
    else if (step === 'stickers' || step === 'load') next('Imprimir pegatinas…', print, 'primary', 'print');
    else if (step === 'feed' && printer().feed) next('Siguiente', () => go('test'));
    else if (step === 'test' && trial.stage === 'print') {
      next('Ya se ha impreso', () => { trial.stage = 'look'; go('test'); }, 'ghost desk-only');
      next(`Imprimir la X ${xColor(trial.n).id}…`, printX, 'primary', 'print');
    }
    else if (step === 'fine') next('Volver a imprimir', () => go('stickers'));
    else if (step === 'done') out.push(button('Cerrar', () => dlg.close(), { class: finished ? 'primary' : 'ghost' }));
    return out;
  }

  function paint() {
    const all = flow();
    const at = all.indexOf(step);
    list.replaceChildren(...all.map((id, i) => {
      const past = at < 0 ? true : i < at;
      const b = h('button', { type: 'button', class: `ghost${id === step ? ' on' : ''}${past ? ' done' : ''}`, 'aria-current': id === step ? 'step' : null, 'data-step': id },
        h('i', {}, past ? icon('check', { size: 14 }) : document.createTextNode(String(i + 1))), h('span', { text: NAMES[id] }));
      // Se puede volver a cualquier paso; hacia delante, sólo con los botones.
      b.disabled = id !== step && (!past || !!finished);
      b.addEventListener('click', () => go(id));
      return h('li', {}, b);
    }));
    const now = list.querySelector('.on');
    if (now) list.scrollLeft = now.offsetLeft + now.offsetWidth - list.clientWidth + 12; // en el móvil van en fila
    body.replaceChildren(...views[step]().filter(Boolean));
    foot.replaceChildren(...footer());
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
