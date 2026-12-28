// Selector de archivos del sistema. El <input> se queda en la página hasta que se elige: Safari
// (iPhone y Mac) puede borrar uno suelto mientras tanto, y entonces el archivo no llega y no avisa.
let waiting = null;

/** Abre el selector y devuelve los archivos elegidos ([] si se cancela). */
export function pickFiles({ accept = '', multiple = false } = {}) {
  waiting?.remove(); // el de una vez anterior, en navegadores que no avisan al cancelar
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept, multiple, hidden: true });
    waiting = input;
    const done = () => { const files = [...input.files]; input.remove(); if (waiting === input) waiting = null; resolve(files); };
    input.addEventListener('change', done);
    input.addEventListener('cancel', done);
    document.body.append(input);
    input.click();
  });
}
