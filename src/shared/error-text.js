// Convierte un error en una frase para la pantalla. Los mensajes propios (en español) se
// conservan; los del sistema se explican si se reconocen y, si no, el texto técnico va a
// la consola y nunca a la interfaz.

const KNOWN = [
  [/ENOSPC|QuotaExceeded|not enough space|disk full/i, 'No queda espacio libre en el disco.'],
  [/EACCES|EPERM|EROFS|NotAllowedError|SecurityError|permission denied/i, 'No hay permiso para acceder a ese archivo o carpeta.'],
  [/EBUSY|NoModificationAllowed/i, 'Otro programa está usando el archivo. Ciérralo y vuelve a intentarlo.'],
  [/ENOENT|ENOTDIR|NotFoundError/i, 'No se encuentra el archivo o la carpeta. Puede haberse movido o borrado.'],
  [/out of memory|allocation failed|Invalid array length/i, 'No hay memoria suficiente.'],
  [/fetch failed|Failed to fetch|NetworkError|Load failed|ENOTFOUND|ETIMEDOUT|ECONN|ERR_INTERNET|ERR_NAME|net::ERR/i, 'No se ha podido conectar. Comprueba la conexión a Internet.'],
  [/EncodingError|decode audio|Decoding failed/i, 'El formato no es compatible o el archivo está dañado.'],
];
const UNKNOWN = 'Error inesperado. Vuelve a intentarlo.';
const NATIVE = /^(Type|Range|Reference|Syntax|URI|Eval)Error\b/;
const SPANISH = /[áéíóúñ¿¡]|\b(el|la|los|las|un|una|de|del|se|es|con)\b/i;

/** Una frase completa, con mayúscula y punto. `fallback`, si el error no se reconoce. */
export function errorText(err, fallback = UNKNOWN) {
  const raw = String(err?.message ?? err ?? '').replace(/^Error invoking remote method '[^']*': /, '').replace(/^Error: /, '').trim();
  const name = String(err?.name || '');
  for (const [re, text] of KNOWN) if (re.test(`${name} ${err?.code || ''} ${raw}`)) return text;
  if (!raw || NATIVE.test(name) || NATIVE.test(raw) || !SPANISH.test(raw)) {
    if (raw) console.warn('Detalle técnico:', err);
    return fallback;
  }
  return /[.!?…]$/.test(raw) ? raw : `${raw}.`;
}
