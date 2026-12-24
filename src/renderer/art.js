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

/**
 * Sitio de una ilustración. `fallback`: nodo dibujado con código (esquema
 * exacto o pictograma) que se enseña mientras no esté el recurso.
 */
export function artSlot(use, { fallback = null, cls = '' } = {}) {
  const r = findArt(use);
  if (r?.ready) {
    if (r.frames) {
      const urls = Array.from({ length: r.frames }, (_, i) => urlOf(r.file.replace('{n}', i + 1)));
      return h('figure', { class: `art ${cls}` }, frameSequence({ urls, ms: r.ms, key: r.key, alt: r.alt, w: r.w, h: r.h }));
    }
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

/** Símbolo de la marca (silueta del color del tema): el definitivo o, mientras, un disco geométrico del color del tema. */
export function brandMark(host) {
  const url = artUrl('brand.symbol');
  if (url) { host.replaceChildren(h('span', { class: 'brand-mask', style: { maskImage: `url("${url}")`, webkitMaskImage: `url("${url}")` } })); return; }
  host.innerHTML = '<svg viewBox="0 0 32 32"><path d="M16 1.5a14.5 14.5 0 1 0 0 29 14.5 14.5 0 0 0 0-29zm0 10.2a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6z" fill="currentColor"/><path d="M16 5.6A10.4 10.4 0 0 1 26.4 16M16 26.4A10.4 10.4 0 0 1 5.6 16" fill="none" stroke="var(--bg)" stroke-width="1.6" stroke-linecap="round"/></svg>';
}
