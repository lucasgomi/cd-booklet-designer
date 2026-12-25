// Herramienta «Proyecto»: datos del disco (con interruptor de visibilidad),
// caja y librito, y duración total.
import { store, commit } from '../store.js';
import { h, section, textInput, toggle, select, nameControls } from '../ui.js';
import { TOTAL_FORMATS, totalSeconds, formatTotal, CD_LIMIT_SECONDS } from '../../shared/time.js';
import { PLACEHOLDER_HELP } from '../../shared/text.js';
import { bookletSection } from './booklet.js';
import { collectionSection } from '../collection.js';

const FIELDS = [
  { key: 'artist', label: 'Artista', placeholder: 'Nombre del artista', tag: '{artista}' },
  { key: 'title', label: 'Título del recopilatorio', placeholder: 'Grandes Éxitos', tag: '{titulo}' },
  { key: 'discNumber', label: 'Número de disco', placeholder: '1', tag: '{disco}' },
  { key: 'date', label: 'Fecha', placeholder: 'Octubre 2026', tag: '{fecha}' },
];

export function renderDiscPanel(root) {
  const { disc } = store.state;
  root.replaceChildren();
  root.appendChild(section('Datos del disco',
    ...FIELDS.map((f) => h('div', { class: 'disc-field' },
      h('div', { class: 'disc-field-head' },
        h('span', { class: 'field-label', text: f.label }),
        h('code', { class: 'tag', text: f.tag, title: 'Campo que puedes usar en los textos de la plantilla' }),
        toggle(disc.show[f.key], (v) => commit((s) => { s.disc.show[f.key] = v; }), 'Mostrar')),
      nameControls(textInput(disc[f.key], (v) => commit((s) => { s.disc[f.key] = v; }, { key: `disc.${f.key}` }), { placeholder: f.placeholder }), f.label))),
    h('p', { class: 'help', text: PLACEHOLDER_HELP })));

  root.appendChild(collectionSection());
  root.appendChild(bookletSection());

  const total = totalSeconds(store.state.tracks);
  root.appendChild(section('Duración total',
    h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('b', { text: String(store.state.tracks.length) }), h('span', { text: 'pistas' })),
      h('div', { class: `stat${total > CD_LIMIT_SECONDS ? ' bad' : ''}` }, h('b', { text: formatTotal(total, 'hmmss') }), h('span', { text: 'total' }))),
    h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Formato del total ({total})' }),
      select(disc.totalFormat, TOTAL_FORMATS.map((f) => ({ value: f.id, label: `${formatTotal(total || 4566, f.id)}` })),
        (v) => commit((s) => { s.disc.totalFormat = v; }, { rebuild: 'disc' }))),
    total > CD_LIMIT_SECONDS ? h('p', { class: 'alert bad', text: `La duración total (${formatTotal(total, 'mmss')}) supera los 80 minutos de un CD.` }) : null));
}
