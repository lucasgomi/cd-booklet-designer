// Caja y librito (herramienta «Proyecto») y portada (herramienta «Imágenes»).
import { cropper } from './cropper.js';
import { store, commit, addAsset } from '../store.js';
import { h, section, propSection, row, button, toggle, select, colorInput, textInput, numberInput, pickImages, imageSize, toast } from '../ui.js';
import { newId } from '../../shared/tracklist.js';
import { currentStyle } from '../../shared/model.js';
import { palette } from '../../shared/templates/kit.js';
import { withCustomFont } from '../../shared/fonts.js';
import { PAGE_COUNTS, isMultipage, listPage } from '../../shared/pages.js';
import { COVER_DESIGNS } from '../../shared/templates/covers.js';
import { renderSheet, mountSheet } from '../../shared/render.js';
import { stateWith } from '../thumbs.js';
import { fontButton } from '../fontpicker.js';

export const BOXES = [
  { value: 'jewel', label: 'Caja normal (con trasera y lomos)' },
  { value: 'slim', label: 'Caja fina (slim)' },
  { value: 'none', label: 'Sin caja: sobre o funda' },
];

export function bookletSection() {
  const { state } = store;
  const b = state.booklet;
  const re = { rebuild: 'booklet' };
  const multi = isMultipage(state);
  return section('Caja y librito',
    row('Caja', select(state.box || 'jewel', BOXES, (v) => commit((s) => { s.box = v; }, re))),
    h('div', { class: 'field' }, toggle(b.enabled, (v) => commit((s) => { s.booklet.enabled = v; }, re), 'Librito con portada')),
    b.enabled ? row('Páginas', select(String(b.pages || 0), [
      { value: '0', label: 'Una hoja: portada + lista (240 × 120 mm)' },
      ...PAGE_COUNTS.map((n) => ({ value: String(n), label: `${n} páginas (${n / 4} ${n / 4 === 1 ? 'hoja' : 'hojas'} a doble cara)` }))],
    (v) => commit((s) => { s.booklet.pages = Number(v); s.booklet.listPage = Math.min(Number(v) || 2, s.booklet.listPage || 2); }, re)),
    { help: multi ? 'Se imprime a doble cara y se grapa por el centro. Las páginas libres se rellenan con textos, fotos y formas.' : 'Se imprime por una cara y se dobla por la mitad.' })
      : h('p', { class: 'help', text: 'Sin librito se imprime sólo la lista (120 × 120 mm).' }),
    multi ? row('Página de la lista', select(String(listPage(state)), Array.from({ length: b.pages - 1 }, (_, i) => ({ value: String(i + 2), label: `Página ${i + 2}${i + 2 === b.pages ? ' (contraportada)' : ''}` })),
      (v) => commit((s) => { s.booklet.listPage = Number(v); }, re)), { half: true }) : null,
    multi ? row('Páginas libres', colorInput(b.pageColor || '#ffffff', (v) => commit((s) => { s.booklet.pageColor = v; }, { key: 'booklet.pageColor' })), { half: true }) : null,
    b.enabled && !multi ? row('Lado de la portada', select(b.coverSide, [
      { value: 'right', label: 'Derecha (portada delante al doblar)' },
      { value: 'left', label: 'Izquierda' }], (v) => commit((s) => { s.booklet.coverSide = v; }, re))) : null);
}

/** Los diseños de portada, pintados con los datos del proyecto. */
let coverObs = null;
function coverDesigns() {
  const { state, assets } = store;
  const now = COVER_DESIGNS.some((c) => c.id === state.booklet.coverDesign) ? state.booklet.coverDesign : '';
  coverObs?.disconnect();
  const obs = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    obs.unobserve(e.target);
    const inner = h('div', { class: 'thumb-inner', style: { transform: `scale(${e.target.clientWidth / ((120 * 96) / 25.4)})` } });
    e.target.replaceChildren(inner);
    const s = stateWith(state.templateId, currentStyle(state), { booklet: true });
    s.booklet = { ...s.booklet, coverMode: 'design', coverDesign: e.target.dataset.design };
    mountSheet(inner, renderSheet(s, assets, { editor: false, face: 'cover' }));
    e.target.classList.add('ready');
  }), { rootMargin: '200px' });
  coverObs = obs;
  // «legacy» sólo existe en proyectos antiguos: es su portada de siempre.
  const first = { id: state.booklet.coverDesign === 'legacy' ? 'legacy' : '', name: 'De la plantilla' };
  return h('div', { class: 'cover-designs', role: 'group', 'aria-label': 'Diseño de la portada' }, ...[first, ...COVER_DESIGNS].map((c) => {
    const box = h('span', { class: 'thumb-box', 'data-design': c.id });
    obs.observe(box);
    const on = c === first ? !now : now === c.id;
    return h('button', { type: 'button', class: `cover-design${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick: () => commit((s) => { s.booklet.coverDesign = c.id; }, { rebuild: 'images' }) }, box, h('span', { text: c.name }));
  }));
}

/** Portada: la de la plantilla o una imagen tuya. */
const COVER_SLOT = { w: 120, h: 120, radius: '0px' };
export function coverSection() {
  const { state, assets } = store;
  const b = state.booklet;
  const re = { rebuild: 'images' };
  if (!b.enabled) {
    return section('Portada', h('p', { class: 'help', text: 'Este proyecto no lleva portada.' }),
      button('Añadir portada', () => commit((s) => { s.booklet.enabled = true; }, { rebuild: true }), { icon: 'plus' }));
  }
  // Sólo se encuadra si la portada es tu imagen.
  const own = assets[state.images.cover] && (b.coverMode || 'auto') !== 'design';
  const crop = own ? cropper(state.images.cover, { slot: COVER_SLOT }) : null;
  return section('Portada',
    row('Qué se ve', select(b.coverMode || 'auto', [
      { value: 'auto', label: 'Tu imagen si la subes; si no, la del diseño' },
      { value: 'design', label: 'La diseñada' },
      { value: 'image', label: 'Tu imagen' },
    ], (v) => commit((s) => { s.booklet.coverMode = v; }, re))),
    crop,
    h('div', { class: 'image-pick' },
      crop ? null : h('div', { class: 'thumb square' }, assets[state.images.cover] ? h('img', { src: assets[state.images.cover], alt: 'Portada' }) : h('span', { class: 'muted', text: '120 × 120 mm' })),
      h('div', { class: `toolbar${crop ? '' : ' col'}` },
        button(state.images.cover ? 'Cambiar portada…' : 'Subir portada…', async () => {
          const [f] = await pickImages();
          if (!f) return;
          const size = await imageSize(f.url);
          const id = newId('img');
          addAsset(id, f.url);
          commit((s) => { s.images.cover = id; }, re);
          if (size && Math.min(size.width, size.height) < 1000) {
            toast(`La portada mide ${size.width} × ${size.height} px: para 300 ppp lo ideal son 1417 × 1417 px. Puede verse pixelada.`, 'warn', 7000);
          } else if (size && Math.abs(size.width / size.height - 1) > 0.03) {
            toast('La portada no es cuadrada: elige aquí qué parte se ve.', 'info', 6000);
          }
        }, { icon: 'images' }),
        state.images.cover ? button('Quitar', () => commit((s) => { s.images.cover = null; }, re), { class: 'danger' }) : null)),
    own || b.coverMode === 'image' ? null : coverDesigns());
}

/** Propiedades de los lomos (inspector, con la trasera o los lomos a la vista). */
export function spineSections() {
  const { state } = store;
  const T = state.tray;
  const auto = palette(currentStyle(state));
  const set = (key, opts = {}) => (v) => commit((s) => { s.tray[key] = v; }, { key: `tray.${key}`, ...opts });
  const own = T.spineBg || T.spineInk;
  return [
    propSection('Contenido', [
      row('Texto de los lomos', textInput(T.spineText, set('spineText'), { placeholder: 'Artista · Título' }), { wide: true, help: 'Vacío: el artista y el título. Admite {artista}, {titulo}, {disco} y {fecha}.' })], { icon: 'text', open: true, id: 'spine.text' }),
    propSection('Tipografía', [
      row('Letra', fontButton(T.spineFont || currentStyle(state).titleFont || 'Montserrat', (f) => commit((s) => { s.tray.spineFont = f; s.customFonts = withCustomFont(s.customFonts, f); }, { rebuild: 'booklet' })), { wide: true }),
      row('Tamaño', numberInput(T.spineSize || 7, { min: 4, max: 14, step: 0.5, unit: 'pt' }, set('spineSize')), { wide: true })], { icon: 'fonts', open: true, id: 'spine.font' }),
    propSection('Color', [
      h('div', { class: 'field wide' }, toggle(!!own, (v) => commit((s) => { s.tray.spineBg = v ? auto.bg : ''; s.tray.spineInk = v ? auto.ink : ''; }, { rebuild: 'booklet' }), 'Colores propios para los lomos')),
      own ? row('Fondo', colorInput(T.spineBg || auto.bg, set('spineBg')), { wide: true }) : null,
      own ? row('Texto', colorInput(T.spineInk || auto.ink, set('spineInk')), { wide: true }) : null], { icon: 'palette', open: true, id: 'spine.color' }),
  ];
}
