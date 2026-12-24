// Web: registra el Service Worker (uso sin conexión e instalación como app)
// y avisa cuando hay una versión nueva. En la app de escritorio no hace nada.
import { t } from './i18n.js';

const isWeb = () => document.documentElement.classList.contains('web');
let reg = null;
let ready = false;

export function offlineStatus() {
  if (!isWeb()) return 'settings.offlineDesktop';
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return 'settings.offlineNo';
  return ready ? 'settings.offlineReady' : 'settings.offlinePending';
}

function showUpdate(worker) {
  const bar = document.getElementById('update-bar');
  if (!bar) return;
  const text = document.createElement('span');
  text.textContent = t('pwa.update');
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  const btn = document.createElement('button');
  btn.className = 'primary';
  btn.textContent = t('pwa.reload');
  btn.addEventListener('click', () => worker.postMessage('skip-waiting'));
  bar.className = 'update-bar';
  bar.replaceChildren(text, spacer, btn);
  bar.hidden = false;
}

export async function initPwa() {
  if (!isWeb() || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  // El Service Worker está en la raíz del sitio, dos carpetas por encima de este archivo.
  const url = new URL('../../sw.js', import.meta.url);
  try {
    reg = await navigator.serviceWorker.register(url, { scope: new URL('../../', import.meta.url).pathname });
  } catch {
    return;
  }
  navigator.serviceWorker.ready.then(() => { ready = true; });
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  const watch = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
  if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
  watch(reg.installing);
  reg.addEventListener('updatefound', () => watch(reg.installing));
  // Las pestañas que se quedan abiertas mucho tiempo también se enteran.
  setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
}
