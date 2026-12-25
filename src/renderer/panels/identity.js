// «Colores de la portada» (herramienta «Colores»): saca los colores dominantes de
// la portada, la imagen de fondo o una foto, propone armonías y los reparte
// entre los colores de la plantilla y de la pegatina. Comprueba el contraste
// del texto sobre el fondo (WCAG). Todo se calcula en el equipo.
import { tr } from '../i18n.js';
import { store, commit } from '../store.js';
import { h, section, button, toggle, toast } from '../ui.js';
import { getTemplate } from '../../shared/templates/index.js';
import { currentStyle } from '../../shared/model.js';
import { extractPalette, harmonies, paletteRoles, styleFromRoles, contrastRatio, contrastLevel, roleForKey, backgroundFor } from '../../shared/palette.js';
import { settleText } from '../../shared/text-on.js';

const cache = new Map(); // id de imagen -> colores
let source = null;       // 'cover' | 'background' | id de foto
let variant = 'imagen';
let withLabel = true;

function sources() {
  const im = store.state.images;
  const list = [];
  if (im.cover) list.push({ id: 'cover', asset: im.cover, label: 'Portada' });
  if (im.background) list.push({ id: 'background', asset: im.background, label: 'Imagen de fondo' });
  (im.photos || []).slice(0, 6).forEach((a, i) => list.push({ id: `photo${i}`, asset: a, label: `Foto ${i + 1}` }));
  return list;
}

/** Colores de una imagen, reducida a 96 px para que vaya rápido. */
function colorsOf(assetId) {
  if (cache.has(assetId)) return Promise.resolve(cache.get(assetId));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 96 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, c.width, c.height);
      const colors = extractPalette(g.getImageData(0, 0, c.width, c.height).data, { k: 6 });
      cache.set(assetId, colors);
      resolve(colors);
    };
    img.onerror = () => resolve([]);
    img.src = store.assets[assetId];
  });
}

function variants(colors) {
  if (!colors.length) return [];
  const hexes = colors.map((c) => c.hex);
  const vivid = [...hexes].sort((a, b) => {
    const s = (x) => { const m = Math.max(...[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16))); const n = Math.min(...[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16))); return m - n; };
    return s(b) - s(a);
  })[0];
  const hm = harmonies(vivid);
  return [
    { id: 'imagen', label: 'De la imagen', colors: hexes },
    { id: 'complementaria', label: 'Complementaria', colors: [hexes[0], ...hm.complementaria.slice(1)] },
    { id: 'analoga', label: 'Análoga', colors: [hexes[0], ...hm.analoga] },
    { id: 'monocroma', label: 'Monocroma', colors: [hm.monocroma[4], ...hm.monocroma.slice(0, 4)] },
    { id: 'triada', label: 'Tríada', colors: [hm.triada[3], ...hm.triada.slice(0, 3)] },
    { id: 'oscura', label: 'Oscura', colors: [hm.monocroma[0], hexes[0], vivid, ...hexes.slice(1)] },
  ];
}

const ratioText = (r) => `${r.toFixed(1).replace('.', ',')}:1 ${contrastLevel(r)}`;

function swatchRow(v, roles, selected, onPick) {
  const r = contrastRatio(roles.text, roles.bg);
  const el = h('button', { type: 'button', class: `pal-row${selected ? ' on' : ''}`, 'aria-pressed': String(selected) },
    h('span', { class: 'pal-name', text: v.label }),
    h('span', { class: 'pal-sw' }, ...['bg', 'text', 'accent', 'accent2', 'muted'].map((k) => h('i', { style: { background: roles[k] }, title: `${k}: ${roles[k]}` }))),
    h('span', { class: 'pal-demo', style: { background: roles.bg, color: roles.text, borderColor: roles.accent } }, 'Aa', h('b', { style: { color: roles.accent }, text: '01' })),
    h('small', { class: `pal-ratio${r < 4.5 ? ' bad' : ''}`, text: `${r.toFixed(1).replace('.', ',')}:1`, title: ratioText(r), 'aria-label': `Contraste ${ratioText(r)}` }));
  el.addEventListener('click', onPick);
  return el;
}

/** Contraste de cada texto de la plantilla actual sobre el fondo en el que va. */
function contrastReport() {
  const tpl = getTemplate(store.state.templateId);
  const st = currentStyle(store.state);
  const items = (tpl.controls || []).flatMap((s) => s.items || []).filter((c) => c.type === 'color');
  const keys = items.map((c) => c.key);
  const label = (k) => items.find((c) => c.key === k)?.label || k;
  const rows = [];
  for (const c of items) {
    if (roleForKey(c.key) !== 'text') continue;
    const bgKey = backgroundFor(c.key, keys);
    if (!bgKey || !st[c.key] || !st[bgKey]) continue;
    const r = contrastRatio(st[c.key], st[bgKey]);
    if (r < 4.5) rows.push(`«${tr(c.label)}» sobre «${tr(label(bgKey))}»: ${ratioText(r)}`);
  }
  return rows;
}

function applyRoles(roles) {
  const tpl = getTemplate(store.state.templateId);
  commit((s) => {
    s.styles[s.templateId] = settleText(tpl.id, { ...currentStyle(s), ...styleFromRoles(tpl.controls, roles) });
    if (withLabel && s.label) {
      const l = s.label;
      l.color = roles.bg;
      l.color2 = roles.accent;
      if (l.frame) { l.frame.color = roles.bg; l.frame.lineColor = roles.accent; l.frame.innerColor = roles.bg; }
      if (['color', 'gradient', 'rays', 'rings'].includes(l.background)) {
        for (const t of l.texts || []) t.color = roles.text;
        if (l.list) l.list.color = roles.text;
      }
    }
  }, { rebuild: true });
  toast(withLabel ? 'Colores aplicados al libreto y a la pegatina (Ctrl+Z para deshacer).' : 'Colores aplicados al libreto (Ctrl+Z para deshacer).', 'ok', 5000);
}

export function identitySection(rerender) {
  const list = sources();
  const body = [];
  body.push(h('p', { class: 'help', text: 'Extrae los colores de la portada, la imagen de fondo o una foto y los distribuye entre el fondo, el texto y los acentos de la plantilla y la pegatina. La imagen se procesa en tu equipo.' }));
  if (!list.length) {
    body.push(h('p', { class: 'muted', text: 'Añade una portada o una imagen de fondo en «Imágenes» para extraer sus colores.' }));
  } else {
    if (!list.some((x) => x.id === source)) source = list[0].id;
    const cur = list.find((x) => x.id === source);
    body.push(h('div', { class: 'seg pal-src', role: 'radiogroup', 'aria-label': 'Imagen de origen de los colores' }, ...list.map((x) => {
      const input = h('input', { type: 'radio', name: 'pal-src', checked: x.id === source });
      input.addEventListener('change', () => { source = x.id; rerender(); });
      return h('label', { class: 'seg-opt' }, input, h('span', { text: x.label }));
    })));
    const colors = cache.get(cur.asset);
    if (!colors) {
      body.push(h('p', { class: 'muted', text: 'Extrayendo colores…' }));
      colorsOf(cur.asset).then(rerender);
    } else if (!colors.length) {
      body.push(h('p', { class: 'muted', text: 'No se han podido leer los colores de esta imagen.' }));
    } else {
      body.push(h('div', { class: 'pal-found' }, ...colors.map((c) => h('i', { style: { background: c.hex, flexGrow: String(Math.max(0.4, c.weight * 10)) }, title: `${c.hex} · ${Math.round(c.weight * 100)} %` }))));
      const vs = variants(colors);
      if (!vs.some((v) => v.id === variant)) variant = vs[0].id;
      const roleList = vs.map((v) => ({ v, roles: paletteRoles(v.colors) }));
      body.push(h('div', { class: 'pal-list' }, ...roleList.map(({ v, roles }) => swatchRow(v, roles, v.id === variant, () => { variant = v.id; rerender(); }))));
      const chosen = roleList.find((x) => x.v.id === variant).roles;
      body.push(h('div', { class: 'field' }, toggle(withLabel, (x) => { withLabel = x; }, 'Aplicar también a la pegatina del CD')));
      body.push(h('div', { class: 'toolbar' }, button('Aplicar estos colores', () => applyRoles(chosen), { class: 'primary', icon: 'palette' })));
    }
  }
  const report = contrastReport();
  body.push(h('div', { class: 'pal-check' },
    h('b', { text: 'Contraste del diseño actual' }),
    report.length
      ? h('ul', { class: 'help list' }, ...report.map((r) => h('li', { class: 'bad-text', text: r })))
      : h('p', { class: 'help', text: 'Los textos tienen contraste suficiente con su fondo (4,5:1 o más, nivel AA).' })));
  return section('Colores de la portada', ...body);
}
