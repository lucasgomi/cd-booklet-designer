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
import { feedGuide, hasGuide } from '../feed-photo.js';
import { sheetMap } from '../print-parts.js';
import { setWorkspace } from '../workspace.js';
import { designPicker } from '../collection.js';

const NAMES = { stickers: 'Pegatinas', feed: 'Bandeja', test: 'Prueba', load: 'Imprimir', done: '¿Ha salido bien?', fine: 'Ajuste fino' };
const p = (t) => h('p', {}, ...richText(t));
const lead = (t) => h('p', { class: 'sa-lead' }, ...richText(t));
const steps = (...list) => h('ol', { class: 'feed-steps' }, ...list.filter(Boolean).map((t) => h('li', {}, h('span', {}, ...richText(t)))));
/** Lo que hay que mirar, sin numerar: los pasos ya van contados en los gestos de al lado. */
const facts = (...list) => h('ul', { class: 'sa-facts' }, ...list.map((t) => h('li', {}, icon('check', { size: 18 }), h('span', {}, ...richText(t)))));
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
    return h('div', { class: 'sa-modes', role: 'radiogroup', 'aria-label': 'Cómo quieres hacerlo' },
      opt('guided', 'Guíame', 'Te digo cómo meter la hoja'), opt('expert', 'Ya sé lo que hago', 'Elegir e imprimir, sin más'));
  }

  function sheetBox() {
    const s = sheetConfig();
    const left = freeSlots().length;
    const input = h('input', { type: 'text', class: 'sa-code', maxlength: 7, placeholder: 'K7-M3', 'aria-label': 'Código de la hoja', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
    const bad = h('p', { class: 'help warn-text', role: 'alert', text: 'Ese código no es de ninguna hoja. Repásalo: son cuatro letras o números.' });
    bad.hidden = true;
    const open = () => {
      const got = openSheetCode(input.value);
      if (!got) { bad.hidden = false; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      const free = got.slots.length - got.used.length;
      toast(free ? `Hoja reconocida: ${free === 1 ? 'queda 1 pegatina' : `quedan ${free} pegatinas`}.` : 'A esa hoja ya no le quedan pegatinas.', free ? 'ok' : 'warn', 5000);
      paint();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(); } });
    const others = startedSheets().slice(0, 4);
    return h('div', { class: 'sa-sheet' },
      h('p', { class: 'sa-left' }, h('b', { text: s.used.length ? `Hoja empezada: ${left === 1 ? 'queda 1' : `quedan ${left}`} de ${s.slots.length}` : 'Hoja sin estrenar' }),
        s.used.length && sheetCode() ? h('code', { text: sheetCode(), title: 'Código de esta hoja' }) : null),
      s.used.length ? button('Es una hoja nueva', () => { newSheet(); paint(); }, { icon: 'plus' }) : null,
      h('div', { class: 'field' }, h('label', { text: '¿Tienes una hoja empezada? Escribe el último código que lleva impreso' }),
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
      how ? h('p', { class: 'context-note' }, ...richText(`En «${pr.name}»: ${how.map((t) => t.replace(/\.$/, '')).join('. ')}.`)) : null,
      toggle(turned, (v) => { setSheet({ rotated: v !== (pr.arrow === 'last') }); paint(); }, 'Girar lo impreso 180°'),
      h('p', { class: 'help', text: 'Imprime en A4, al 100 % y sin doble cara.' }));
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
      toast('Guardado. Ya no hace falta repetir la prueba en esta impresora.', 'ok', 5000);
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
      const edge = trial.marked ? (trial.way.lead === 'top' ? `Entra primero **el borde de la X ${trial.marked}**.` : `Entra primero **el otro borde**, el que está lejos de la X ${trial.marked}.`)
        : needsMark() ? 'Entra primero **cualquiera de los bordes cortos**.' : anyEdge;
      const last = `Imprime la X ${x}: A4, **100 %** y sin doble cara.`;
      return [lead(trial.wrong || trial.marked ? 'Mete la misma hoja, ahora así' : 'Mete tu hoja de pegatinas así'),
        trial.wrong ? h('p', { class: 'context-note' }, ...richText(trial.wrongFace
          ? `La ${trial.wrong} ha salido por detrás. En el cajón las pegatinas van **hacia abajo**: pon la hoja así, quita la **doble cara** si está puesta y va la **${x}**.`
          : `La ${trial.wrong} no vale, no pasa nada. Cambia la hoja de postura y va la **${x}**.`)) : null,
        trial.marked && !trial.wrong ? h('p', { class: 'context-note' }, ...richText(`Ésa es la cara buena. La X ${trial.marked} marca ya cuál es el **borde de arriba**: falta comprobar que entra primero.`)) : null,
        trial.n >= 4 ? h('p', { class: 'context-note' }, ...richText('Llevas varias pruebas. Mira que cada vez cambias la hoja **como en el dibujo** y que en la ventana de imprimir pone **A4, vertical y 100 %**.')) : null,
        trial.backs > 1 && !trial.wrongFace ? h('p', { class: 'context-note' }, ...richText('Dos veces seguidas en el dorso: mira que no esté puesta la **impresión a doble cara**.')) : null,
        split(feedGuide(cfg, pr),
          hasGuide(cfg, pr) ? facts(side, edge, last) : steps(where, side, edge, last),
          h('p', { class: 'help', text: `${trial.wrong || trial.marked ? '' : 'Sólo la primera vez, para saber cómo va la hoja en tu impresora. '}La X sale pequeña, en una esquina donde no hay CDs: no se gasta ninguna pegatina.` }),
          button('Ya está impresa', () => { trial.stage = 'look'; go('test'); }, { class: 'ghost mobile-only' }),
          known() ? button('Dejarlo como estaba', () => go('load'), { class: 'ghost' }) : null)];
    }
    const mark = needsMark();
    const bad = 'No vale: probar de otra forma';
    return [lead(`¿Dónde ha salido la X ${x}?`),
      mark ? null : p(trial.marked ? `Mira la hoja con las pegatinas de frente y **la X ${trial.marked} arriba**.` : 'Mira la hoja con las pegatinas de frente y colocadas **como en el dibujo**.'),
      choices([
        { value: 'ok', title: mark ? 'En la cara de las pegatinas' : trial.marked ? `Junto a la ${trial.marked}` : 'Aquí, en su esquina', text: 'Así tiene que salir', pic: xPic(trial.n, 'ok', !!trial.marked) },
        mark ? null : { value: 'end', title: 'En la esquina contraria', text: bad, pic: xPic(trial.n, 'end', !!trial.marked) },
        { value: 'back', title: 'Por detrás', text: bad, pic: xPic(trial.n, 'back') },
      ].filter(Boolean), null, answer, 'sa-three'),
      button('No ha salido: repetir', () => { trial.stage = 'print'; go('test'); }, { class: 'ghost', icon: 'rotate' })];
  }

  // ------------------------------------------------------------- pasos

  const views = {
    stickers: () => [
      modePicker(),
      split(sheetMap({ onChange: paint }),
        h('b', { class: 'sa-ask', text: 'Toca en cuáles se imprime' }), designPicker(paint), sheetBox(),
        freeSlots().length > 1 ? button('Elegir todas las libres', () => { setSheet({ selected: freeSlots() }); paint(); }, { class: 'ghost' }) : null,
        mode === 'expert' ? expertBox() : null),
    ],
    feed: () => [
      lead('¿Por dónde metes la hoja?'),
      choices([
        { value: 'rear', title: 'Por detrás', text: 'De pie, en la bandeja de atrás', pic: artSlot('print.rear-feed', { cls: 'sa-art' }) },
        { value: 'front', title: 'Por delante', text: 'Tumbada, en el cajón', pic: artSlot('print.front-cassette', { cls: 'sa-art' }) },
        { value: 'manual', title: 'Por una ranura', text: 'De una en una', icon: 'print' },
      ], printer().feed, (v) => { if (v !== printer().feed) setPrinter({ feed: v, face: '', arrow: '', checked: false }); resetTrial(); go('test'); }, 'sa-three'),
      h('p', { class: 'help', text: 'Si puedes elegir, mejor por detrás o por la ranura: la hoja se dobla menos.' }),
    ],
    test: testView,
    load: () => {
      const s = sheetConfig();
      const pr = printer();
      const how = [...feedSteps(s, pr), 'Al imprimir: A4, **100 %** y sin doble cara.'];
      const more = h('details', { class: 'sa-more' }, h('summary', { text: 'La impresora no coge bien este borde' }),
        row('Esta hoja la meto', select(s.rotated ? 'r' : 'n', [{ value: 'n', label: 'Con el borde de arriba primero' }, { value: 'r', label: 'Con el borde de abajo primero' }], (v) => { setSheet({ rotated: v === 'r' }); paint(); }),
          { help: 'La app gira lo impreso para que caiga igual de bien.' }));
      return [
        lead('Mete la hoja así e imprime'),
        known() ? null : h('p', { class: 'context-note' }, ...richText('Sin la prueba de las X, esto **no es seguro**: hazla antes de gastar pegatinas.')),
        // Por dónde se mete y lo de las guías ya lo dicen los gestos.
        split(feedGuide(s, pr), hasGuide(s, pr) ? facts(...how.filter((_, i) => i !== 0 && i !== 4)) : steps(...how), more),
      ];
    },
    done: () => {
      if (finished) {
        return [h('div', { class: 'sa-end' }, icon('check', { size: 34 }), lead(finished.left ? `Te ${finished.left === 1 ? 'queda 1 pegatina' : `quedan ${finished.left} pegatinas`} en esta hoja` : 'Hoja terminada'),
          finished.left && finished.code ? h('p', { class: 'sa-bigcode' }, h('code', { text: finished.code })) : null,
          finished.left ? p(finished.code ? 'Es el código que ha salido impreso en la hoja. La próxima vez **escríbelo** y la app sabrá qué pegatinas quedan, también en otro equipo.' : 'La app recuerda en este equipo cuáles están usadas.') : p('Ya puedes tirarla. La próxima vez empieza con una nueva.'))];
      }
      return [
        lead('¿Ha salido bien?'),
        choices([
          { value: 'yes', title: 'Sí, perfecta', text: 'La apunto como usada', icon: 'check' },
          { value: 'moved', title: 'Se ha movido un poco', text: 'Corregir unos milímetros', icon: 'ruler' },
          { value: 'wrong', title: 'En la otra cara o al revés', text: 'Hacer la prueba de las X', icon: 'rotate' },
          { value: 'no', title: 'No la he impreso', text: 'La hoja se queda como estaba', icon: 'x' },
        ], null, (v) => {
          if (v === 'yes') { markPrinted(); finished = { code: sheetCode(), left: freeSlots().length }; go('done'); return; }
          if (v === 'no') { dlg.close(); return; }
          // Si la tinta ha caído en la pegatina, ya está gastada aunque haya salido mal.
          if (confirm('¿Marcar esas pegatinas como usadas, para no volver a imprimir encima?')) markPrinted();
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
        lead('¿Cuánto se ha movido?'),
        split(artSlot('print.against-light', { fallback: pictogram('contraluz') }),
          p('Imprime los contornos en un folio y ponlo **encima de la hoja de pegatinas**, con ARRIBA hacia arriba, contra una ventana.'),
          button('Imprimir los contornos…', () => exportLabelsPdf(true, { open: true }), { icon: 'print' }),
          h('div', { class: 'fields' },
            row('A la derecha', numberInput(dx, { min: -10, max: 10, step: 0.5, unit: 'mm' }, (v) => { dx = v; }), { half: true }),
            row('Hacia abajo', numberInput(dy, { min: -10, max: 10, step: 0.5, unit: 'mm' }, (v) => { dy = v; }), { half: true })),
          h('p', { class: 'help', text: `En negativo, a la izquierda o hacia arriba. Ajuste guardado: ${pr.offsetX} mm y ${pr.offsetY} mm.` }),
          h('div', { class: 'toolbar' },
            button('Corregir', () => {
              if (!dx && !dy) { toast('Escribe primero cuánto se ha movido.', 'warn'); return; }
              setPrinter(correctOffsets(pr, dx, dy, effectiveSheet(sheetConfig(), pr).rotated));
              dx = 0; dy = 0;
              toast('Corregido. Imprime otra vez los contornos para comprobarlo.', 'ok');
              paint();
            }, { icon: 'check', class: 'primary' }),
            button('Poner a cero', () => { setPrinter({ offsetX: 0, offsetY: 0 }); paint(); }, { class: 'ghost' }))),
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
    out.push(h('span', { class: 'spacer sa-why', text: none ? (freeSlots().length ? 'Elige al menos una pegatina.' : 'A esta hoja no le quedan pegatinas.') : '' }));
    const next = (text, fn, cls = 'primary', ic = null) => { const b = button(text, fn, { class: cls, ...(ic ? { icon: ic } : {}) }); b.disabled = none; out.push(b); };
    if (step === 'stickers' && mode === 'guided') next('Siguiente', () => go(all[1]));
    else if (step === 'stickers' || step === 'load') next('Imprimir pegatinas…', print, 'primary', 'print');
    else if (step === 'feed' && printer().feed) next('Siguiente', () => go('test'));
    else if (step === 'test' && trial.stage === 'print') {
      next('Ya está impresa', () => { trial.stage = 'look'; go('test'); }, 'ghost desk-only');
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
