// Pestaña «Librito»: portada, montaje 240 × 120 y exportación.
import { getPref } from '../prefs.js';
import { store, commit, addAsset } from '../store.js';
import { h, section, row, button, toggle, select, colorInput, pickImages, imageSize, toast } from '../ui.js';
import { newId } from '../../shared/tracklist.js';
import { renderTray, TRAY } from '../../shared/tray.js';
import { mountSheet } from '../../shared/render.js';
import { PAGE_COUNTS, isMultipage, listPage } from '../../shared/pages.js';

export function renderBookletPanel(root, { exportPdf, exportPng, exportTray, exportSvg }) {
  const { state, assets } = store;
  const b = state.booklet;
  root.replaceChildren();
  root.appendChild(section('Modo librito',
    h('div', { class: 'field' }, toggle(b.enabled, (v) => commit((s) => { s.booklet.enabled = v; }, { rebuild: 'booklet' }), 'Librito: portada + lista (y más páginas si quieres)')),
    h('p', { class: 'help', text: isMultipage(state)
      ? `${b.pages} páginas: ${b.pages / 4} ${b.pages === 4 ? 'hoja' : 'hojas'} A4 a doble cara que se doblan juntas y se grapan por el centro.`
      : b.enabled
      ? 'La hoja se imprime por una cara y se dobla por la mitad con lo impreso hacia fuera.'
      : 'Sin modo librito se imprime sólo la lista (120 × 120 mm).' }),
    b.enabled ? row('Páginas', select(String(b.pages || 0), [
      { value: '0', label: 'Una hoja: portada + lista (240 × 120 mm)' },
      ...PAGE_COUNTS.map((n) => ({ value: String(n), label: `${n} páginas (${n / 4} ${n / 4 === 1 ? 'hoja' : 'hojas'} a doble cara)` }))],
    (v) => commit((s) => { s.booklet.pages = Number(v); s.booklet.listPage = Math.min(Number(v) || 2, s.booklet.listPage || 2); }, { rebuild: 'booklet' })),
    { help: isMultipage(state) ? 'Encima de la vista previa eliges qué páginas ver. Las páginas libres se rellenan en «Capas» (textos, fotos, formas…).' : 'Con 4 páginas o más el librito se imprime a doble cara y se grapa por el centro.' }) : null,
    isMultipage(state) ? row('Página de la lista', select(String(listPage(state)), Array.from({ length: b.pages - 1 }, (_, i) => ({ value: String(i + 2), label: `Página ${i + 2}${i + 2 === b.pages ? ' (contraportada)' : ''}` })),
      (v) => commit((s) => { s.booklet.listPage = Number(v); }, { rebuild: 'booklet' })), { half: true }) : null,
    isMultipage(state) ? row('Fondo de las páginas libres', colorInput(b.pageColor || '#ffffff', (v) => commit((s) => { s.booklet.pageColor = v; }, { key: 'booklet.pageColor' })), { half: true }) : null,
    b.enabled && !isMultipage(state) ? row('Lado de la portada', select(b.coverSide, [
      { value: 'right', label: 'Derecha (portada delante al doblar)' },
      { value: 'left', label: 'Izquierda' }], (v) => commit((s) => { s.booklet.coverSide = v; }, { rebuild: 'booklet' }))) : null,
    b.enabled ? row('Portada', select(b.coverMode || 'auto', [
      { value: 'auto', label: 'Automática: tu imagen si la subes; si no, la del diseño' },
      { value: 'design', label: 'La que diseña la plantilla' },
      { value: 'image', label: 'Tu imagen' },
    ], (v) => commit((s) => { s.booklet.coverMode = v; }, { rebuild: 'booklet' })), { help: 'Cada plantilla trae su portada con sus colores y su letra; las de «Carátula + lista» la tienen diseñada a juego.' }) : null,
    b.enabled ? h('div', { class: 'image-pick' },
      h('div', { class: 'thumb square' }, assets[state.images.cover] ? h('img', { src: assets[state.images.cover] }) : h('span', { class: 'muted', text: 'Portada' })),
      h('div', { class: 'toolbar col' },
        button(state.images.cover ? 'Cambiar portada…' : 'Subir portada (120 × 120 mm)…', async () => {
          const [f] = await pickImages();
          if (!f) return;
          const size = await imageSize(f.url);
          const id = newId('img');
          addAsset(id, f.url);
          commit((s) => { s.images.cover = id; }, { rebuild: 'booklet' });
          if (size && Math.min(size.width, size.height) < 1000) {
            toast(`La portada mide ${size.width} × ${size.height} px: para 300 ppp lo ideal son 1417 × 1417 px. Puede verse pixelada.`, 'warn', 7000);
          } else if (size && Math.abs(size.width / size.height - 1) > 0.03) {
            toast('La portada no es cuadrada: se recortará por los lados para llenar 120 × 120 mm.', 'warn', 6000);
          }
        }),
        state.images.cover ? button('Quitar', () => commit((s) => { s.images.cover = null; }, { rebuild: 'booklet' }), { class: 'danger' }) : null)) : null));

  const multi = isMultipage(state);
  root.appendChild(section('Exportar e imprimir',
    h('div', { class: 'print-box' },
      h('b', { text: '⚠ Imprimir al 100 % / tamaño real' }),
      h('p', { text: 'En el diálogo de impresión elige «Tamaño real» o «Escala 100 %». Nunca «Ajustar a la página»: el librito saldría más pequeño y no encajaría en la caja. Comprueba con una regla que la barra de control del PDF mide 50 mm.' })),
    h('div', { class: 'toolbar' },
      button('Exportar PDF (A4 apaisado)…', exportPdf, { class: 'primary' }),
      button(`Exportar PNG (${getPref('dpi')} ppp)…`, () => exportPng('png')),
      button(`Exportar JPEG (${getPref('dpi')} ppp)…`, () => exportPng('jpg')),
      button('Exportar SVG…', () => exportSvg())),
    h('ul', { class: 'help list' },
      multi
        ? h('li', { text: `PDF: ${b.pages / 2} caras A4 ya montadas (imposición). Imprímelas a doble cara girando por el lado corto, recorta las ${b.pages / 4} hojas por las marcas, dóblalas juntas y grápalas por el pliegue. En cada cara pone qué hoja es y qué lado.` })
        : h('li', { text: 'PDF: hoja A4 apaisada a tamaño real con marcas de corte en las esquinas' + (b.enabled ? ' y marca de doblez en el centro.' : '.') }),
      multi
        ? h('li', { text: 'PNG, JPEG y SVG: el pliego que se ve en la vista previa.' })
        : h('li', { text: `PNG y JPEG: sólo la hoja, ${Math.round((b.enabled ? 240 : 120) / 25.4 * getPref('dpi'))} × ${Math.round(120 / 25.4 * getPref('dpi'))} píxeles (${getPref('dpi')} ppp; se cambia en Ajustes).` }),
      h('li', { text: 'SVG: la hoja a tamaño real (mm) con imágenes y tipografías dentro; se ve igual en cualquier navegador. Inkscape o Illustrator no leen bien su texto: para imprimir, usa el PDF.' }),
      h('li', { text: 'El margen de seguridad y las guías del editor no se imprimen.' }))));

  // Trasera para la caja de CD normal (la de plástico grueso, con lomos).
  const preview = h('div', { class: 'tray-preview' });
  root.appendChild(section('Trasera para caja normal',
    h('p', { class: 'help', text: `Si usas cajas de CD normales (no slim), la trasera va detrás de la bandeja: ${TRAY.w} × ${TRAY.h} mm con los dos lomos. Usa el diseño y la lista de la plantilla; los lomos llevan el artista y el título.` }),
    preview,
    h('div', { class: 'toolbar' }, button('Exportar trasera (PDF)…', exportTray, { class: 'primary' }))));
  requestAnimationFrame(() => {
    const inner = h('div', { style: { zoom: String(Math.min(1, (preview.clientWidth || 400) / (TRAY.w * 96 / 25.4))) } });
    preview.replaceChildren(inner);
    mountSheet(inner, renderTray(state, assets, { editor: true }));
  });
}
