// Asistente de proyecto nuevo: qué vas a hacer, formato, cuántos discos,
// plantilla y de dónde salen las canciones. Todo tiene un valor puesto: se
// puede crear en cualquier momento sin pasar por los demás pasos.
import { h, button, textInput, toast } from './ui.js';
import { icon } from './icons.js';
import { defaultState } from '../shared/model.js';
import { TEMPLATES, getTemplate } from '../shared/templates/index.js';
import { thumbObserver, thumbBox } from './thumbs.js';
import { homeActions } from './spaces/home.js';
import { saveNewProject, projectName } from './library.js';

const FORMATS = [
  { id: 'jewel', icon: 'tray', title: 'Caja estándar', text: 'Portada, interior, contraportada con lomos y CD', box: 'jewel', cover: true },
  { id: 'slim', icon: 'booklet', title: 'Caja slim', text: 'Portada, interior y CD', box: 'slim', cover: true },
  { id: 'list', icon: 'tracks', title: 'Solo la lista', text: 'Una hoja de 120 × 120 mm y el CD', box: 'slim', cover: false },
  { id: 'disc', icon: 'disc', title: 'Solo la pegatina', text: 'Un CD sin caja, en sobre o funda', box: 'none', cover: false },
];
const KINDS = [
  { id: 'mix', icon: 'shuffle', title: 'Recopilatorio', text: 'Canciones de varios artistas' },
  { id: 'album', icon: 'disc', title: 'Álbum', text: 'Un artista, un disco' },
];
const SOURCES = [
  { id: 'later', icon: 'pencil', title: 'Escribirlas', text: 'También se pueden pegar desde una lista' },
  { id: 'link', icon: 'link', title: 'De Spotify, Tidal, Deezer o YouTube', text: 'Con el enlace de una lista pública' },
  { id: 'mb', icon: 'search', title: 'De MusicBrainz', text: 'Un disco publicado, con duraciones y portada' },
  { id: 'audio', icon: 'folder', title: 'De archivos de audio', text: 'Con sus títulos y duraciones' },
];
const PICKS = ['header-list', 'b-suiza', 'jazz', 'rave', 'indie', 'vinyl', 'synthwave', 'x-gigante', 'f-sangre', 'hiphop90', 'cassette', 'c-bento'];

let dlg = null;

function choices(list, value, onPick) {
  const host = h('div', { class: 'wz-choices', role: 'radiogroup' });
  const paint = () => { for (const b of host.children) { const on = b.dataset.id === value; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } };
  host.append(...list.map((x) => {
    const b = h('button', { type: 'button', role: 'radio', class: 'wz-choice', 'data-id': x.id }, icon(x.icon, { size: 24 }), h('span', {}, h('b', { text: x.title }), h('small', { text: x.text })));
    b.addEventListener('click', () => { value = x.id; onPick(x.id); paint(); });
    return b;
  }));
  paint();
  return host;
}

export function openWizard() {
  dlg?.remove();
  const v = { kind: 'mix', format: 'jewel', discs: 1, artist: '', title: '', template: 'header-list', source: 'later' };
  let step = 0;
  const observer = thumbObserver(null);
  const body = h('div', { class: 'wz-body' });

  const steps = [
    ['Disco', () => [
      h('h3', { text: 'Tipo de disco' }), choices(KINDS, v.kind, (x) => { v.kind = x; }),
      h('div', { class: 'wz-fields' },
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Artista' }), textInput(v.artist, (x) => { v.artist = x; }, { placeholder: v.kind === 'mix' ? 'Varios artistas' : 'Artista de Ejemplo' })),
        h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Título' }), textInput(v.title, (x) => { v.title = x; }, { placeholder: 'Grandes Éxitos' }))),
    ]],
    ['Formato', () => {
      const n = h('output', { class: 'wz-n', text: String(v.discs) });
      const set = (d) => { v.discs = Math.max(1, Math.min(6, v.discs + d)); n.textContent = String(v.discs); note.hidden = v.discs < 2; };
      const note = h('small', { class: 'help', hidden: v.discs < 2, text: 'Se crea una colección: un proyecto por disco, todos con el mismo diseño. En «Proyecto» se pasa de uno a otro.' });
      return [h('h3', { text: 'Presentación' }), choices(FORMATS, v.format, (x) => { v.format = x; }),
        h('div', { class: 'field wz-discs' }, h('span', { class: 'field-label', text: 'Número de discos' }),
          h('div', { class: 'stepper' }, button('Uno menos', () => set(-1), { icon: 'minus', class: 'icon-only', 'aria-label': 'Quitar un disco' }), n, button('Uno más', () => set(1), { icon: 'plus', class: 'icon-only', 'aria-label': 'Añadir un disco' })), note)];
    }],
    ['Plantilla', () => {
      const grid = h('div', { class: 'wz-tpls', role: 'radiogroup' });
      const paint = () => { for (const b of grid.children) { const on = b.dataset.id === v.template; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } };
      grid.append(...PICKS.map((id) => {
        const tpl = getTemplate(id);
        const b = h('button', { type: 'button', role: 'radio', class: 'home-tpl', 'data-id': id }, thumbBox(id, tpl.defaults, observer), h('span', { text: tpl.name }));
        b.addEventListener('click', () => { v.template = id; paint(); });
        return b;
      }));
      paint();
      return [h('h3', { text: 'Plantilla inicial' }), grid, h('p', { class: 'help', text: `Hay ${TEMPLATES.length} plantillas disponibles. Se puede cambiar en cualquier momento sin perder datos.` })];
    }],
    ['Canciones', () => [h('h3', { text: 'Origen de las canciones' }), choices(SOURCES, v.source, (x) => { v.source = x; })]],
  ];

  const nav = h('ol', { class: 'wz-steps' });
  const back = button('Atrás', () => { step -= 1; paint(); }, { class: 'ghost' });
  const next = button('Siguiente', () => { step += 1; paint(); });
  const create = button('Crear proyecto', () => finish(), { class: 'primary' });

  function paint() {
    nav.replaceChildren(...steps.map(([name], i) => {
      const b = h('button', { type: 'button', class: `ghost${i === step ? ' on' : ''}`, 'aria-current': i === step ? 'step' : null }, h('i', { text: String(i + 1) }), h('span', { text: name }));
      b.addEventListener('click', () => { step = i; paint(); });
      return h('li', {}, b);
    }));
    body.replaceChildren(...steps[step][1]());
    body.scrollTop = 0;
    back.style.visibility = step ? '' : 'hidden';
    next.hidden = step === steps.length - 1;
  }

  async function finish() {
    const f = FORMATS.find((x) => x.id === v.format);
    const set = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const make = (n) => {
      const s = defaultState();
      Object.assign(s.disc, { artist: v.artist.trim(), title: v.title.trim(), discNumber: v.discs > 1 ? String(n) : '' });
      if (v.discs > 1) s.collection = { id: set, name: v.title.trim(), discs: v.discs };
      s.box = f.box;
      s.booklet.enabled = f.cover;
      s.templateId = v.template;
      s.styles[v.template] = { ...getTemplate(v.template).defaults };
      return s;
    };
    const tool = v.source === 'later' ? 'project' : 'tracks';
    if (homeActions().create(make(1), tool) === false) return;
    for (let n = 2; n <= v.discs; n += 1) { const s = make(n); await saveNewProject(s, projectName(s)); }
    dlg.close();
    if (v.format === 'disc') homeActions().go('label');
    if (v.discs > 1) toast(`${v.discs} proyectos creados. El disco 1 está abierto; los demás se abren desde «Proyecto».`, 'ok', 7000);
    const { startImport } = await import('./panels/tracks.js');
    if (v.source !== 'later') startImport(v.source);
  }

  const close = button('✕', () => dlg.close(), { class: 'icon ghost', title: 'Cerrar' });
  dlg = h('dialog', { class: 'wizard', 'aria-labelledby': 'wz-title' },
    h('header', {}, h('h2', { id: 'wz-title', text: 'Proyecto nuevo' }), close), nav, body,
    h('footer', { class: 'dialog-actions' }, back, h('span', { class: 'spacer' }), next, create));
  dlg.addEventListener('close', () => { observer.disconnect(); dlg.remove(); });
  document.body.appendChild(dlg);
  paint();
  dlg.showModal();
}
