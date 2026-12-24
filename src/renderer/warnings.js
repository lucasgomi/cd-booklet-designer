// Avisos del diseño en el móvil: no hay sitio para la lista, así que sobre el
// lienzo sale un triángulo (rojo si algo saldrá mal impreso, ámbar si conviene
// mirarlo, neutro si sólo informa) y, al tocarlo, la lista entera en un diálogo.
// En el ordenador la lista se ve siempre debajo del lienzo (preview.js la pinta).
import { h, button, toast } from './ui.js';
import { icon } from './icons.js';
import { t, onLangChange } from './i18n.js';

const $ = (id) => document.getElementById(id);
let now = { count: 0, level: 'ok' };
let dlg = null;

const label = () => (now.count === 1 ? t('status.warning1') : t('status.warnings', { n: now.count }));

function paint() {
  const b = $('warn-fab');
  b.hidden = !now.count;
  b.className = `warn-fab mobile-only ${now.level}`;
  b.setAttribute('aria-label', label());
  b.title = label();
  b.replaceChildren(...[icon(now.level === 'info' ? 'info' : 'alert', { size: 22 }), now.count > 1 ? h('b', { text: String(now.count) }) : null].filter(Boolean));
  if (dlg) dlg.querySelector('h2').textContent = label();
}

export function openWarnings() {
  if (dlg || !now.count) return;
  // La misma lista, con sus botones, se muda al diálogo y vuelve al cerrarlo.
  const list = $('warnings');
  const home = document.createComment('avisos');
  list.replaceWith(home);
  dlg = h('dialog', { class: 'warn-dlg', 'aria-labelledby': 'warn-title' },
    h('h2', { id: 'warn-title', text: label() }), list,
    h('div', { class: 'dialog-actions' }, button(t('dlg.close'), () => dlg.close(), { class: 'primary' })));
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.warn-link')) dlg.close(); });
  dlg.addEventListener('close', () => { home.replaceWith(list); dlg.remove(); dlg = null; });
  document.body.appendChild(dlg);
  dlg.showModal();
}

export function initWarnings() {
  document.addEventListener('cdb-warnings', (e) => {
    now = e.detail;
    if (dlg && !now.count) { dlg.close(); toast(t('warn.done'), 'ok'); }
    paint();
  });
  $('warn-fab').addEventListener('click', openWarnings);
  onLangChange(paint);
}
