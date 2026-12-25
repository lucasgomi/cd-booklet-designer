// Con qué navegador se abre la web. Sólo importa para imprimir y guardar. Puro.

/**
 * 'ios': iPhone y iPad, con cualquier navegador (todos llevan WebKit dentro).
 * 'webkit': Safari en el Mac y otros WebKit de escritorio. 'other': los demás.
 * El iPad se presenta como un Mac; lo delata la pantalla táctil.
 */
export function browserKind(ua, touchPoints = 0) {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ios';
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua) ? 'webkit' : 'other';
}
