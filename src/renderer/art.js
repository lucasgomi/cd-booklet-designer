// Recursos gráficos externos (ilustraciones, texturas, marca). La lista está
// en assets/manifest.js. Un recurso que aún no ha llegado se sustituye por un
// provisional señalado con su identificador, para que nunca pase por definitivo.
import { h } from '../shared/dom.js';
import { RESOURCES } from './assets/manifest.js';
import { frameSequence } from './motion.js';

const urlOf = (file) => new URL(`./assets/${file}`, import.meta.url).href;

export function findArt(use, theme = null) {
  return RESOURCES.find((r) => r.use === use && (r.theme || null) === theme) || null;
}

/** Dirección del recurso si ya está entregado; si no, null. */
export function artUrl(use, theme = null) {
  const r = findArt(use, theme);
  return r?.ready ? urlOf(r.file) : null;
}

/** Direcciones de los fotogramas de un gesto si ya están entregados; si no, null. */
export function artFrames(use) {
  const r = findArt(use);
  return r?.ready && r.frames ? Array.from({ length: r.frames }, (_, i) => urlOf(r.file.replace('{n}', i + 1))) : null;
}

/**
 * Sitio de una ilustración. `fallback`: nodo dibujado con código (esquema
 * exacto o pictograma) que se enseña mientras no esté el recurso.
 */
export function artSlot(use, { fallback = null, cls = '' } = {}) {
  const r = findArt(use);
  if (r?.ready) {
    if (r.frames) return h('figure', { class: `art ${cls}` }, frameSequence({ frames: artFrames(use).map((src, i) => ({ src, ms: r.ms, alt: i === r.key ? r.alt : '' })), key: r.key, w: r.w, h: r.h, label: r.alt }));
    return h('figure', { class: `art ${cls}` }, h('img', { src: urlOf(r.file), width: r.w, height: r.h, alt: r.alt, loading: 'lazy', decoding: 'async' }));
  }
  return h('figure', { class: `art art-pending ${cls}`, style: { aspectRatio: fallback ? 'auto' : `${r?.w || 4} / ${r?.h || 3}` } },
    fallback, h('figcaption', { text: `Ilustración provisional · ${r?.id || use}` }));
}

/** Texturas del tema (barra superior y superficies), si ya están entregadas. */
export function applyThemeArt(theme) {
  const root = document.documentElement.style;
  for (const [use, prop] of [['theme.topbar', '--art-topbar'], ['theme.surface', '--art-surface']]) {
    const url = artUrl(use, theme);
    if (url) root.setProperty(prop, `url("${url}")`); else root.removeProperty(prop);
  }
}

/** Silueta de la marca: un dibujo de un solo color que se tiñe con el del texto. */
function silhouette(host, use) {
  const url = `url("${artUrl(use)}")`;
  host.replaceChildren(h('span', { class: 'brand-mask', style: { maskImage: url, webkitMaskImage: url } }));
}
/** El símbolo «ds», del acento del tema. */
export const brandMark = (host) => silhouette(host, 'brand.symbol');
/** El nombre, dibujado: es igual en todos los temas y no espera a las tipografías. */
export const brandName = (host) => silhouette(host, 'brand.wordmark');
