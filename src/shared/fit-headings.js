// Ajuste de los títulos: un título o un artista largos no pueden salirse de la
// hoja, quedar cortados ni comerse la lista. Se mira la hoja ya montada y se
// reduce la letra sólo de los textos que se pasan; el resto no se toca. Las
// filas de canciones tienen su propio ajuste (`.fit-v` y `.fit`, common.js).

const MAX_LINES = 3;
const BIG_PX = 14; // letra a partir de la que un texto cuenta como título
const MIN = 0.42;

const isFiller = (t) => /^(.)\1{7,}$/u.test(t); // puntos guía y rayas

/** ¿Está girado o inclinado? Entonces los rectángulos no sirven para saber si se corta. */
function tilted(el, root) {
  for (let a = el; a && a !== root.parentElement; a = a.parentElement) {
    const t = a.style.transform;
    if (t && /rotate|skew|perspective|matrix/.test(t) && !/rotate\((-?90|180|0)deg\)/.test(t)) return true;
  }
  return false;
}

function clipBox(el, root) {
  const box = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity };
  for (let a = el; a; a = a.parentElement) {
    if (a.style.overflow === 'hidden' || a === root) {
      const r = a.getBoundingClientRect();
      box.l = Math.max(box.l, r.left); box.r = Math.min(box.r, r.right);
      box.t = Math.max(box.t, r.top); box.b = Math.min(box.b, r.bottom);
    }
    if (a === root) break;
  }
  return box;
}

/** Alto del hueco que recorta el texto. Vale también para los inclinados: no cuenta el giro. */
function roomFor(el, root) {
  let a = el.parentElement;
  while (a && a !== root && a.style.overflow !== 'hidden') a = a.parentElement;
  return (a || root).clientHeight;
}

/** Líneas que ocupa y cuánto se sale del hueco visible (en alturas de línea). */
function measure(el, node, box) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const rects = [...range.getClientRects()].filter((r) => r.width > 0.5);
  if (!rects.length) return null;
  const vertical = rects[0].height > rects[0].width * 3;
  const size = vertical ? rects[0].width : rects[0].height;
  let out = 0;
  // Arriba y abajo se perdona un poco: la caja de la letra es más alta que el dibujo.
  const slack = vertical ? 0 : size * 0.22;
  for (const r of rects) out = Math.max(out, box.l - r.left, r.right - box.r, box.t - r.top - slack, r.bottom - box.b - slack);
  return { lines: rects.length, out: out / size };
}

/** Títulos con hueco propio (`data-fit="líneas:alto en mm"`, coverTitle): bajan hasta caber en él. */
export function fitBoxes(root) {
  for (const el of root.querySelectorAll('[data-fit]')) {
    const [lines, mm] = el.dataset.fit.split(':').map(Number);
    const base = parseFloat(el.style.fontSize);
    const fits = () => {
      const line = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.2;
      return el.scrollWidth <= el.clientWidth + 1 && el.offsetHeight <= line * (lines + 0.4) && el.offsetHeight <= (mm * 96) / 25.4;
    };
    for (let k = 1; k > 0.25 && !fits(); k *= 0.94) el.style.fontSize = `${(base * k).toFixed(2)}pt`;
  }
}

/** Reduce lo justo los textos que se pasan. Con `data-bleed` un adorno puede salirse a propósito. */
export function fitHeadings(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent.trim();
    const el = n.parentElement;
    if (text.length < 4 || isFiller(text) || el.childNodes.length > 1 || el.closest('.fit-v, svg, [data-bleed], [data-fit], .cdb-layers')) continue;
    nodes.push([el, n]);
  }
  for (const [el, node] of nodes) {
    const big = parseFloat(getComputedStyle(el).fontSize) >= BIG_PX;
    const skew = tilted(el, root);
    const box = clipBox(el, root);
    const room = big && skew ? roomFor(el, root) + 1 : Infinity;
    const bad = () => {
      if (el.offsetHeight > room) return true;
      const m = measure(el, node, box);
      return !!m && ((big && m.lines > MAX_LINES) || (!skew && m.out > 0.12));
    };
    if (!bad()) continue;
    const base = el.style.fontSize || '1em';
    let k = 1;
    do { k *= 0.93; el.style.fontSize = `calc(${base} * ${k.toFixed(3)})`; } while (k > MIN && bad());
  }
}

// ------------------------------------------------- títulos de las canciones

/** ¿Alguna lista se sale por abajo? (la última fila acaba bajo su contenedor) */
export function verticalOverflow(sheet) {
  for (const el of sheet.querySelectorAll('.fit-v')) {
    const last = el.lastElementChild;
    if (!last) continue;
    // Medidas de maquetación (no de pantalla): funcionan aunque la hoja esté girada o escalada.
    const top = last.offsetParent === el ? last.offsetTop : last.offsetTop - el.offsetTop;
    if (top + last.offsetHeight > el.clientHeight + 1) return true; // 1 px de tolerancia por redondeos
  }
  return false;
}

/** ¿Se corta este título de canción? Vale para una línea y para dos (wrapTitles). */
export function isCut(el, slack = 1) {
  return el.dataset.wrapped ? el.scrollHeight > el.clientHeight + slack + 1 : el.scrollWidth > el.clientWidth + slack;
}

/** Chromium guarda la altura de las filas y no ve el cambio hasta el fotograma siguiente. */
function relayout(list) {
  const { display } = list.style;
  list.style.display = 'none';
  void list.offsetHeight;
  list.style.display = display;
}

/**
 * Un título de canción que no cabe pasa a dos líneas, si la lista sigue cabiendo; si no,
 * acaba en puntos suspensivos. Sólo se tocan los que no caben.
 */
export function wrapTitles(root) {
  for (const el of root.querySelectorAll('.fit')) {
    if (!isCut(el)) continue;
    const list = el.closest('.fit-v');
    let row = el;
    while (row && row.parentElement !== list) row = row.parentElement;
    const before = el.style.cssText;
    const rowBefore = row?.style.cssText;
    if (list && row !== el && !verticalOverflow(root)) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      Object.assign(el.style, { whiteSpace: 'normal', overflowWrap: 'normal', lineHeight: '1.15', display: '-webkit-box', webkitBoxOrient: 'vertical', webkitLineClamp: '2' });
      el.dataset.wrapped = '1';
      const cs = getComputedStyle(row);
      const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) || 0;
      const max = parseFloat(cs.maxHeight);
      // La fila ocupa lo de siempre más una línea: así no se come el hueco de las demás.
      Object.assign(row.style, { minHeight: `${(size * 2.35 + pad).toFixed(2)}px`, maxHeight: max ? `${(max + size * 1.2).toFixed(2)}px` : 'none' });
      if (row.style.height) row.style.height = 'auto';
      if (row.style.flexGrow === '0') row.style.flexBasis = 'auto';
      else row.style.flexBasis = `${(size * 1.2).toFixed(2)}px`;
      relayout(list);
      if (!verticalOverflow(root)) continue;
      delete el.dataset.wrapped;
      el.style.cssText = before;
      row.style.cssText = rowBefore;
      relayout(list);
    }
    el.style.textOverflow = 'ellipsis';
  }
}
