// Pantalla de inicio: proyectos recientes (con miniatura), crear, abrir,
// duplicar, renombrar, borrar y volver a una versión anterior.
import { h, button, toggle, toast, prompt } from './ui.js';
import { icon } from './icons.js';
import { listProjects, listVersions, deleteProject, renameProject, duplicateProject } from './library.js';
import { getPref, setPref } from './prefs.js';
import { t } from './i18n.js';

let dlg = null;

function ago(at) {
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * actions: { newProject(), openFile(), example(), openEntry(entry), restore(entry, version) }
 * Cada acción devuelve false si se canceló (el diálogo sigue abierto).
 */
export async function openHome(actions) {
  if (!dlg) {
    dlg = h('dialog', { class: 'home-dlg', 'aria-labelledby': 'home-title' });
    dlg.addEventListener('close', () => dlg.replaceChildren());
    document.body.appendChild(dlg);
  }
  const close = () => dlg.close();
  const run = (fn) => async () => { if ((await fn()) !== false) close(); };

  const head = h('div', { class: 'home-head' },
    h('img', { class: 'brand-logo', src: new URL('./brand/logo.svg', import.meta.url).href, alt: '' }),
    h('h2', { id: 'home-title', text: 'Disc Studio' }),
    h('span', { class: 'spacer' }),
    (() => { const b = h('button', { type: 'button', class: 'icon ghost', title: 'Cerrar', 'aria-label': 'Cerrar' }, icon('x', { size: 18 })); b.addEventListener('click', close); return b; })());
  const start = h('div', { class: 'home-start' },
    button(t('cmd.newProject'), run(actions.newProject), { icon: 'new', class: 'primary' }),
    button(t('cmd.open'), run(actions.openFile), { icon: 'open' }),
    button('Proyecto de ejemplo', run(actions.example), { icon: 'disc' }));
  const body = h('div', { class: 'home-body' });
  const foot = h('div', { class: 'home-foot' },
    toggle(getPref('showHome') !== false, (v) => setPref('showHome', v), 'Mostrar esta pantalla al empezar'),
    h('small', { class: 'muted', text: 'Los recientes se guardan solos en este equipo (en el navegador, sin subir nada). Para llevarte un proyecto, guárdalo como archivo .cdbook.' }));
  dlg.replaceChildren(head, start, body, foot);

  async function showList(filter = '') {
    const all = await listProjects();
    const items = all.filter((p) => !filter || (p.name || '').toLowerCase().includes(filter.toLowerCase()));
    const grid = h('div', { class: 'home-grid' });
    for (const p of items) {
      const open = run(() => actions.openEntry(p));
      const thumb = h('button', { type: 'button', class: 'home-thumb', title: `Abrir «${p.name}»` },
        p.thumb ? h('img', { src: p.thumb, alt: '' }) : icon('disc', { size: 40 }));
      thumb.addEventListener('click', open);
      const tools = h('div', { class: 'home-tools' },
        tool('copy', 'Duplicar', async () => { await duplicateProject(p.id); toast('Proyecto duplicado.', 'ok'); showList(filter); }),
        tool('pencil', 'Renombrar', async () => {
          const name = await prompt('Renombrar proyecto', 'Nombre en la lista de recientes:', p.name);
          if (name && name.trim()) { await renameProject(p.id, name.trim()); showList(filter); }
        }),
        tool('history', 'Versiones anteriores', () => showVersions(p)),
        tool('x', 'Quitar de recientes', async () => {
          if (!confirm(`¿Quitar «${p.name}» de los recientes? ${p.path ? 'El archivo .cdbook no se borra.' : 'No tiene archivo guardado: se perderá.'}`)) return;
          await deleteProject(p.id);
          showList(filter);
        }, 'danger'));
      grid.appendChild(h('div', { class: 'home-card' }, thumb,
        h('div', { class: 'home-meta' },
          h('b', { text: p.name || 'Sin título' }),
          h('small', { class: 'muted', text: `${p.tracks ? `${p.tracks} pistas · ` : ''}${ago(p.at)}${p.path ? '' : ' · sin archivo'}` })),
        tools));
    }
    const children = [];
    if (all.length > 6) {
      const search = h('input', { type: 'search', placeholder: 'Buscar proyecto…', value: filter, 'aria-label': 'Buscar proyecto' });
      search.addEventListener('input', () => showList(search.value).then(() => { const s = body.querySelector('input[type=search]'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }));
      children.push(h('div', { class: 'home-row' }, h('h3', { text: `Recientes · ${all.length}` }), search));
    } else {
      children.push(h('h3', { text: all.length ? 'Recientes' : 'Todavía no hay proyectos recientes' }));
    }
    children.push(items.length ? grid : h('p', { class: 'muted', text: all.length ? 'Ninguno coincide con la búsqueda.' : 'Cuando trabajes en un disco aparecerá aquí, con su miniatura, para seguir otro día.' }));
    body.replaceChildren(...children);
  }

  async function showVersions(p) {
    const versions = await listVersions(p.id);
    const back = button('Volver a recientes', () => showList(), { icon: 'undo', class: 'small' });
    const list = h('div', { class: 'home-versions' });
    for (const v of versions) {
      list.appendChild(h('div', { class: 'home-version' },
        h('div', { class: 'home-vthumb' }, v.thumb ? h('img', { src: v.thumb, alt: '' }) : icon('disc', { size: 24 })),
        h('div', { class: 'home-meta' },
          h('b', { text: new Date(v.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) }),
          h('small', { class: 'muted', text: v.saved ? 'Al guardar el archivo' : 'Copia automática' })),
        button('Restaurar', run(() => actions.restore(p, v)), { class: 'small' })));
    }
    body.replaceChildren(
      h('div', { class: 'home-row' }, back),
      h('h3', { text: `Versiones de «${p.name}»` }),
      h('p', { class: 'help', text: 'Se guarda una versión cada 10 minutos de trabajo y cada vez que guardas el archivo (las 15 últimas). Restaurar abre esa versión; lo de ahora sigue en la lista hasta que la guardes encima.' }),
      versions.length ? list : h('p', { class: 'muted', text: 'Todavía no hay versiones de este proyecto.' }));
  }

  await showList();
  if (!dlg.open) dlg.showModal();
}

function tool(name, title, fn, cls = '') {
  const b = h('button', { type: 'button', class: `icon ghost ${cls}`.trim(), title, 'aria-label': title }, icon(name, { size: 17 }));
  b.addEventListener('click', fn);
  return b;
}
