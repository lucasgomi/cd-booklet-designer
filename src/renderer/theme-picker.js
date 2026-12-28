// Selector visual de temas: cada opción es una miniatura de la app pintada con
// los colores de ese tema. Lo usan «Inicio» y «Ajustes».
import { h } from './ui.js';
import { t } from './i18n.js';
import { THEMES, themeChoice, setTheme, themeNote } from './theme.js';

function mini([bg, panel, control, accent, text]) {
  const box = (cls, color) => h('i', { class: cls, style: { background: color } });
  return h('span', { class: 'tp-mini', style: { background: bg }, 'aria-hidden': 'true' },
    box('tp-top', panel), box('tp-tab', accent), box('tp-side', panel), box('tp-c1', control), box('tp-c2', control),
    box('tp-page', bg), box('tp-line1', text), box('tp-line2', control), box('tp-insp', panel), box('tp-btn', accent));
}

export function themePicker({ compact = false } = {}) {
  const host = h('div', { class: `theme-picker${compact ? ' compact' : ''}`, role: 'radiogroup', 'aria-label': t('settings.theme') });
  const option = (id, name, note, swatches) => {
    const b = h('button', { type: 'button', role: 'radio', class: 'tp-card', 'data-theme-id': id, title: note }, mini(swatches),
      h('span', { class: 'tp-name' }, h('b', { text: name, 'data-raw': id === 'auto' ? null : '' }), compact ? null : h('small', { text: note })));
    b.addEventListener('click', () => { setTheme(id); mark(); });
    return b;
  };
  const mark = () => {
    for (const b of host.children) {
      const on = b.dataset.themeId === themeChoice();
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
  };
  host.append(...THEMES.map((x) => option(x.id, x.name, themeNote(x.id), x.swatches)),
    option('auto', t('theme.auto'), t('theme.auto.note'), ['#141518', '#e6e9ef', '#cbd1dc', '#b9a2ff', '#f0f0f3']));
  host.addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const all = [...host.children];
    const next = all[(all.indexOf(document.activeElement) + d + all.length) % all.length];
    next.focus();
    next.click();
  });
  mark();
  return host;
}
