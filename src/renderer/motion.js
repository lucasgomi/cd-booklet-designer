// Animaciones con mandos (pausa y repetir) y con alternativa quieta:
//  - frameSequence(): fotogramas dibujados fuera (assets/animations).
//  - sheetMotion(): cómo se coloca la hoja de pegatinas, dibujada con los datos
//    reales de la hoja. Voltear y girar son dos gestos distintos y se enseñan
//    uno detrás de otro (docs/rediseno/orientacion-papel.md).
import { h } from '../shared/dom.js';
import { icon } from './icons.js';
import { getPref } from './prefs.js';
import { designLayer } from './design-pics.js';

export const stillPreferred = () => getPref('reduceMotion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Mandos comunes. api: { playing(), play(), pause(), restart() } */
function controls(api) {
  const mk = (cls, fn) => { const b = h('button', { type: 'button', class: `icon ghost ${cls}` }); b.addEventListener('click', fn); return b; };
  const play = mk('mo-play', () => { if (api.playing()) api.pause(); else api.play(); paint(); });
  const again = mk('mo-again', () => { api.restart(); paint(); });
  again.append(icon('rotate', { size: 17 }));
  again.title = 'Repetir';
  again.setAttribute('aria-label', 'Repetir la animación');
  function paint() {
    const on = api.playing();
    play.replaceChildren(icon(on ? 'pause' : 'play', { size: 17 }));
    play.title = on ? 'Pausa' : 'Ver el movimiento';
    play.setAttribute('aria-label', play.title);
  }
  paint();
  return { el: h('div', { class: 'mo-controls' }, play, again), paint };
}

/**
 * Fotogramas uno detrás de otro, en bucle. `ms`: lo que dura cada uno; `key`:
 * el que resume el gesto (es el que se ve quieto con movimiento reducido).
 */
export function frameSequence({ urls, ms = 900, key = urls.length - 1, alt = '', w, h: height }) {
  const imgs = urls.map((src, i) => h('img', { src, width: w, height, alt: i === key ? alt : '', 'aria-hidden': i === key ? null : 'true', decoding: 'async' }));
  let at = stillPreferred() ? key : 0;
  let timer = 0;
  const show = () => imgs.forEach((im, i) => im.classList.toggle('on', i === at));
  const next = () => {
    if (!box.isConnected) { timer = 0; return; }
    at = (at + 1) % imgs.length;
    show();
    timer = setTimeout(next, at === imgs.length - 1 ? ms * 2 : ms);
  };
  const api = {
    playing: () => !!timer,
    play: () => { clearTimeout(timer); timer = setTimeout(next, ms); },
    pause: () => { clearTimeout(timer); timer = 0; },
    restart: () => { at = 0; show(); api.play(); },
  };
  show();
  if (!stillPreferred()) api.play();
  const c = controls(api);
  const box = h('div', { class: 'mo-seq' }, h('div', { class: 'mo-frames', style: { aspectRatio: `${w} / ${height}` } }, ...imgs), c.el);
  return box;
}

const list = (cfg, back) => cfg.slots.map((o, i) => {
  const on = cfg.selected.includes(i);
  const x = back ? cfg.page.w - o.x : o.x;
  return `<circle cx="${x}" cy="${o.y}" r="${cfg.diameter / 2}" class="${back ? 'ghost' : on ? 'on' : ''}"/><circle cx="${x}" cy="${o.y}" r="${cfg.hole / 2}" class="hole"/>${back ? '' : `<text x="${x}" y="${on ? o.y + 6 : o.y - cfg.diameter * 0.28}">${i + 1}</text>`}`;
}).join('');
const face = (cfg, back) => {
  const el = h('div', { class: `mo-face${back ? ' back' : ''}` });
  const { w, h: hh } = cfg.page;
  el.innerHTML = `<svg viewBox="0 0 ${w} ${hh}">${list(cfg, back)}<text class="edge" x="${back ? w - 9 : 9}" y="17" style="text-anchor:${back ? 'end' : 'start'}">${back ? 'ARRIBA (dorso)' : 'ARRIBA'}</text></svg>`;
  if (!back) el.appendChild(designLayer(cfg, w, (x, y) => [x, y]));
  return el;
};

/**
 * Cómo pasar la hoja de «tal como la miras» a «tal como entra». Devuelve null
 * si no hay que moverla. cfg: hoja; p: perfil de la impresora.
 */
export function sheetMotion(cfg, p) {
  const flip = p.face === 'down';
  const turn = !!cfg.rotated;
  if (!flip && !turn) return null;
  const T = (z, y) => `rotateZ(${z}deg) rotateY(${y}deg)`;
  const steps = [{ t: T(0, 0), text: 'Empieza mirando las pegatinas, con ARRIBA arriba.' }];
  if (flip) steps.push({ t: T(0, 180), text: 'Voltéala como la página de un libro: ahora ves el dorso y ARRIBA sigue arriba.' });
  if (turn) steps.push({ t: T(180, flip ? 180 : 0), text: 'Gírala media vuelta sobre la mesa: sigues viendo la misma cara y ARRIBA queda abajo.' });
  const sheet = h('div', { class: 'mo-sheet', style: { aspectRatio: `${cfg.page.w} / ${cfg.page.h}` } }, face(cfg, false), face(cfg, true));
  const caption = h('p', { class: 'mo-text', 'aria-hidden': 'true' });
  // Cada paso: quieto un rato y luego se mueve hasta el siguiente.
  const HOLD = 1700;
  const MOVE = 1100;
  const total = steps.length * HOLD + (steps.length - 1) * MOVE;
  const frames = steps.flatMap((s, i) => {
    const a = i * (HOLD + MOVE);
    return [{ transform: s.t, offset: a / total, easing: 'linear' }, { transform: s.t, offset: Math.min(1, (a + HOLD) / total), easing: 'ease-in-out' }];
  });
  const last = steps.length - 1;
  let anim = null;
  let tick = 0;
  const entry = h('span', { class: 'mo-entry' }, icon('up', { size: 14 }), 'por aquí entra a la impresora');
  const label = () => {
    const now = anim ? Number(anim.currentTime) % total : total;
    const i = Math.min(last, Math.floor((now + MOVE) / (HOLD + MOVE)));
    if (caption.dataset.i !== String(i)) { caption.dataset.i = i; caption.textContent = `${i + 1}. ${steps[i].text}`; }
    entry.style.visibility = now >= last * (HOLD + MOVE) ? '' : 'hidden'; // sólo con la hoja ya en su sitio
  };
  const watch = () => { clearInterval(tick); tick = setInterval(() => { if (!sheet.isConnected) { clearInterval(tick); anim?.cancel(); return; } label(); }, 120); };
  const api = {
    playing: () => anim?.playState === 'running',
    play: () => { anim ||= sheet.animate(frames, { duration: total, iterations: Infinity }); anim.play(); watch(); },
    pause: () => { anim?.pause(); clearInterval(tick); label(); },
    restart: () => { if (anim) anim.currentTime = 0; api.play(); label(); },
  };
  sheet.style.transform = steps[last].t;
  if (!stillPreferred()) api.play();
  label();
  const c = controls(api);
  return h('div', { class: 'mo-motion', role: 'group', 'aria-label': `Cómo colocar la hoja. ${steps.map((s, i) => `${i + 1}: ${s.text}`).join(' ')}` },
    entry,
    h('div', { class: 'mo-stage' }, sheet), caption, c.el);
}
