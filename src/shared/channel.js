// Canal de pruebas. En la web vive en la carpeta /beta/ del mismo sitio y tiene su propia
// biblioteca: un fallo de una versión de prueba no puede tocar los proyectos de siempre.
export const isBetaUrl = (url) => /^https?:/.test(url) && /\/beta\//.test(new URL(url).pathname);
export const isBetaVersion = (v) => /-beta/.test(String(v));
/** La dirección del otro canal, a partir de la de la página. */
export const otherChannel = (href) => { const u = new URL('./', href); u.search = ''; u.hash = ''; return isBetaUrl(href) ? new URL('../', u).href : new URL('beta/', u).href; };
