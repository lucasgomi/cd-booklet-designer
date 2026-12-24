// Diálogo «Ajustes»: idioma, tema, resolución de exportación, animaciones,
// uso sin conexión y privacidad. Todo se guarda en este equipo.
import { h } from './ui.js';
import { t, LANGS, currentLang, setLang } from './i18n.js';
import { themeChoice, setTheme } from './theme.js';
import { getPref, setPref, DPI_OPTIONS } from './prefs.js';
import { offlineStatus } from './pwa.js';

let dlg = null;

function radios(name, options, value, onChange) {
  return h('div', { class: 'seg', role: 'radiogroup' }, ...options.map(([id, label]) => {
    const input = h('input', { type: 'radio', name, value: String(id), checked: String(id) === String(value) });
    input.addEventListener('change', () => { if (input.checked) onChange(id); });
    return h('label', { class: 'seg-opt' }, input, h('span', { text: label }));
  }));
}

export function openSettings() {
  dlg?.remove();
  const build = () => {
    const lang = h('select', { 'aria-label': t('settings.language') }, ...LANGS.map((l) => h('option', { value: l.id, text: l.name, selected: l.id === currentLang() })));
    lang.addEventListener('change', () => { setLang(lang.value); fill(); });
    const quality = h('input', { type: 'range', min: 60, max: 100, step: 1, value: getPref('jpgQuality') });
    const qOut = h('output', { text: `${getPref('jpgQuality')} %` });
    quality.addEventListener('input', () => { qOut.textContent = `${quality.value} %`; setPref('jpgQuality', Number(quality.value)); });
    const motion = h('input', { type: 'checkbox', checked: !!getPref('reduceMotion') });
    motion.addEventListener('change', () => setPref('reduceMotion', motion.checked));
    const off = offlineStatus();
    const close = h('button', { type: 'button', class: 'primary', text: t('dlg.close') });
    close.addEventListener('click', () => dlg.close());
    return [
      h('h2', { text: t('settings.title') }),
      h('div', { class: 'settings-grid' },
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.language') }), lang,
          currentLang() === 'es' ? null : h('small', { class: 'help', text: t('settings.languageNote') })),
        h('div', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.theme') }),
          radios('theme', [['auto', t('settings.themeAuto')], ['light', t('settings.themeLight')], ['dark', t('settings.themeDark')]], themeChoice(), setTheme)),
        h('div', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.dpi') }),
          radios('dpi', DPI_OPTIONS.map((d) => [d, t('status.dpi', { dpi: d })]), getPref('dpi'), (d) => setPref('dpi', Number(d))),
          h('small', { class: 'help', text: t('settings.dpiNote') })),
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.jpgQuality') }), h('span', { class: 'range-row' }, quality, qOut)),
        h('label', { class: 'check' }, motion, h('span', { text: t('settings.motion') })),
        h('small', { class: 'help', text: t('settings.motionNote') }),
        h('h3', { text: t('settings.offline') }),
        h('p', { class: 'muted', text: t(off) }),
        h('h3', { text: t('settings.privacy') }),
        h('p', { class: 'muted', text: t('settings.privacyText') })),
      h('div', { class: 'dlg-actions' }, h('div', { class: 'spacer' }), close),
    ];
  };
  const fill = () => dlg.replaceChildren(...build());
  dlg = h('dialog', { class: 'settings-dlg' });
  fill();
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
}
