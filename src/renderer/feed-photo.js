// La foto de la impresora con la hoja dentro y, encima, lo que se tiene que ver
// en esa hoja: las pegatinas con el diseño del proyecto y la perspectiva de la
// foto. Las fotos llevan la hoja en blanco a propósito: así una sola vale para
// cualquier formato, para la hoja boca arriba o boca abajo y para la girada.
import { h } from '../shared/dom.js';
import { artUrl } from './art.js';
import { feedDiagram, feedSteps } from './feed-diagram.js';
import { designLayer, homography } from './design-pics.js';

const NS = 'http://www.w3.org/2000/svg';
// `quad`: esquinas de la hoja en la foto (1200 × 900), mirándola con el borde
// que entra primero hacia arriba: arriba-izq., arriba-der., abajo-der., abajo-izq.
// `front`: lo que tapa la hoja (la mano). `lead`: dónde va el rótulo del borde.
const PHOTOS = {
  front: { use: 'print.front-cassette', quad: [[274, 223.2], [882.3, 223.2], [1000.4, 773.6], [184.3, 773.6]] },
  rear: {
    use: 'print.rear-feed',
    quad: [[785, 656], [326, 532], [490, 62], [927, 145]],
    front: 'M800 168 L806 150 L850 138 L862 118 L930 60 L1200 0 L1200 300 L890 300 L897 240 L905 205 L880 190 L838 196 L812 188 Z',
  },
};

/** Cómo hay que meter la hoja. cfg: hoja (con `rotated`); p: perfil (feed y face). */
export function feedPicture(cfg, p) {
  const photo = PHOTOS[p.feed];
  const url = photo && artUrl(photo.use);
  if (!url) return feedDiagram(cfg, p);
  const { w, h: hgt } = cfg.page;
  const at = homography(photo.quad, w, hgt);
  const down = p.face === 'down';
  // De la hoja a como se ve: girada y, boca abajo, en espejo.
  const place = (x, y) => {
    let X = cfg.rotated ? w - x : x;
    if (down) X = w - X;
    return at(X, cfg.rotated ? hgt - y : y);
  };
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1200 900');
  svg.setAttribute('class', `feed-over${down ? ' down' : ''}`);
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    g.appendChild(e);
    return e;
  };
  const g = document.createElementNS(NS, 'g');
  svg.appendChild(g);
  if (photo.front) {
    svg.insertAdjacentHTML('afterbegin', `<mask id="feed-front" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="#fff"/><path d="${photo.front}" fill="#000"/></mask>`);
    g.setAttribute('mask', 'url(#feed-front)');
  }
  const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const ring = (cx, cy, r) => `${path(Array.from({ length: 60 }, (_, i) => place(cx + r * Math.cos((i * Math.PI) / 30), cy + r * Math.sin((i * Math.PI) / 30))))} Z`;

  cfg.slots.forEach((s, i) => {
    const used = (cfg.used || []).includes(i);
    const on = cfg.selected.includes(i);
    const cls = used ? 'used' : on ? 'on' : '';
    const R = cfg.diameter / 2;
    add('path', { d: `${ring(s.x, s.y, R)} ${ring(s.x, s.y, Math.max(5, cfg.hole / 2))}`, class: `slot ${cls}`, 'fill-rule': 'evenodd' });
    // Con el diseño puesto, el número va en el agujero, como sale impreso.
    const [tx, ty] = place(s.x, cls === 'on' ? s.y : s.y + (cfg.rotated === (p.feed === 'rear') ? 1 : -1) * R * 0.58);
    add('text', { x: tx.toFixed(1), y: (ty + (cls === 'on' ? 10 : 15)).toFixed(1), class: `n ${cls}` }, used ? `${i + 1} ✕` : String(i + 1));
  });
  return h('figure', { class: 'feed-pic feed-photo', role: 'img', 'aria-label': feedSteps(cfg, p).join(' ').replace(/\*\*/g, '') },
    h('img', { src: url, width: 1200, height: 900, alt: '', decoding: 'async' }),
    designLayer(cfg, 1200, place, { cls: down ? 'down' : '', front: photo.front, H: 900 }), svg);
}
