// Traduce en pantalla los textos que los paneles escriben en español, en el momento
// en que aparecen y antes de que se pinten. Así un panel nuevo no tiene que hacer
// nada: basta con que su texto esté en src/shared/i18n/en.js y ca.js.
//
// No se toca nunca lo que es del usuario: los diseños, lo que se escribe en los
// campos y lo que lleve `data-raw` (títulos de canciones, nombres de proyectos…).
import { tr, currentLang, onLangChange, langReady } from './i18n.js';

const RAW = '[data-raw], .cdb-sheet, .cdb-label, .cdb-tray, .cdb-spine, .print-note, script, style, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]';
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt', 'label', 'aria-valuetext'];
const done = new WeakMap(); // nodo → { src, out } o, con atributos, { atributo: { src, out } }

function put(store, key, now, set) {
  const was = store[key];
  const src = was && was.out === now ? was.src : now; // si lo escribimos nosotros, el original es el de antes
  const m = /^(\s*)(.*?)(\s*)$/s.exec(src);
  const out = m[2] ? m[1] + tr(m[2]) + m[3] : src;
  store[key] = { src, out };
  if (out !== now) set(out);
}
const slot = (node) => { let s = done.get(node); if (!s) done.set(node, s = {}); return s; };

function text(node) { if (/\p{L}{2}|\d,\d/u.test(node.data) || done.has(node)) put(slot(node), 'text', node.data, (v) => { node.data = v; }); }
function attr(el, name) { const v = el.getAttribute(name); if (v) put(slot(el), name, v, (x) => el.setAttribute(name, x)); }

function walk(root) {
  if (root.nodeType === 3) { if (!root.parentElement?.closest(RAW)) text(root); return; }
  if (root.nodeType !== 1 || root.closest(RAW)) return;
  const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => (n.nodeType === 1 && n.matches(RAW) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  for (let n = root; n; n = it.nextNode()) {
    if (n.nodeType === 3) text(n);
    else for (const a of ATTRS) if (n.hasAttribute(a)) attr(n, a);
  }
}

export async function startTranslator() {
  await langReady;
  const watch = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.target.nodeType === 3) walk(m.target);
      else if (!m.target.closest(RAW)) attr(m.target, m.attributeName);
    }
  });
  const root = document.documentElement;
  const start = () => { watch.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); };
  let on = currentLang() !== 'es';
  if (on) { walk(root); start(); }
  onLangChange(() => {
    walk(root); // también al volver al español: deja los originales
    on = currentLang() !== 'es';
    watch.disconnect();
    if (on) start();
  });
  // Las preguntas del navegador van fuera de la página.
  const ask = window.confirm.bind(window);
  window.confirm = (msg) => ask(tr(msg));
}
