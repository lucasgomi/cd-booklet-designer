// Diálogo «Ajustes»: idioma, tema, resolución de exportación, animaciones,
// uso sin conexión y privacidad. Todo se guarda en este equipo.
import { h } from './ui.js';
import { t, percent, LANGS, currentLang, setLang } from './i18n.js';
import { themePicker } from './theme-picker.js';
import { getPref, setPref, DPI_OPTIONS } from './prefs.js';
import { isBetaUrl, otherChannel } from '../shared/channel.js';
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
    lang.addEventListener('change', async () => { await setLang(lang.value); fill(); });
    const quality = h('input', { type: 'range', min: 60, max: 100, step: 1, value: getPref('jpgQuality') });
    const qOut = h('output', { text: percent(getPref('jpgQuality')) });
    quality.addEventListener('input', () => { qOut.textContent = percent(quality.value); setPref('jpgQuality', Number(quality.value)); });
    const motion = h('input', { type: 'checkbox', checked: !!getPref('reduceMotion') });
    motion.addEventListener('change', () => setPref('reduceMotion', motion.checked));
    const off = offlineStatus();
    // Sólo en el escritorio: la web se actualiza sola. El resultado sale en la barra de avisos.
    const version = h('span', { class: 'muted' });
    window.api.appVersion().then((v) => { version.textContent = `Disc Studio ${v}`; }).catch(() => {});
    const check = h('button', { type: 'button', id: 'check-updates', text: t('settings.checkUpdates') });
    check.addEventListener('click', () => { dlg.close(); window.api.checkUpdates(); });
    // Canal de pruebas: en el escritorio, si se reciben; en la web, el enlace al otro canal.
    const betaBox = h('input', { type: 'checkbox', checked: !!getPref('beta') });
    betaBox.addEventListener('change', () => { setPref('beta', betaBox.checked); window.api.setBetaChannel(betaBox.checked); });
    const inBeta = isBetaUrl(document.baseURI);
    const channel = off === 'settings.offlineDesktop'
      ? [h('label', { class: 'check' }, betaBox, h('span', { text: t('settings.beta') })), h('small', { class: 'help', text: t('settings.betaNote') })]
      : [h('h3', { text: t('settings.betaTitle') }), h('p', { class: 'muted', text: t(inBeta ? 'settings.betaOn' : 'settings.betaWeb') }),
        h('a', { class: 'btn-link', href: otherChannel(document.baseURI), text: t(inBeta ? 'settings.betaLeave' : 'settings.betaOpen') })];
    const close = h('button', { type: 'button', class: 'primary', text: t('dlg.close') });
    close.addEventListener('click', () => dlg.close());
    return [
      h('h2', { text: t('settings.title') }),
      h('div', { class: 'settings-grid' },
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.language') }), lang),
        h('div', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.theme') }),
          themePicker(), h('small', { class: 'help', text: t('settings.themeNote') })),
        h('div', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.dpi') }),
          radios('dpi', DPI_OPTIONS.map((d) => [d, t('status.dpi', { dpi: d })]), getPref('dpi'), (d) => setPref('dpi', Number(d))),
          h('small', { class: 'help', text: t('settings.dpiNote') })),
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: t('settings.jpgQuality') }), h('span', { class: 'range-row' }, quality, qOut)),
        h('label', { class: 'check' }, motion, h('span', { text: t('settings.motion') })),
        h('small', { class: 'help', text: t('settings.motionNote') }),
        ...(off === 'settings.offlineDesktop' ? [h('h3', { text: t('settings.updates') }), h('div', { class: 'settings-update' }, version, check)] : []),
        ...channel,
        h('h3', { text: t('settings.offline') }),
        h('p', { class: 'muted', text: t(off) }),
        h('h3', { text: t('settings.privacy') }),
        h('p', { class: 'muted', text: t('settings.privacyText') })),
      h('div', { class: 'dlg-actions' }, h('div', { class: 'spacer' }), close),
    ];
  };
  const fill = () => dlg.replaceChildren(...build());
  dlg = h('dialog', { class: 'settings-dlg', 'aria-label': 'Ajustes' });
  fill();
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
}
