// Barra de estado (ordenador): zoom, medidas físicas, resolución de
// exportación, pistas y duración, avisos y estado del guardado.
import { store } from './store.js';
import { t, onLangChange } from './i18n.js';
import { getPref, onPrefChange } from './prefs.js';
import { surface } from './surfaces.js';
import { icon } from './icons.js';
import { h } from '../shared/dom.js';
import { toast } from './ui.js';
import { backup } from './autosave.js';
import { totalSeconds, formatTotal, CD_LIMIT_SECONDS } from '../shared/time.js';

const $ = (id) => document.getElementById(id);
let warnings = { count: 0, level: 'ok' };

export function updateStatusbar() {
  if (!$('statusbar')) return;
  const s = store.state;
  const s0 = surface(s);
  const mm = (v) => String(v).replace('.', ',');
  $('sb-size').textContent = s0.kind === 'cd' ? '⌀ 117 mm' : t('status.surface', { w: mm(s0.w), h: mm(s0.h) });
  $('sb-dpi').textContent = t('status.dpi', { dpi: getPref('dpi') });
  const total = totalSeconds(s.tracks);
  $('sb-tracks').textContent = t('status.tracks', { n: s.tracks.length, total: formatTotal(total, 'mmss') })
    + (total > CD_LIMIT_SECONDS ? ` · ${t('status.overCd')}` : '');
  $('sb-tracks').classList.toggle('bad', total > CD_LIMIT_SECONDS);
  const w = $('sb-warn');
  const text = warnings.count ? (warnings.count === 1 ? t('status.warning1') : t('status.warnings', { n: warnings.count })) : warnings.empty ? t('status.empty') : t('status.ready');
  const level = warnings.empty && !warnings.count ? 'info' : warnings.level;
  w.replaceChildren(icon({ ok: 'ok', info: 'info' }[level] || 'alert', { size: 18 }), h('span', { text }));
  w.className = `sb-warn ${level}`;
  w.disabled = !warnings.count;
  updateSaveState();
}

/** Nombre del proyecto e indicador de guardado (barra superior y de estado). */
export function updateSaveState() {
  const name = store.filePath ? store.filePath.split(/[\\/]/).pop().replace(/\.cdbook$/i, '') : t('app.untitled');
  const file = $('project-file');
  if (file) { file.textContent = name; file.title = store.filePath || ''; }
  const state = $('save-state');
  if (state) {
    state.classList.toggle('dirty', store.dirty);
    $('save-text').textContent = t(store.dirty ? 'save.unsaved' : 'save.saved');
    state.title = !store.dirty ? t('save.saved.title')
      : backup.failed ? t('save.nobackup')
        : backup.at ? t('save.backup.title', { time: new Date(backup.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
          : t('save.unsaved.title');
  }
  if ($('sb-save')) $('sb-save').textContent = t(store.dirty ? 'save.unsaved' : 'save.saved');
}

let warned = false;
export function initStatusbar(version) {
  document.addEventListener('cdb-backup', () => {
    updateSaveState();
    if (backup.failed && !warned) { warned = true; toast(t('save.nobackup'), 'warn', 9000); }
  });
  document.addEventListener('cdb-warnings', (e) => { warnings = e.detail; updateStatusbar(); });
  $('sb-warn')?.addEventListener('click', () => {
    const el = $('warnings');
    el.scrollIntoView({ block: 'nearest' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1200);
  });
  if (version && $('sb-version')) $('sb-version').textContent = `Disc Studio ${version}`;
  onLangChange(updateStatusbar);
  onPrefChange(updateStatusbar);
  updateStatusbar();
}
