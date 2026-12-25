// Espacio «Inicio»: crear, abrir, seguir con un proyecto reciente, volver a
// una versión anterior, plantillas destacadas, accesos a imprimir y grabar y
// elección del tema.
import { h, button, toast, prompt, toggle } from '../ui.js';
import { icon } from '../icons.js';
import { listProjects, listVersions, deleteProject, renameProject, duplicateProject } from '../library.js';
import { pendingRecoveries, forget } from '../autosave.js';
import { getPref, setPref } from '../prefs.js';
import { t, locale, tr } from '../i18n.js';
import { store } from '../store.js';
import { getTemplate } from '../../shared/templates/index.js';
import { thumbObserver, thumbBox } from '../thumbs.js';
import { useTemplate, recentTemplates } from '../panels/gallery.js';
import { openWizard } from '../wizard.js';
import { themePicker } from '../theme-picker.js';
import { artSlot } from '../art.js';
import { refreshWaves } from '../waves.js';

let actions = {};
export function initHome(a) { actions = a; }
export const homeActions = () => actions;

const FEATURED = ['header-list', 'jazz', 'b-suiza', 'rave', 'vinyl', 'indie', 'f-sangre', 'synthwave', 'carretera', 'b-editorial', 'movida', 'x-onda'];

function ago(at) {
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

function tool(name, title, fn, cls = '') {
  const b = h('button', { type: 'button', class: `icon ghost ${cls}`.trim(), title, 'aria-label': title }, icon(name, { size: 17 }));
  b.addEventListener('click', fn);
  return b;
}

function action(ic, title, text, fn, cls = '') {
  const b = h('button', { type: 'button', class: `home-action ${cls}`.trim() }, icon(ic, { size: 24 }), h('span', {}, h('b', { text: title }), h('small', { text })));
  b.addEventListener('click', fn);
  return b;
}

let observer = null;
export async function renderHome(root) {
  observer?.disconnect();
  const top = root.scrollTop;
  observer = thumbObserver(root);
  const recents = h('section', { class: 'home-recents', 'aria-labelledby': 'home-rec' });
  const recovery = h('div', { class: 'home-recovery' });

  const now = store.state.disc;
  const current = [now.artist, now.title].filter(Boolean).join(' · ') || t('app.untitled');
  const side = h('aside', { class: 'home-side' },
    h('div', { class: 'home-actions' },
      action('new', 'Proyecto nuevo', 'Con un asistente', openWizard, 'primary'),
      action('open', 'Abrir…', 'Un archivo .cdbook', actions.openFile),
      action('disc', 'Proyecto de ejemplo', 'Un disco completo para explorar la aplicación', actions.example)),
    h('div', { class: 'home-now' },
      h('h2', { text: 'Proyecto abierto' }),
      h('p', { text: current, 'data-raw': '' }),
      h('div', { class: 'home-now-links' },
        button('Continuar el diseño', () => actions.go('design'), { icon: 'brush' }),
        button('Imprimir', () => actions.go('print'), { icon: 'print' }),
        button('Grabar', () => actions.go('burn'), { icon: 'burn' }))),
    h('div', { class: 'home-theme' }, h('h2', { text: t('settings.theme') }), themePicker({ compact: true })),
    h('div', { class: 'home-foot' },
      toggle(getPref('showHome') !== false, (v) => setPref('showHome', v), 'Abrir siempre en Inicio'),
      h('small', { class: 'muted', text: 'Los proyectos recientes se guardan automáticamente en este equipo, sin subirlos a Internet. Para usar un proyecto en otro equipo, guárdalo como archivo.' })));

  const ids = [...new Set([...recentTemplates(), ...FEATURED])].filter((id) => getTemplate(id)?.id === id).slice(0, 12);
  const featured = h('section', { class: 'home-featured' },
    h('div', { class: 'sec-head' }, h('h2', { text: recentTemplates().length ? 'Plantillas' : 'Plantillas destacadas' }), button('Ver todas', () => actions.go('templates'), { class: 'link-btn' })),
    h('div', { class: 'home-tpls' }, ...ids.map((id) => {
      const tpl = getTemplate(id);
      const b = h('button', { type: 'button', class: 'home-tpl', title: `Usar «${tr(tpl.name)}» en el proyecto abierto` },
        thumbBox(id, { ...tpl.defaults, ...(store.state.styles[id] || {}) }, observer), h('span', { text: tpl.name }));
      b.addEventListener('click', () => { useTemplate(id); actions.go('design'); });
      return b;
    })));

  root.replaceChildren(side, h('div', { class: 'home-main' }, recovery, recents, featured));
  root.scrollTop = top;
  refreshWaves();
  await Promise.all([drawRecents(recents), drawRecovery(recovery)]);
}

async function drawRecovery(host) {
  const [rec] = await pendingRecoveries();
  if (!rec) { host.replaceChildren(); return; }
  const when = new Date(rec.at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
  host.replaceChildren(icon('history', { size: 20 }),
    h('span', {}, h('b', { text: 'Hay un trabajo sin guardar' }), h('small', { text: `${rec.name ? `«${rec.name}», ` : ''}del ${when}` })),
    button('Recuperar', async () => { if (await actions.recover(rec)) host.replaceChildren(); }, { class: 'primary' }),
    button('Descartar', async () => { await forget(rec.session); document.querySelector('.recover-bar')?.remove(); host.replaceChildren(); }));
}

async function drawRecents(host, filter = '') {
  const all = await listProjects();
  const items = all.filter((p) => !filter || `${p.name || ''} ${p.setName || ''}`.toLowerCase().includes(filter.toLowerCase()));
  const redraw = () => drawRecents(host, filter);
  const cards = items.map((p) => {
    const thumb = h('button', { type: 'button', class: 'home-thumb', title: `Abrir «${p.name}»` }, p.thumb ? h('img', { src: p.thumb, alt: '' }) : icon('disc', { size: 40 }));
    thumb.addEventListener('click', async () => { if ((await actions.openEntry(p)) !== false) actions.go('design'); });
    return h('article', { class: `home-card${p.id === store.projectId ? ' current' : ''}` }, thumb,
      h('div', { class: 'home-meta' }, h('b', { text: p.name || 'Sin título', 'data-raw': p.name ? '' : null }),
        h('small', { class: 'muted', text: `${p.id === store.projectId ? 'Abierto ahora · ' : ''}${ago(p.at)}${p.path ? '' : ' · sin archivo'}` }),
        p.set ? h('small', { class: 'home-set' }, icon('disc', { size: 13 }), h('span', { text: `${p.disc ? `Disco ${p.disc} de ${p.discs}` : 'Colección'}${p.setName ? ` · ${p.setName}` : ''}` })) : null),
      h('div', { class: 'home-tools' },
        tool('history', 'Versiones anteriores', () => drawVersions(host, p)),
        tool('copy', 'Duplicar', async () => { await duplicateProject(p.id); toast('Proyecto duplicado.', 'ok'); redraw(); }),
        tool('pencil', 'Renombrar', async () => {
          const name = await prompt('Renombrar proyecto', 'Nombre del proyecto en la lista:', p.name);
          if (name && name.trim()) { await renameProject(p.id, name.trim()); redraw(); }
        }),
        tool('x', 'Quitar de recientes', async () => {
          if (!confirm(`¿Quieres quitar «${p.name}» de los recientes? ${p.path ? 'El archivo .cdbook no se borra.' : 'El proyecto no está guardado en un archivo y se perderá.'}`)) return;
          await deleteProject(p.id);
          redraw();
        }, 'danger')));
  });
  const head = h('div', { class: 'sec-head' }, h('h1', { id: 'home-rec', text: 'Proyectos recientes' }));
  if (all.length > 6) {
    const search = h('input', { type: 'search', placeholder: 'Buscar proyecto…', value: filter, 'aria-label': 'Buscar proyecto' });
    search.addEventListener('input', async () => { await drawRecents(host, search.value); const s = host.querySelector('input[type=search]'); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); });
    head.appendChild(search);
  }
  host.replaceChildren(head, cards.length ? h('div', { class: 'home-grid' }, ...cards)
    : all.length ? h('p', { class: 'muted', text: 'Ningún proyecto coincide con la búsqueda.' })
      : h('div', { class: 'home-empty' }, artSlot('empty.projects', { fallback: icon('disc', { size: 72 }) }),
        h('div', {}, h('b', { text: 'No hay proyectos recientes' }), h('p', { class: 'muted', text: 'Los proyectos se guardan aquí automáticamente mientras trabajas en ellos.' }),
          button('Crear un proyecto', openWizard, { class: 'primary', icon: 'new' }))));
  refreshWaves();
}

async function drawVersions(host, p) {
  const versions = await listVersions(p.id);
  host.replaceChildren(
    h('div', { class: 'sec-head' }, h('h1', { text: `Versiones de «${p.name}»` }), button('Volver a recientes', () => drawRecents(host), { icon: 'undo' })),
    h('p', { class: 'help', text: 'Se guarda una versión cada 10 minutos de trabajo y cada vez que guardas el archivo (se conservan las 15 últimas). Al restaurar una versión, el proyecto actual sigue en la lista hasta que vuelvas a guardar.' }),
    versions.length ? h('div', { class: 'home-versions' }, ...versions.map((v) => h('div', { class: 'home-version' },
      h('div', { class: 'home-vthumb' }, v.thumb ? h('img', { src: v.thumb, alt: '' }) : icon('disc', { size: 24 })),
      h('div', { class: 'home-meta' }, h('b', { text: new Date(v.at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) }),
        h('small', { class: 'muted', text: v.note ? v.note : v.original ? 'Archivo original' : v.saved ? 'Al guardar el archivo' : 'Copia automática' })),
      button('Restaurar', async () => { if ((await actions.restore(p, v)) !== false) actions.go('design'); }, { class: 'small' }))))
      : h('p', { class: 'muted', text: 'Este proyecto no tiene versiones anteriores.' }));
  refreshWaves();
  host.firstChild.scrollIntoView({ block: 'nearest' });
}
