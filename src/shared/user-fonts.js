// Tipografías propias (TTF, OTF, WOFF, WOFF2) que el usuario sube. Viajan
// dentro del proyecto como assets (data URL), así el .cdbook se abre igual en
// otro equipo, y se registran con @font-face en el editor, el PDF y el PNG.

export const USER_FONT_ACCEPT = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2';

const registered = new Map(); // familia → grosores
/** ¿Es una tipografía subida por el usuario? (no hay que descargarla). */
export const isUserFont = (family) => registered.has(family);
/** Grosores que tiene una tipografía propia (o null si no lo es). */
export const userFontWeights = (family) => registered.get(family) || null;

/** ¿Algún texto del proyecto usa esa familia? */
export function familyUsed(state, family) {
  const name = JSON.stringify(family);
  return JSON.stringify([state.styles, state.label, state.layers, state.tray]).includes(`:${name}`);
}

/** Formato por la firma del archivo: 'woff2' | 'woff' | 'opentype' | 'truetype' | null. */
export function fontFormat(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 12) return null;
  const tag = String.fromCharCode(b[0], b[1], b[2], b[3]);
  if (tag === 'wOF2') return 'woff2';
  if (tag === 'wOFF') return 'woff';
  if (tag === 'OTTO') return 'opentype';
  if (tag === 'true' || (b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0)) return 'truetype';
  return null;
}

export const FORMAT_MIME = { woff2: 'font/woff2', woff: 'font/woff', opentype: 'font/otf', truetype: 'font/ttf' };

/** Grosor y cursiva deducidos de un nombre de estilo («Bold Italic», «Light»…). */
export function styleFromName(sub = '') {
  const s = sub.toLowerCase().replace(/[\s_-]+/g, '');
  const table = [
    [/thin|hairline/, 100], [/extralight|ultralight/, 200], [/semilight|demilight/, 350], [/light/, 300],
    [/medium/, 500], [/semibold|demibold/, 600], [/extrabold|ultrabold/, 800], [/black|heavy/, 900], [/bold/, 700],
  ];
  const weight = table.find(([re]) => re.test(s))?.[1] || 400;
  return { weight, style: /italic|oblique/.test(s) ? 'italic' : 'normal' };
}

/** Lee las tablas de un archivo TTF/OTF (o WOFF ya descomprimido). */
function sfntTables(dv) {
  const n = dv.getUint16(4);
  const tables = {};
  for (let i = 0; i < n; i += 1) {
    const o = 12 + i * 16;
    const tag = String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));
    tables[tag] = { offset: dv.getUint32(o + 8), length: dv.getUint32(o + 12) };
  }
  return tables;
}

function readNames(dv, off) {
  const count = dv.getUint16(off + 2);
  const strings = dv.getUint16(off + 4);
  const out = {};
  for (let i = 0; i < count; i += 1) {
    const r = off + 6 + i * 12;
    const platform = dv.getUint16(r);
    const id = dv.getUint16(r + 6);
    const len = dv.getUint16(r + 8);
    const at = off + strings + dv.getUint16(r + 10);
    if (![1, 2, 4, 16, 17].includes(id)) continue;
    let text = '';
    if (platform === 3 || platform === 0) {
      for (let k = 0; k + 1 < len; k += 2) text += String.fromCharCode(dv.getUint16(at + k));
    } else if (platform === 1) {
      for (let k = 0; k < len; k += 1) text += String.fromCharCode(dv.getUint8(at + k));
    } else continue;
    // Preferimos Windows (3), que es Unicode.
    if (!out[id] || platform === 3) out[id] = text.trim();
  }
  return out;
}

/**
 * Información de una tipografía: familia, grosor, cursiva y si su licencia
 * permite incrustarla (OS/2 fsType). Si no se puede leer (WOFF2 comprimido),
 * se deduce del nombre del archivo.
 */
export function inspectFont(bytes, fileName = '') {
  const format = fontFormat(bytes);
  const base = fileName.replace(/\.[^.]+$/, '');
  const [famPart, subPart = ''] = base.split(/-(?=[^-]*$)/);
  const fallback = { family: famPart.replace(/[_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim() || 'Mi tipografía', ...styleFromName(subPart || base), embeddable: true, restricted: false };
  if (format !== 'truetype' && format !== 'opentype') return { format, ...fallback };
  try {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const t = sfntTables(dv);
    const names = t.name ? readNames(dv, t.name.offset) : {};
    const family = names[16] || names[1] || fallback.family;
    const sub = names[17] || names[2] || '';
    let { weight, style } = styleFromName(sub);
    let fsType = 0;
    if (t['OS/2']) {
      const w = dv.getUint16(t['OS/2'].offset + 4);
      if (w >= 100 && w <= 1000) weight = w;
      fsType = dv.getUint16(t['OS/2'].offset + 8);
      const fsSel = dv.getUint16(t['OS/2'].offset + 62);
      if (fsSel & 1) style = 'italic';
    }
    // fsType: 0x0002 = no se puede incrustar (licencia restringida).
    const restricted = (fsType & 0x000f) === 0x0002;
    return { format, family, weight, style, subfamily: sub, fullName: names[4] || '', embeddable: !restricted, restricted };
  } catch {
    return { format, ...fallback };
  }
}

/** @font-face de las tipografías propias del proyecto. */
export function userFontCss(userFonts = [], assets = {}) {
  let css = '';
  for (const f of userFonts) {
    const url = assets[f.asset];
    if (!url || !f.family) continue;
    const fam = String(f.family).replace(/['\\\n]/g, '');
    css += `@font-face{font-family:'${fam}';src:url(${url}) format('${f.format || 'truetype'}');font-weight:${Number(f.weight) || 400};font-style:${f.style === 'italic' ? 'italic' : 'normal'};font-display:block}\n`;
  }
  return css;
}

/** Inserta (o actualiza) las @font-face en la página y espera a que carguen. */
export async function applyUserFonts(userFonts = [], assets = {}, doc = document) {
  for (const f of userFonts) if (f.family) registered.set(f.family, []);
  for (const f of userFonts) if (f.family) registered.set(f.family, [...new Set([...registered.get(f.family), Number(f.weight) || 400])].sort((a, b) => a - b));
  const css = userFontCss(userFonts, assets);
  let style = doc.getElementById('cdb-user-fonts');
  if (!style) {
    if (!css) return;
    style = doc.createElement('style');
    style.id = 'cdb-user-fonts';
    doc.head.appendChild(style);
  }
  if (style.textContent === css) return;
  style.textContent = css;
  await Promise.all(userFonts.map((f) => doc.fonts.load(`${f.style === 'italic' ? 'italic ' : ''}${f.weight || 400} 12px '${f.family}'`).catch(() => null)));
}
