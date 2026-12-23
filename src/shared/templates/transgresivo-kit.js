// Escenas pintadas para las plantillas de «Rock transgresivo», inspiradas en
// las portadas del rock urbano de los 90: carreteras del desierto con postes
// de teléfono, noches con luna llena, el hongo atómico, atardeceres naíf, la
// alambrada, el árbol rojo y la página de texto en latín. Todo es SVG en una
// sola imagen (varias capas de degradado dejan el PNG en blanco).
import { h, fontStack, rgba } from '../dom.js';
import { seeded } from './common.js';
import { svgUrl, layer, text } from './kit.js';

const svg = (body, ratio = 'xMidYMid slice') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" preserveAspectRatio="${ratio}">${body}</svg>`;
export const scene = (body) => layer({ background: `${svgUrl(svg(body))} center / cover no-repeat` });

/** Logo escrito a brocha: letra manuscrita con contorno y sombra. */
export function brushLogo(value, s, size, extra = {}) {
  return text(value, [s.logoFont, s.logoWeight, size], {
    color: s.logo, WebkitTextStroke: `${(size * 0.012).toFixed(2)}mm ${s.logoEdge}`, paintOrder: 'stroke fill',
    textShadow: `0.6mm 0.6mm 0 ${s.logoEdge}`, lineHeight: 1.05, textWrap: 'balance', ...extra,
  });
}

/** Carretera recta hasta el horizonte, con postes de teléfono a los lados. */
export function road(s, horizon = 56) {
  const gid = 'g';
  let body = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.sky1}"/><stop offset="1" stop-color="${s.sky2}"/></linearGradient></defs>`;
  body += `<rect width="120" height="${horizon}" fill="url(#${gid})"/>`;
  body += `<circle cx="78" cy="${horizon - 4}" r="9" fill="${s.sun}" opacity=".9"/>`;
  body += `<rect y="${horizon}" width="120" height="${120 - horizon}" fill="${s.ground}"/>`;
  const r = seeded(5);
  for (let i = 0; i < 70; i += 1) body += `<rect x="${(r() * 120).toFixed(1)}" y="${(horizon + r() * (120 - horizon)).toFixed(1)}" width="${(0.6 + r() * 2).toFixed(1)}" height=".3" fill="${s.ground2}"/>`;
  body += `<polygon points="60,${horizon} 61,${horizon} 98,120 22,120" fill="${s.asphalt}"/>`;
  for (let k = 0; k < 9; k += 1) {
    const t0 = 1 - 0.72 ** k;
    const t1 = 1 - 0.72 ** (k + 0.45);
    const y0 = 120 - (120 - horizon) * t0;
    const y1 = 120 - (120 - horizon) * t1;
    const w0 = 1.6 * (1 - t0) + 0.1;
    body += `<polygon points="${60 - w0 / 2},${y0} ${60 + w0 / 2},${y0} 60.1,${y1} 59.9,${y1}" fill="${s.line}"/>`;
  }
  // Postes: cada vez más pequeños y juntos hacia el horizonte.
  const tops = { l: [], r: [] };
  for (let k = 0; k < 7; k += 1) {
    const t = 1 - 0.68 ** (k + 0.3);
    const y = 120 - (120 - horizon) * t;
    const hgt = 46 * (1 - t) + 1;
    const off = 50 * (1 - t) + 2;
    for (const [side, x] of [['l', 60 - off - 6 * (1 - t)], ['r', 60 + off + 6 * (1 - t)]]) {
      const w = Math.max(0.25, 1.4 * (1 - t));
      body += `<rect x="${x - w / 2}" y="${y - hgt}" width="${w}" height="${hgt}" fill="${s.pole}"/>`;
      body += `<rect x="${x - hgt * 0.16}" y="${y - hgt * 0.92}" width="${hgt * 0.32}" height="${w * 0.8}" fill="${s.pole}"/>`;
      tops[side].push([x, y - hgt * 0.9]);
    }
  }
  for (const side of ['l', 'r']) body += `<polyline points="${tops[side].map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')}" fill="none" stroke="${s.pole}" stroke-width=".25"/>`;
  return scene(body);
}

/** Noche violeta con luna llena enorme, estrellas y colinas. */
export function moonNight(s, moonY = 34, moonR = 22) {
  const r = seeded(11);
  let body = `<defs><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.sky1}"/><stop offset="1" stop-color="${s.sky2}"/></linearGradient><radialGradient id="glow"><stop offset=".55" stop-color="${s.moon}" stop-opacity=".45"/><stop offset="1" stop-color="${s.moon}" stop-opacity="0"/></radialGradient></defs>`;
  body += '<rect width="120" height="120" fill="url(#n)"/>';
  for (let i = 0; i < 80; i += 1) body += `<circle cx="${(r() * 120).toFixed(1)}" cy="${(r() * 90).toFixed(1)}" r="${(0.15 + r() * 0.35).toFixed(2)}" fill="#fff" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
  body += `<circle cx="82" cy="${moonY}" r="${moonR * 1.6}" fill="url(#glow)"/><circle cx="82" cy="${moonY}" r="${moonR}" fill="${s.moon}"/>`;
  for (const [dx, dy, rr] of [[-6, -5, 4], [5, 3, 5.5], [-3, 8, 2.5], [9, -8, 2], [-10, 4, 2.2]]) body += `<circle cx="${82 + dx * moonR / 22}" cy="${moonY + dy * moonR / 22}" r="${rr * moonR / 22}" fill="${s.sky2}" opacity=".18"/>`;
  body += `<path d="M0 98 Q20 86 38 95 T78 92 T120 96 V120 H0Z" fill="${s.hills}"/><path d="M0 106 Q30 98 60 106 T120 104 V120 H0Z" fill="${s.hills2}"/>`;
  return scene(body);
}

/** Hongo atómico sobre un horizonte en llamas. */
export function nuke(s) {
  let body = `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.sky1}"/><stop offset="1" stop-color="${s.sky2}"/></linearGradient><radialGradient id="fire" cx=".5" cy=".55"><stop offset="0" stop-color="${s.core}"/><stop offset=".45" stop-color="${s.fire}"/><stop offset="1" stop-color="${s.smoke}"/></radialGradient><linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.fire}"/><stop offset="1" stop-color="${s.core}"/></linearGradient></defs>`;
  body += '<rect width="120" height="120" fill="url(#sk)"/>';
  body += `<ellipse cx="60" cy="88" rx="70" ry="10" fill="${s.core}" opacity=".55"/>`;
  body += '<path d="M54 88 C55 70 53 60 56 50 L64 50 C67 60 65 70 66 88 Z" fill="url(#st)"/>';
  body += `<ellipse cx="60" cy="62" rx="16" ry="3.2" fill="none" stroke="${s.fire}" stroke-width="2" opacity=".8"/>`;
  body += '<ellipse cx="60" cy="40" rx="30" ry="17" fill="url(#fire)"/>';
  body += `<ellipse cx="60" cy="31" rx="22" ry="10" fill="${s.core}" opacity=".35"/>`;
  body += `<path d="M0 90 L20 86 L34 89 L52 85 L70 88 L90 84 L120 89 V120 H0Z" fill="${s.land}"/>`;
  return scene(body);
}

/** Atardecer naíf: franjas onduladas, sol con rayos y campo a rayas, con marco de ladrillo opcional. */
export function naif(s, bricks = true) {
  const bands = [s.sky1, s.sky2, s.sky3, s.sky2, s.sky3];
  let body = `<rect width="120" height="120" fill="${s.sky1}"/>`;
  bands.forEach((c, i) => {
    const y = 8 + i * 10;
    body += `<path d="M0 ${y} Q15 ${y - 4} 30 ${y} T60 ${y} T90 ${y} T120 ${y} V${y + 14} H0Z" fill="${c}"/>`;
  });
  body += `<g transform="translate(60 52)">${Array.from({ length: 16 }, (_, i) => `<path d="M0 -14 Q3 -20 0 -27" stroke="${s.sun}" stroke-width="2" fill="none" transform="rotate(${i * 22.5})"/>`).join('')}<circle r="12" fill="${s.sun}"/><circle r="12" fill="none" stroke="${s.ink}" stroke-width=".6"/></g>`;
  for (let i = 0; i < 7; i += 1) body += `<path d="M0 ${70 + i * 7} Q60 ${64 + i * 7} 120 ${70 + i * 7} V${74 + i * 7} Q60 ${68 + i * 7} 0 ${74 + i * 7}Z" fill="${i % 2 ? s.field2 : s.field}"/>`;
  if (bricks) {
    let b = '';
    for (let y = 0; y < 120; y += 3) for (let x = (y / 3) % 2 ? -3 : 0; x < 120; x += 6) b += `<rect x="${x}" y="${y}" width="5.6" height="2.6" fill="${s.brick}"/>`;
    body = `<rect width="120" height="120" fill="${s.mortar}"/>${b}<svg x="7" y="7" width="106" height="106" viewBox="0 0 120 120" preserveAspectRatio="none">${body}</svg><rect x="7" y="7" width="106" height="106" fill="none" stroke="${s.ink}" stroke-width=".6"/>`;
  }
  return scene(body);
}

/** Alambrada en diagonal sobre una foto sepia. */
export function fence(s) {
  let body = `<defs><radialGradient id="ph" cx=".45" cy=".4"><stop offset="0" stop-color="${s.photo1}"/><stop offset="1" stop-color="${s.photo2}"/></radialGradient><pattern id="m" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H7 M0 0 V7" stroke="${s.wire}" stroke-width=".7" fill="none"/></pattern></defs>`;
  body += '<rect width="120" height="120" fill="url(#ph)"/>';
  const r = seeded(21);
  for (let i = 0; i < 120; i += 1) body += `<circle cx="${(r() * 120).toFixed(1)}" cy="${(r() * 120).toFixed(1)}" r="${(0.1 + r() * 0.3).toFixed(2)}" fill="${s.wire}" opacity=".35"/>`;
  body += '<rect width="120" height="120" fill="url(#m)"/>';
  return scene(body);
}

/** Árbol desnudo, con ramas que se abren, sobre un cielo encendido. */
export function redTree(s) {
  const r = seeded(8);
  let branches = '';
  const grow = (x, y, ang, len, w, depth) => {
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    branches += `<path d="M${x.toFixed(2)} ${y.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)}" stroke="${s.tree}" stroke-width="${w.toFixed(2)}" stroke-linecap="round"/>`;
    if (depth <= 0) return;
    const n = depth > 4 ? 2 : 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i += 1) grow(x2, y2, ang + (r() - 0.5) * 1.3, len * (0.68 + r() * 0.12), w * 0.66, depth - 1);
  };
  grow(60, 104, -Math.PI / 2, 26, 4.2, 7);
  let body = `<defs><radialGradient id="rs" cx=".5" cy=".45"><stop offset="0" stop-color="${s.sky1}"/><stop offset="1" stop-color="${s.sky2}"/></radialGradient></defs><rect width="120" height="120" fill="url(#rs)"/>`;
  body += `<path d="M0 104 Q60 98 120 104 V120 H0Z" fill="${s.ground}"/>${branches}`;
  return scene(body);
}

export const LATIN = 'Est enim, iudices, haec non scripta, sed nata lex; quam non didicimus, accepimus, legimus, verum ex natura ipsa adripuimus, hausimus, expressimus; ad quam non docti, sed facti, non instituti, sed imbuti sumus.';
