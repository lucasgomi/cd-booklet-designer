// iPhone y iPad: se imprime desde el menú del propio sistema. Si imprime Safari, deja
// en blanco unos 14 mm por cada lado (18 abajo, con la dirección de la web) y desde la
// página no se puede quitar: a las pegatinas y a las marcas de corte les come el borde.
// El PDF, en cambio, lo imprime el iPhone tal cual, a tamaño real.
import { h, button, hideToast } from '../renderer/ui.js';
import { icon } from '../renderer/icons.js';
import { tr } from '../renderer/i18n.js';

/** ¿Deja este navegador pasar un PDF al menú del sistema? */
export function canSharePdf() {
  try {
    return !!navigator.canShare?.({ files: [new File(['%PDF-1.4'], 'prueba.pdf', { type: 'application/pdf' })] });
  } catch { return false; }
}

/**
 * Prepara el PDF (`make` → File) con el diálogo ya a la vista y lo pasa al menú del
 * iPhone, que sólo se abre con un toque: de ahí el botón. Devuelve { shared: true },
 * o null si al final no se imprime.
 */
export function sharePrint(make) {
  hideToast(); // el aviso de «Generando…» ya no hace falta: se ve aquí
  return new Promise((resolve, reject) => {
    let file = null;
    let res = null;
    const device = /iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : 'iPad';
    const status = h('p', { class: 'pl-status busy', role: 'status', text: tr('Preparando las hojas…') });
    const go = button(tr('Abrir el menú de impresión'), open, { class: 'primary', icon: 'print' });
    const done = button(tr('Ya se ha impreso'), () => finish({ path: '', shared: true }));
    go.disabled = true;
    done.hidden = true;
    const dlg = h('dialog', { class: 'share-dlg', 'aria-labelledby': 'share-title' },
      h('h2', { id: 'share-title', text: tr(`Imprimir desde el ${device}`) }),
      h('p', { text: tr(`Se abrirá el menú del ${device}. Toca la opción siguiente; si no aparece, desplaza el menú:`) }),
      h('div', { class: 'share-row', 'aria-hidden': 'true' }, h('span', { text: tr('Imprimir') }), icon('print', { size: 22 })),
      h('p', { class: 'help', text: tr('Este método conserva el tamaño real. La impresión directa desde Safari recorta los bordes.') }),
      status,
      h('div', { class: 'dialog-actions' }, button(tr('Cancelar'), () => finish(null), { class: 'ghost' }), done, go));

    function finish(value) { res = value; dlg.close(); }
    async function open() {
      try {
        await navigator.share({ files: [file] });
        finish({ path: '', shared: true });
      } catch (err) {
        // InvalidStateError: el menú ya estaba abierto. AbortError: se ha cerrado; puede que ya haya impreso.
        if (err.name === 'InvalidStateError') return;
        done.hidden = false;
        go.lastChild.textContent = tr('Repetir');
        const failed = err.name !== 'AbortError';
        status.className = `pl-status${failed ? ' bad' : ''}`;
        status.textContent = failed ? tr('No se ha podido abrir el menú. Vuelve a intentarlo.') : tr('Cuando la hoja se haya impreso, toca «Ya se ha impreso».');
      }
    }
    dlg.addEventListener('close', () => { dlg.remove(); resolve(res); });
    document.body.appendChild(dlg);
    dlg.showModal();
    make().then((f) => {
      file = f;
      status.className = 'pl-status ok';
      status.textContent = tr('Listo.');
      go.disabled = false;
      go.focus({ preventScroll: true });
    }).catch((err) => { dlg.remove(); reject(err); });
  });
}
