// Herramienta «Imágenes»: portada, fondo, fotos y stickers PNG.
import { currentStyle } from '../../shared/model.js';
import { store, commit, addAsset } from '../store.js';
import { h, section, propSection, row, button, toggle, numberInput, opacityInput, pickImages, imageSize, toast } from '../ui.js';
import { newId } from '../../shared/tracklist.js';
import { getTemplate } from '../../shared/templates/index.js';
import { coverSection } from './booklet.js';
import { cropper } from './cropper.js';
import { lookButton } from '../photo-looks.js';

let selectedSticker = null;
export const getSelectedSticker = () => selectedSticker;
export function setSelectedSticker(id) { selectedSticker = id; }

function thumb(url) {
  return h('div', { class: 'thumb' }, url ? h('img', { src: url }) : h('span', { class: 'muted', text: 'Sin imagen' }));
}

export async function addStickers() {
  const files = await pickImages({ multiple: true, accept: 'image/png,image/webp,image/gif,image/*' });
  await addStickerFiles(files);
}

/** files: [{ name, url }] con data URLs. */
export async function addStickerFiles(files) {
  if (!files.length) return;
  const added = [];
  for (const f of files) {
    const id = newId('img');
    addAsset(id, f.url);
    const size = await imageSize(f.url);
    const ratio = size ? size.height / size.width : 1;
    const w = Math.min(30, 30 / Math.max(ratio, 1));
    added.push({ id: newId('st'), asset: id, name: f.name, x: 60 + added.length * 6, y: 40 + added.length * 6, w, rot: 0, shadow: true, flip: false, opacity: 1 });
  }
  commit((s) => { s.images.stickers.push(...added); }, { rebuild: 'images' });
  selectedSticker = added[added.length - 1].id;
  commit(() => {}, { rebuild: 'images' });
  document.dispatchEvent(new CustomEvent('cdb-added'));
  toast('Arrastra el sticker en la vista previa. Las esquinas cambian el tamaño y el control circular lo gira.', 'info', 5000);
}

const stickerAt = (id) => store.state.images.stickers.findIndex((x) => x.id === id);
/** Cambia el orden de un sticker: dir 1 hacia delante, -1 hacia atrás. */
export function moveSticker(id, dir) {
  const i = stickerAt(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= store.state.images.stickers.length) return;
  commit((s) => { const a = s.images.stickers; [a[i], a[j]] = [a[j], a[i]]; }, { rebuild: 'images' });
}
export function duplicateSticker(id) {
  const i = stickerAt(id);
  if (i < 0) return;
  const st = store.state.images.stickers[i];
  const copy = { ...st, id: newId('st'), x: st.x + 5, y: st.y + 5 };
  selectedSticker = copy.id;
  commit((s) => { s.images.stickers.splice(i + 1, 0, copy); }, { rebuild: 'images' });
}
export function removeSticker(id) {
  const i = stickerAt(id);
  if (i < 0) return;
  if (selectedSticker === id) selectedSticker = null;
  commit((s) => { s.images.stickers.splice(i, 1); }, { rebuild: 'images' });
}

function stickerCard(st, i) {
  const selected = selectedSticker === st.id;
  const card = h('div', { class: `sticker-card${selected ? ' selected' : ''}` },
    h('div', { class: 'sticker-head' },
      thumb(store.assets[st.asset]),
      h('div', { class: 'sticker-name' }, h('b', { text: st.name || `Sticker ${i + 1}` }), h('small', { class: 'muted', text: `${st.w.toFixed(1)} mm · ${Math.round(st.rot)}°` })),
      button('↑', () => moveSticker(st.id, 1), { class: 'icon', title: 'Traer hacia delante' }),
      button('↓', () => moveSticker(st.id, -1), { class: 'icon', title: 'Enviar hacia atrás' }),
      button('⧉', () => duplicateSticker(st.id), { class: 'icon', title: 'Duplicar' }),
      button('✕', () => removeSticker(st.id), { class: 'icon danger', title: 'Quitar' })));
  card.addEventListener('click', (e) => {
    if (e.target.closest('button, input, label')) return;
    selectedSticker = st.id;
    commit(() => {}, { rebuild: 'images' });
  });
  return card;
}

/** Propiedades del sticker elegido (inspector); null si no hay ninguno. */
export function stickerSections() {
  const i = store.state.images.stickers.findIndex((x) => x.id === selectedSticker);
  if (i < 0) return null;
  const st = store.state.images.stickers[i];
  const set = (key, opts = {}) => (v) => commit((s) => { s.images.stickers[i][key] = v; }, { key: `st.${st.id}.${key}`, ...opts });
  return {
    title: st.name || `Sticker ${i + 1}`,
    icon: 'sticker',
    sections: [
      propSection('Posición y tamaño', [
        row('X', numberInput(+st.x.toFixed(1), { min: -20, max: 260, step: 0.5, unit: 'mm' }, set('x')), { half: true }),
        row('Y', numberInput(+st.y.toFixed(1), { min: -20, max: 140, step: 0.5, unit: 'mm' }, set('y')), { half: true }),
        row('Ancho', numberInput(+st.w.toFixed(1), { min: 2, max: 240, step: 0.5, unit: 'mm' }, set('w')), { half: true }),
        row('Giro', numberInput(Math.round(st.rot), { min: -180, max: 180, step: 1, unit: '°' }, set('rot')), { half: true }),
        h('div', { class: 'field wide' }, toggle(st.flip, set('flip'), 'Voltear en horizontal'), lookButton(st.asset))], { icon: 'fit', open: true, id: 'st.pos' }),
      propSection('Opacidad', [row('Opacidad', opacityInput(st.opacity ?? 1, set('opacity')), { wide: true })], { icon: 'eye', open: true, id: 'st.op' }),
      propSection('Efectos', [
        h('div', { class: 'field wide' }, toggle(st.shadow, set('shadow', { rebuild: 'images' }), 'Sombra')),
        st.shadow ? row('Desenfoque', numberInput(st.shadowBlur ?? 1.2, { min: 0, max: 6, step: 0.1, unit: 'mm' }, set('shadowBlur')), { wide: true }) : null,
        st.shadow ? row('Intensidad', opacityInput(st.shadowOpacity ?? 0.35, set('shadowOpacity')), { wide: true }) : null], { icon: 'sun', open: true, id: 'st.fx' })],
    actions: h('div', { class: 'insp-actions' }, button('Quitar sticker', () => removeSticker(st.id), { icon: 'x', class: 'small danger' })),
  };
}

export function renderImagesPanel(root) {
  const { state, assets } = store;
  const bg = state.images.background;
  const crop = bg ? cropper(bg) : null;
  const name = getTemplate(state.templateId).name;
  const off = bg && !crop && currentStyle(state).useBgImage === false; // la plantilla la tiene como opción
  root.replaceChildren(coverSection());
  root.appendChild(section('Imagen de fondo',
    h('p', { class: 'help', text: crop ? 'Arrastra la foto para encuadrarla. La parte atenuada queda fuera.'
      : off ? `«${name}» admite esta foto, pero la opción está desactivada.`
        : bg ? `«${name}» no muestra esta imagen. Aparecerá en las plantillas con foto.` : 'Se muestra en las plantillas con foto. Después de subirla podrás encuadrarla.' }),
    off ? h('div', { class: 'toolbar' }, button('Mostrar la foto en esta plantilla', () => commit((s) => { s.styles[s.templateId] = { ...currentStyle(s), useBgImage: true }; }, { rebuild: true }), { icon: 'images', class: 'primary' })) : null,
    crop,
    h('div', { class: 'image-pick' }, crop ? null : thumb(assets[bg]),
      h('div', { class: `toolbar${crop ? '' : ' col'}` },
        button(bg ? 'Cambiar imagen…' : 'Subir imagen…', async () => {
          const [f] = await pickImages();
          if (!f) return;
          const id = newId('img');
          addAsset(id, f.url);
          commit((s) => { s.images.background = id; }, { rebuild: 'images' });
        }),
        bg ? button('Quitar', () => commit((s) => { s.images.background = null; }, { rebuild: 'images' }), { class: 'danger' }) : null))));

  root.appendChild(photosSection());

  root.appendChild(section('Stickers (PNG con transparencia)',
    h('p', { class: 'help', text: `Arrastra un sticker para moverlo; usa la esquina inferior derecha para cambiar su tamaño y el control circular para girarlo.${matchMedia('(pointer: coarse)').matches ? '' : ' Supr borra el seleccionado y las flechas lo mueven 0,5 mm (con Mayús, 5 mm).'}` }),
    h('div', { class: 'toolbar' }, button('Añadir stickers…', addStickers, { icon: 'plus' })),
    ...state.images.stickers.map((st, i) => stickerCard(st, i)).reverse()));
}

/** Fotos de los collages: las usan las plantillas de la categoría «Collage». */
let chosenPhoto = null; // foto del collage que se está encuadrando
function photosSection() {
  const { state, assets } = store;
  const photos = state.images.photos || [];
  if (!photos.includes(chosenPhoto)) chosenPhoto = null;
  const crop = chosenPhoto ? cropper(chosenPhoto) : null;
  const add = async () => {
    const files = await pickImages({ multiple: true });
    if (!files.length) return;
    const ids = files.map((f) => { const id = newId('img'); addAsset(id, f.url); return id; });
    commit((s) => { s.images.photos = [...(s.images.photos || []), ...ids]; }, { rebuild: 'images' });
    toast(`${ids.length} foto${ids.length === 1 ? '' : 's'} añadida${ids.length === 1 ? '' : 's'}. Elige una plantilla de «Collage» para mostrarlas.`, 'ok', 5000);
  };
  const pick = (id) => { chosenPhoto = chosenPhoto === id ? null : id; commit(() => {}, { rebuild: 'images' }); };
  const grid = h('div', { class: 'photo-grid' }, ...photos.map((id, i) => h('div', { class: `photo-tile${id === chosenPhoto ? ' on' : ''}`, 'data-i': i },
    h('img', { src: assets[id] || '', alt: `Foto ${i + 1}` }),
    h('span', { class: 'photo-n', text: String(i + 1) }),
    button('Encuadrar', () => pick(id), { class: 'icon small ghost icon-only photo-crop', icon: 'crop', title: `Encuadrar la foto ${i + 1}` }),
    button('✕', () => commit((s) => { s.images.photos.splice(i, 1); }, { rebuild: 'images' }), { class: 'icon small photo-x', title: 'Quitar foto' }))));
  if (window.Sortable && photos.length > 1) {
    window.Sortable.create(grid, {
      animation: 140, delayOnTouchOnly: true, delay: 120, filter: '.photo-x, .photo-crop', preventOnFilter: false,
      onEnd: (e) => {
        if (e.oldIndex === e.newIndex) return;
        commit((s) => { const [m] = s.images.photos.splice(e.oldIndex, 1); s.images.photos.splice(e.newIndex, 0, m); }, { rebuild: 'images' });
      },
    });
  }
  return section('Fotos para collages',
    h('p', { class: 'help', text: 'Las plantillas de «Collage» distribuyen las fotos automáticamente; en «Propiedades» se elige cuántas se muestran y cómo. Arrastra para cambiar el orden y toca el icono de encuadre de una foto para ajustarla.' }),
    photos.length ? grid : h('div', { class: 'empty', text: 'No hay fotos. Añade varias para usarlas en los collages.' }),
    crop || (chosenPhoto ? h('p', { class: 'help', text: 'La plantilla actual no muestra esa foto.' }) : null),
    h('div', { class: 'toolbar' },
      button('Añadir fotos…', add, { icon: 'images' }),
      photos.length ? button('Quitar todas', () => commit((s) => { s.images.photos = []; }, { rebuild: 'images' }), { class: 'danger' }) : null));
}
