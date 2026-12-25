// Traductor de los textos de los paneles. Se escriben en español en el código y
// aquí se busca su traducción por el propio texto:
//   { 'Leyendo {0} canci{1}…': 'Reading {0} [song|songs]…' }
// {0}, {1}… son los huecos de las plantillas de JavaScript, en su orden. En la
// traducción, [singular|plural] elige según el último número que haya delante (o
// el primero que venga detrás). Diccionarios: en.js y ca.js, al lado de este
// archivo. Lo que falta por traducir lo dice `node scripts/ui-texts.js`.

const SLOT = /\{(\d+)\}/g;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = (s) => s.replace(/\s+/g, ' ').trim();

/** Pone los valores en la traducción y resuelve [singular|plural]. */
function fill(text, values) {
  const isOne = (v) => /^1$/.test(String(v ?? '').trim());
  let last = text.match(/\{(\d+)\}/)?.[1];
  return text.replace(/\{(\d+)\}|\[([^[\]|]*)\|([^[\]|]*)\]/g, (m, slot, one, many) => {
    if (slot != null) { last = slot; return values[slot] ?? ''; }
    return isOne(values[last]) ? one : many;
  });
}

/**
 * Devuelve `(texto) => traducción`, o null si no la hay. Prueba el texto entero, las
 * frases con huecos y, si no, por partes («Tres pegatinas · Hoja nueva»).
 */
export function makeTranslator(dict) {
  const exact = new Map();
  const patterns = [];
  // «Abierto ahora · » se escribe con su separador: también vale sin él.
  const bare = (t) => t.replace(/^(·|,|\.) /, '').replace(/ ·$/, '');
  const entries = Object.entries(dict);
  const loose = entries.filter(([es]) => bare(es) !== es && !(bare(es) in dict)).map(([es, to]) => [bare(es), bare(to)]);
  for (const [es, to] of [...entries, ...loose]) {
    if (!/\{\d+\}/.test(es)) { exact.set(es, to); continue; }
    const slots = [];
    const parts = es.split(SLOT); // texto, hueco, texto, hueco…
    // Lo que va entre «» es del usuario (un título, un nombre): no se traduce.
    const quoted = new Set();
    parts.forEach((p, i) => { if (i % 2) { slots.push(p); if (parts[i - 1].endsWith('«') && parts[i + 1]?.startsWith('»')) quoted.add(p); } });
    const re = new RegExp(`^${parts.map((p, i) => (i % 2 ? '(.*?)' : escape(p))).join('')}$`, 's');
    patterns.push({ re, to, slots, quoted, link: !quoted.size && !clean(parts[0]) && (parts.filter((_, i) => i % 2 === 0).join('').match(/\p{L}/gu) || []).length < 4, multi: /[.!?…] \S/.test(es), dots: es.includes(' · '), weight: parts.filter((_, i) => i % 2 === 0).join('').length, short: (parts.filter((_, i) => i % 2 === 0).join('').match(/\p{L}/gu) || []).length < 8, words: parts.filter((p, i) => i % 2 === 0 && /\p{L}{2}/u.test(p)) });
  }
  patterns.sort((a, b) => b.weight - a.weight); // primero, la más concreta

  const whole = (text, group = false) => {
    const hit = exact.get(text);
    if (hit != null) return hit;
    // «Colocación de la hoja.»: el mismo texto con el punto de una enumeración.
    if (/[^.]\.$/.test(text) && exact.has(text.slice(0, -1))) return `${exact.get(text.slice(0, -1))}.`;
    for (const p of patterns) {
      if (group && !p.multi) continue; // un grupo de frases sólo encaja con un texto de varias
      if (!p.words.every((w) => text.includes(w))) continue;
      const m = p.re.exec(text);
      // «Abierto {0}» no puede tragarse los trozos siguientes de «Abierto ahora · hace 5 min».
      if (!m || (!p.dots && m.slice(1).some((v, i) => v.includes(' · ') && !p.quoted.has(p.slots[i])))) continue;
      // Ni «{0} de {1}», varias frases enteras: esas se parten después.
      if (p.short && m.slice(1).some((v, i) => /[.!?…] \S/.test(v) && !p.quoted.has(p.slots[i]))) continue;
      // «{0} de {1}» une números o textos de la app: el título de alguien no se toca.
      if (p.link && m.slice(1).some((v) => /\p{L}/u.test(v) && !/\d/.test(v) && value(v) === v)) continue;
      const values = {};
      p.slots.forEach((s, i) => { values[s] = p.quoted.has(s) ? m[i + 1] : value(m[i + 1]); });
      return fill(p.to, values);
    }
    return null;
  };
  /** El contenido de un hueco también puede ser un texto de la app («las dos piezas»). */
  const value = (v) => {
    const t = clean(v);
    if (!/\p{L}{2}/u.test(t)) return v;
    const hit = translate(t);
    return hit == null ? v : v.replace(t, () => hit);
  };
  const cache = new Map();
  const translate = (text) => {
    if (cache.has(text)) return cache.get(text);
    const item = /^(\d+: )(.+)$/s.exec(text); // «3: Voltea la hoja…»
    let out = item ? translate(item[2]) : whole(text);
    if (item && out != null) out = item[1] + out;
    if (out == null) {
      // Varias frases o trozos seguidos: cada uno por su lado. Los dos puntos van después
      // que los puntos: «Verificación correcta: el índice…» es una sola frase.
      for (const cut of [/( · )/, /((?<=[.!?…)]) (?=\S))/, /((?<=:) (?=\S))/, /(, )/]) {
        const bits = text.split(cut);
        if (bits.length < 3) continue;
        let some = false;
        const done = [];
        // Cada trozo por su lado, empezando por el grupo más largo: una explicación de
        // varias frases pegada a otra es un solo texto en el diccionario.
        for (let i = 0; i < bits.length;) {
          let j = Math.min(bits.length - 1, i + 10);
          let r = null;
          for (; j > i; j -= 2) { r = j - i === bits.length - 1 ? null : whole(bits.slice(i, j + 1).join(''), true); if (r != null) break; }
          if (r == null) r = bits[i] && translate(bits[i]);
          if (r) some = true;
          done.push(r || bits[i], bits[j + 1] ?? '');
          i = j + 2;
        }
        if (some) { out = done.join(''); break; }
      }
    }
    if (cache.size > 4000) cache.clear();
    cache.set(text, out);
    return out;
  };
  return (text) => {
    const t = clean(String(text ?? ''));
    return /\p{L}{2}/u.test(t) ? translate(t) : null;
  };
}
