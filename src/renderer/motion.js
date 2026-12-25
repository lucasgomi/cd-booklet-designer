// Animaciones por fotogramas (assets/animations), con sus mandos: pausa, paso
// anterior y siguiente, y versión quieta con movimiento reducido.
import { h } from '../shared/dom.js';
import { icon } from './icons.js';
import { getPref } from './prefs.js';

export const stillPreferred = () => getPref('reduceMotion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Fotogramas uno detrás de otro, en bucle. Cada uno: { src | el, text, ms }. Los
 * seguidos con el mismo `text` son un solo paso, y con las flechas se va de paso
 * en paso. `key`: el que se ve quieto; `over`: capa común por encima de todos;
 * `onFrame(fotograma)`: avisa de cada cambio, para ponerla al día.
 */
export function frameSequence({ frames, key = frames.length - 1, w, h: height, label = '', over = null, onFrame = null }) {
  const steps = []; // primer y último fotograma de cada paso
  frames.forEach((f, i) => {
    if (i && f.text && f.text === frames[i - 1].text) steps.at(-1)[1] = i; else steps.push([i, i]);
  });
  const stepOf = (i) => steps.findIndex(([a, b]) => i >= a && i <= b);
  const views = frames.map((f) => f.el || h('img', { src: f.src, width: w, height, alt: f.alt || '', decoding: 'async' }));
  const text = h('p', { class: 'mo-text', 'aria-hidden': 'true' });
  let at = stillPreferred() ? key : 0;
  let stop = -1; // yendo paso a paso, dónde pararse
  let timer = 0;

  const show = () => {
    // El anterior se queda debajo hasta que el nuevo esté pintado: así no parpadea.
    const was = views.find((v) => v.classList.contains('on'));
    views.forEach((v, i) => { v.classList.toggle('on', i === at); v.classList.toggle('was', v === was && i !== at); });
    const n = stepOf(at);
    text.textContent = frames[at].text ? `${n + 1}. ${frames[at].text}` : '';
    onFrame?.(frames[at]);
  };
  const wait = () => { clearTimeout(timer); timer = setTimeout(next, frames[at].ms || 900); };
  function next() {
    if (!box.isConnected || at === stop) { timer = 0; paint(); return; }
    at = (at + 1) % frames.length;
    show();
    wait();
  }
  const go = (dir) => {
    const [first, last] = steps[(stepOf(at) + dir + steps.length) % steps.length];
    clearTimeout(timer);
    timer = 0;
    at = stillPreferred() || dir < 0 ? last : first;
    stop = last;
    show();
    if (at !== last) wait();
    paint();
  };

  const mk = (cls, ic, title, fn) => {
    const b = h('button', { type: 'button', class: `icon ghost ${cls}`, title, 'aria-label': title }, icon(ic, { size: 18 }));
    b.addEventListener('click', fn);
    return b;
  };
  const play = mk('mo-play', 'pause', 'Pausa', () => {
    if (timer && stop < 0) { clearTimeout(timer); timer = 0; } else { stop = -1; if (at === frames.length - 1) at = 0; show(); wait(); }
    paint();
  });
  function paint() {
    const on = timer && stop < 0;
    play.replaceChildren(icon(on ? 'pause' : 'play', { size: 18 }));
    play.title = on ? 'Pausa' : 'Ver el movimiento';
    play.setAttribute('aria-label', play.title);
  }
  const box = h('div', { class: 'mo-seq', role: 'group', 'aria-label': [label && `${label}.`, ...steps.map(([i], n) => frames[i].text && `${n + 1}: ${frames[i].text}`)].filter(Boolean).join(' ') || null },
    h('div', { class: 'mo-frames', style: { aspectRatio: `${w} / ${height}` } }, ...views, over, play),
    h('div', { class: 'mo-bar' }, mk('mo-prev', 'chevron-left', 'Paso anterior', () => go(-1)), text, mk('mo-next', 'chevron-right', 'Paso siguiente', () => go(1))));
  show();
  if (!stillPreferred()) wait();
  paint();
  return box;
}
