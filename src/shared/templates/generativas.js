// Generativas: el dibujo sale de una fórmula y del propio disco (el título hace de
// semilla y las duraciones, de medidas), así que cada disco tiene el suyo. «Dibujo» en
// los ajustes da otra variante. Todo es SVG en línea: nítido a cualquier tamaño.
import { template, h, text, fill, layer, column, list, seeded, hashSeed, panelOf } from './factory.js';
import { coverTitle, coverSize } from './kit.js';

const C = 'Generativas';
const f = (v) => +v.toFixed(2);
/** Dibujo de `w` × `hgt` mm; `make(w, hgt)` devuelve el SVG en milímetros. */
function art(w, hgt, make, style = {}) {
  const el = h('div', { style: { position: 'absolute', width: `${w}mm`, height: `${hgt}mm`, overflow: 'hidden', ...style } });
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hgt}" style="display:block;width:100%;height:100%">${make(w, hgt)}</svg>`;
  return el;
}
const COLOR = /^#[0-9a-f]{3,8}$/i;
const col = (c) => (COLOR.test(c) ? c : '#000000'); // va dentro del SVG: sólo colores
const seedOf = (ctx) => hashSeed(ctx.values.titulo || ctx.values.artista || 'disco') + (Number(ctx.style.seed) || 0) * 7919;
const seconds = (tracks) => (tracks.length ? tracks : Array.from({ length: 12 }, () => ({}))).map((t, i) => t.seconds || 150 + ((i * 47) % 120));

/** Ruido suave en dos dimensiones, entre 0 y 1. */
function noise(seed) {
  const r = seeded(seed);
  const n = 64;
  const g = Float32Array.from({ length: n * n }, r);
  const at = (x, y) => g[(((y % n) + n) % n) * n + (((x % n) + n) % n)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [s(x - x0), s(y - y0)];
    return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - v) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * v;
  };
}

// ------------------------------------------------------------- los dibujos

/** Curvas de nivel de un relieve inventado; una de cada cuatro, más gruesa. */
function contours(ctx, line, strong) {
  const at = noise(seedOf(ctx));
  const z = (x, y) => at(x / 34, y / 34) * 0.72 + at(x / 13 + 20, y / 13) * 0.28;
  const step = 1.5;
  return (W, H) => {
    let out = '';
    for (let l = 0; l < 13; l += 1) {
      const k = 0.2 + l * 0.05;
      let d = '';
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          const [a, b, c, e] = [z(x, y) - k, z(x + step, y) - k, z(x + step, y + step) - k, z(x, y + step) - k];
          const p = [];
          if ((a > 0) !== (b > 0)) p.push([x + (step * a) / (a - b), y]);
          if ((b > 0) !== (c > 0)) p.push([x + step, y + (step * b) / (b - c)]);
          if ((c > 0) !== (e > 0)) p.push([x + step - (step * c) / (c - e), y + step]);
          if ((e > 0) !== (a > 0)) p.push([x, y + step - (step * e) / (e - a)]);
          for (let i = 0; i + 1 < p.length; i += 2) d += `M${f(p[i][0])} ${f(p[i][1])}L${f(p[i + 1][0])} ${f(p[i + 1][1])}`;
        }
      }
      out += `<path d="${d}" fill="none" stroke="${col(l % 4 ? line : strong)}" stroke-width="${l % 4 ? 0.22 : 0.5}" stroke-linecap="round"/>`;
    }
    return out;
  };
}

/** Trama de puntos que dibuja una esfera iluminada con ondas alrededor. */
function halftone(ctx, dot, dot2) {
  const r = seeded(seedOf(ctx));
  const [a, wave] = [r() * 6.28, 7 + r() * 5];
  return (W, H) => {
    const [cx, cy, R] = [W * 0.5, H * 0.5, Math.min(W, H) * 0.4];
    const d = ['', ''];
    const step = 2.5;
    for (let j = 0; j * step * 0.5 < H + step; j += 1) {
      for (let i = 0; i * step < W + step; i += 1) {
        const x = i * step + (j % 2 ? step / 2 : 0);
        const y = j * step * 0.5;
        const [u, v] = [(x - cx) / R, (y - cy) / R];
        const q = u * u + v * v;
        const light = q < 1 ? Math.max(0, u * Math.cos(a) * 0.62 + v * Math.sin(a) * 0.62 + Math.sqrt(1 - q) * 0.72) : 0;
        const ink = q < 1 ? 1 - light : 0.5 + 0.5 * Math.sin(Math.sqrt(q) * wave * 1.6 - 1.2);
        const rad = Math.sqrt(ink) * step * (q < 1 ? 0.42 : 0.24);
        if (rad > 0.12) d[q < 1 ? 0 : 1] += `M${f(x - rad)} ${f(y)}a${f(rad)} ${f(rad)} 0 1 0 ${f(rad * 2)} 0a${f(rad)} ${f(rad)} 0 1 0 ${f(-rad * 2)} 0`;
      }
    }
    return `<path d="${d[1]}" fill="${col(dot2)}"/><path d="${d[0]}" fill="${col(dot)}"/>`;
  };
}

/** Líneas que siguen una corriente. */
function flow(ctx, colors) {
  const seed = seedOf(ctx);
  const at = noise(seed);
  return (W, H) => {
    const r = seeded(seed + 5);
    const d = colors.map(() => '');
    const N = Math.round((W * H) / 34);
    for (let i = 0; i < N; i += 1) {
      let x = r() * (W + 20) - 10;
      let y = r() * (H + 20) - 10;
      const tone = Math.min(colors.length - 1, Math.floor(at(x / 50 + 9, y / 50) * colors.length * 1.2 - 0.1));
      let p = `M${f(x)} ${f(y)}`;
      for (let k = 0; k < 16; k += 1) {
        const a = at(x / 46, y / 46) * 9;
        x += Math.cos(a) * 2; y += Math.sin(a) * 2;
        p += `L${f(x)} ${f(y)}`;
      }
      d[Math.max(0, tone)] += p;
    }
    return d.map((p, i) => `<path d="${p}" fill="none" stroke="${col(colors[i])}" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  };
}

/** Dos juegos de círculos que se cruzan. */
function moire(ctx, a, b) {
  const r = seeded(seedOf(ctx));
  const [t, gap] = [r() * 6.28, 0.1 + r() * 0.09];
  return (W, H) => {
    const R = Math.hypot(W, H);
    const set = (cx, cy, c) => { let o = ''; for (let k = 1; k * 1.7 < R; k += 1) o += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(k * 1.7)}"/>`; return `<g fill="none" stroke="${col(c)}" stroke-width="0.75">${o}</g>`; };
    const [dx, dy] = [Math.cos(t) * W * gap, Math.sin(t) * H * gap];
    return set(W / 2 - dx, H / 2 - dy, a) + set(W / 2 + dx, H / 2 + dy, b);
  };
}

/** Curvas de espirógrafo, una dentro de otra. */
function spiro(ctx, colors) {
  const r = seeded(seedOf(ctx));
  const teeth = [11, 13, 17, 19][Math.floor(r() * 4)];
  const turns = [3, 4, 5, 7][Math.floor(r() * 4)]; // sin divisores comunes: la curva da todas las vueltas
  return (W, H) => {
    const R = Math.min(W, H) * 0.47;
    return colors.flatMap((c, i) => [0, 1, 2].map((j) => {
      const size = R * (1 - i * 0.24 - j * 0.035);
      const deep = 0.42 + i * 0.1;
      const shift = j * 0.03;
      const steps = 100 * turns;
      let d = '';
      for (let k = 0; k <= steps; k += 1) {
        const t = (k / steps) * turns * Math.PI * 2;
        const m = size * (1 - deep * 0.5 + deep * 0.5 * Math.cos((teeth / turns) * t + shift * 9));
        d += `${k ? 'L' : 'M'}${f(W / 2 + m * Math.cos(t + shift))} ${f(H / 2 + m * Math.sin(t + shift))}`;
      }
      return `<path d="${d}Z" fill="none" stroke="${col(c)}" stroke-width="0.32" stroke-linejoin="round"/>`;
    })).join('');
  };
}

/** Vidriera: el plano repartido entre unos puntos (celdas de Voronói). */
function glass(ctx, colors, lead) {
  const seed = seedOf(ctx);
  return (W, H) => {
    const r = seeded(seed);
    const n = Math.max(9, Math.round((W * H) / 230));
    const pts = Array.from({ length: n }, () => [r() * W, r() * H]);
    const cells = pts.map((p, i) => {
      let poly = [[-2, -2], [W + 2, -2], [W + 2, H + 2], [-2, H + 2]];
      for (const [j, q] of pts.entries()) {
        if (j === i) continue;
        const [mx, my, nx, ny] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0] - p[0], q[1] - p[1]];
        const side = ([x, y]) => (x - mx) * nx + (y - my) * ny;
        const next = [];
        poly.forEach((a, k) => {
          const b = poly[(k + 1) % poly.length];
          const [sa, sb] = [side(a), side(b)];
          if (sa <= 0) next.push(a);
          if ((sa <= 0) !== (sb <= 0)) { const t = sa / (sa - sb); next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        });
        poly = next;
        if (!poly.length) break;
      }
      return `<path d="M${poly.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${col(colors[Math.floor(r() * colors.length)])}" fill-opacity="${f(0.72 + r() * 0.28)}"/>`;
    });
    return `<rect width="${W}" height="${H}" fill="#fff"/><g stroke="${col(lead)}" stroke-width="1.1" stroke-linejoin="round">${cells.join('')}</g>`;
  };
}

/** Azulejos de dos colores girados al azar: los arcos se encadenan solos. */
function tiles(ctx, a, b, size = 10) {
  const seed = seedOf(ctx);
  return (W, H) => {
    const r = seeded(seed);
    const [cols, rows] = [Math.round(W / size), Math.round(H / size)];
    const [w, hh] = [W / cols, H / rows];
    let d = '';
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const flip = r() < 0.5;
        const [X, Y] = [x * w, y * hh];
        const arc = (cx, cy, s1, s2, k) => {
          const [R, q] = [w * (0.5 + k), w * (0.5 - k)];
          return `M${f(cx + s1 * R)} ${f(cy)}A${f(R)} ${f(R)} 0 0 ${s1 * s2 > 0 ? 1 : 0} ${f(cx)} ${f(cy + s2 * R)}V${f(cy + s2 * q)}A${f(q)} ${f(q)} 0 0 ${s1 * s2 > 0 ? 0 : 1} ${f(cx + s1 * q)} ${f(cy)}Z`;
        };
        d += flip ? arc(X, Y, 1, 1, 0.17) + arc(X + w, Y + hh, -1, -1, 0.17) : arc(X + w, Y, -1, 1, 0.17) + arc(X, Y + hh, 1, -1, 0.17);
      }
    }
    return `<rect width="${W}" height="${H}" fill="${col(a)}"/><path d="${d}" fill="${col(b)}"/>`;
  };
}

/** Ciudad en perspectiva isométrica: cada bloque, tan alto como dura una canción. */
function city(ctx, [top, left, right]) {
  const secs = seconds(ctx.tracks);
  const [lo, hi] = [Math.min(...secs), Math.max(...secs)];
  const r = seeded(seedOf(ctx));
  const extra = Array.from({ length: 200 }, r);
  return (W, H) => {
    const n = Math.max(4, Math.ceil(Math.sqrt(secs.length)) + 1);
    const titled = ctx.values.titulo || ctx.values.artista;
    const [top0, end] = H <= 100 ? [4, H - 1] : titled ? [32, H - 4] : [12, H - 12]; // en la portada, el título va arriba
    const max = (end - top0) * 0.36;
    const v = (end - top0 - max) / (2 * n);
    const u = Math.min(v * 2, (W * 1.16) / (2 * n));
    let out = '';
    const face = (p, c) => `<path d="M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${col(c)}" stroke="${col(c)}" stroke-width="0.1"/>`;
    for (let s = 0; s < 2 * n - 1; s += 1) {
      for (let i = Math.max(0, s - n + 1); i <= Math.min(n - 1, s); i += 1) {
        const j = s - i;
        const at = i * n + j;
        const len = at < secs.length ? (secs[at] - lo) / (hi - lo || 1) : extra[at % 200] * 0.25;
        const z = max * (0.16 + 0.84 * len);
        const cx = W / 2 + (i - j) * u;
        const base = top0 + max + (s + 1) * v;
        const y = base - z;
        const g = 0.88; // calle entre bloques
        const [a, b] = [u * g, v * g];
        out += face([[cx - a, y], [cx, y + b], [cx, y + b + z], [cx - a, y + z]], left) + face([[cx + a, y], [cx, y + b], [cx, y + b + z], [cx + a, y + z]], right) + face([[cx, y - b], [cx + a, y], [cx, y + b], [cx - a, y]], top);
      }
    }
    return out;
  };
}

// --------------------------------------------------------- maquetación

const SEED = { key: 'seed', label: 'Dibujo', type: 'number', min: 0, max: 99, step: 1, help: 'Cambia el número para generar otro dibujo.' };
const head = (s, values, style = {}) => [
  text(fill(s.artistText, values), [s.listFont, 700, 7], { color: s.accent, letterSpacing: '0.12em', textTransform: 'uppercase', flex: 'none', ...style }),
  text(fill(s.titleText, values), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, lineHeight: 1.02, textWrap: 'balance', flex: 'none', margin: '0.8mm 0 3mm', ...style }),
];
const foot = (s, values) => text(fill(s.infoText, values), [s.listFont, 500, 5.2], { color: s.ink, opacity: 0.62, flex: 'none', marginTop: '2mm' });
/** Portada: el dibujo entero y el título en su sitio, sobre una pieza del color del fondo. */
const cover = (make, place = {}) => (ctx) => {
  const { style: s, values } = ctx;
  const title = fill(s.titleText, values);
  const artist = fill(s.artistText, values);
  return layer({ background: s.bg, overflow: 'hidden' }, art(120, 120, make(ctx), { left: 0, top: 0 }),
    title || artist ? h('div', { style: { position: 'absolute', left: 0, bottom: '10mm', maxWidth: '96mm', boxSizing: 'border-box', padding: '4mm 6mm 4.5mm 9mm', background: s.card || s.bg, ...place } },
      text(artist, [s.listFont, 700, 8], { color: s.accent, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '1mm' }),
      coverTitle(title, [s.titleFont, s.titleWeight, coverSize(title, 34, 330)], { color: s.ink, lineHeight: 1.02 }, 3, 34)) : null);
};
const make = (def, draw, render, place) => template({
  category: C, ...def, options: [SEED, ...(def.options || [])], defaults: { seed: 0, ...def.defaults },
  render: (ctx) => render(ctx, draw(ctx)), renderCover: cover(draw, place),
});
/** Dibujo arriba y la lista debajo. */
const banner = (hgt) => (ctx, draw) => { const { style: s, tracks, values } = ctx; return layer({ background: s.bg, overflow: 'hidden' },
  art(panelOf(ctx).w, hgt, draw, { left: 0, top: 0 }),
  column({ left: '8mm', right: '8mm', top: `${hgt + 5}mm`, bottom: '7mm' }, ...head(s, values), list(s, tracks), foot(s, values))); };
/** Dibujo a un lado, de arriba abajo. */
const side = (w, right = false) => (ctx, draw) => { const { style: s, tracks, values } = ctx; return layer({ background: s.bg, overflow: 'hidden' },
  art(w, panelOf(ctx).h, draw, { [right ? 'right' : 'left']: 0, top: 0 }),
  column({ [right ? 'left' : 'right']: '7mm', [right ? 'right' : 'left']: `${w + 7}mm`, top: '8mm', bottom: '7mm' }, ...head(s, values), list(s, tracks), foot(s, values))); };
/** Dibujo que llena la pieza entera. */
const full = (ctx, draw) => art(panelOf(ctx).w, panelOf(ctx).h, draw, { left: 0, top: 0 });

export default [
  make({ id: 'g-relieve', name: 'Curvas de nivel', description: 'El mapa de un relieve imaginario, distinto para cada título.',
    colors: [['bg', 'Fondo', '#F3EEDF'], ['card', 'Hoja', '#FBF8EF'], ['line', 'Curvas', '#B7A67F'], ['strong', 'Curvas maestras', '#7A5C2E'], ['ink', 'Texto', '#2C2A21'], ['accent', 'Números', '#A2461F']],
    fonts: [['Título', 'title', 'Fraunces', 700, 20], ['Lista', 'list', 'DM Sans', 400, 6.2]],
    presets: [{ name: 'Mapa', style: {} }, { name: 'Marino', style: { bg: '#0D2B45', card: '#123757', line: '#2F6690', strong: '#81C3D7', ink: '#EAF4F8', accent: '#FFD166' } }, { name: 'Bosque', style: { bg: '#DDE5D0', card: '#F1F5E9', line: '#9BB08A', strong: '#3F6B4B', ink: '#1E2F23', accent: '#B4532A' } }, { name: 'Noche', style: { bg: '#101114', card: '#181A1F', line: '#3B3F4A', strong: '#FF6B4A', ink: '#F2F2F2', accent: '#FF6B4A' } }] },
  (ctx) => contours(ctx, ctx.style.line, ctx.style.strong),
  (ctx, draw) => { const { style: s, tracks, values } = ctx; return layer({ background: s.bg, overflow: 'hidden' }, full(ctx, draw),
    column({ inset: '11mm', padding: '6mm 7mm 5mm', background: s.card, boxSizing: 'border-box' }, ...head(s, values), list(s, tracks), foot(s, values))); }),

  make({ id: 'g-trama', name: 'Trama de puntos', description: 'Una esfera hecha con puntos de imprenta y ondas a su alrededor.',
    colors: [['bg', 'Fondo', '#F7D83F'], ['dot', 'Puntos', '#17130B'], ['dot2', 'Ondas', '#E4572E'], ['ink', 'Texto', '#17130B'], ['accent', 'Números', '#C2331A']],
    fonts: [['Título', 'title', 'Archivo Black', 400, 19], ['Lista', 'list', 'Bricolage Grotesque', 600, 6.2]],
    presets: [{ name: 'Amarillo', style: {} }, { name: 'Tinta', style: { bg: '#F5F2EA', dot: '#111111', dot2: '#B9B4A6', ink: '#111111', accent: '#C2331A' } }, { name: 'Nocturna', style: { bg: '#15132B', dot: '#FF4D8D', dot2: '#4B3FBF', ink: '#F6F3FF', accent: '#FF8FB8' } }, { name: 'Menta', style: { bg: '#BFEBD7', dot: '#0F3D3E', dot2: '#5FB49C', ink: '#0F3D3E', accent: '#B3372F' } }] },
  (ctx) => halftone(ctx, ctx.style.dot, ctx.style.dot2), banner(44)),

  make({ id: 'g-corrientes', name: 'Corrientes', description: 'Cientos de trazos que siguen la misma corriente.',
    colors: [['bg', 'Fondo', '#101820'], ['c1', 'Trazo 1', '#F2AA4C'], ['c2', 'Trazo 2', '#E85D75'], ['c3', 'Trazo 3', '#4FB3BF'], ['ink', 'Texto', '#F4EFE6'], ['accent', 'Números', '#F2AA4C']],
    fonts: [['Título', 'title', 'Syne', 700, 19], ['Lista', 'list', 'DM Sans', 400, 6.2]],
    presets: [{ name: 'Brasas', style: {} }, { name: 'Papel', style: { bg: '#F6F1E7', c1: '#264653', c2: '#E76F51', c3: '#2A9D8F', ink: '#1F2A2E', accent: '#C24A2C' } }, { name: 'Lavanda', style: { bg: '#EDE7F6', c1: '#5E35B1', c2: '#F06292', c3: '#9FA8DA', ink: '#2B1B4D', accent: '#8E24AA' } }, { name: 'Musgo', style: { bg: '#16211B', c1: '#A3B18A', c2: '#DAD7CD', c3: '#588157', ink: '#EFF1EA', accent: '#C5D86D' } }] },
  (ctx) => flow(ctx, [ctx.style.c1, ctx.style.c2, ctx.style.c3]), side(42)),

  make({ id: 'g-moare', name: 'Moaré', description: 'Dos juegos de círculos que al cruzarse dibujan un tercero.',
    colors: [['bg', 'Fondo', '#FFFFFF'], ['c1', 'Círculos 1', '#111111'], ['c2', 'Círculos 2', '#111111'], ['ink', 'Texto', '#111111'], ['accent', 'Números', '#6A6A6A']],
    fonts: [['Título', 'title', 'Space Grotesk', 700, 20], ['Lista', 'list', 'Space Grotesk', 400, 6.2]],
    presets: [{ name: 'Blanco y negro', style: {} }, { name: 'Rojo y azul', style: { bg: '#F7F3EA', c1: '#E63946', c2: '#1D4E9E', ink: '#14213D', accent: '#D02F3D' } }, { name: 'Eléctrico', style: { bg: '#0B0B12', c1: '#00E5FF', c2: '#FF2BD6', ink: '#F2F5FF', accent: '#00E5FF' } }, { name: 'Oro', style: { bg: '#1C1A17', c1: '#C9A227', c2: '#8C6D1F', ink: '#F3E9D2', accent: '#D9B64A' } }] },
  (ctx) => moire(ctx, ctx.style.c1, ctx.style.c2), side(38, true), { bottom: 'auto', top: '10mm' }),

  make({ id: 'g-espiro', name: 'Espirógrafo', description: 'Curvas dibujadas como con ruedas dentadas.',
    colors: [['bg', 'Fondo', '#FBF4E6'], ['c1', 'Boli 1', '#1F4E9C'], ['c2', 'Boli 2', '#D0342C'], ['c3', 'Boli 3', '#2E8B57'], ['ink', 'Texto', '#23262E'], ['accent', 'Números', '#D0342C']],
    fonts: [['Título', 'title', 'Righteous', 400, 20], ['Lista', 'list', 'Quicksand', 700, 6.2]],
    presets: [{ name: 'Bolígrafos', style: {} }, { name: 'Neón', style: { bg: '#0F0F1A', c1: '#39FF14', c2: '#FF2079', c3: '#00F0FF', ink: '#F5F5FF', accent: '#FF5C9A' } }, { name: 'Sepia', style: { bg: '#EFE3CB', c1: '#6B4226', c2: '#A86B3C', c3: '#3E2A1A', ink: '#3A2817', accent: '#95501F' } }, { name: 'Pastel', style: { bg: '#FFF1F5', c1: '#7FB7E6', c2: '#F48FB1', c3: '#9CCC9C', ink: '#4A3B52', accent: '#C2577F' } }] },
  (ctx) => spiro(ctx, [ctx.style.c1, ctx.style.c2, ctx.style.c3]),
  ({ style: s, tracks, values }, draw) => layer({ background: s.bg, overflow: 'hidden' },
    art(92, 92, draw, { right: '-30mm', top: '-42mm' }),
    column({ left: '8mm', right: '8mm', top: '8mm', bottom: '7mm' }, h('div', { style: { height: '43mm', maxWidth: '64mm', flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } }, ...head(s, values)), list(s, tracks), foot(s, values)))),

  make({ id: 'g-vidriera', name: 'Vidriera', description: 'Cristales de colores unidos con plomo.',
    colors: [['bg', 'Fondo', '#F7F1E3'], ['lead', 'Plomo', '#1E1B18'], ['c1', 'Cristal 1', '#1B6CA8'], ['c2', 'Cristal 2', '#D7263D'], ['c3', 'Cristal 3', '#F4B41A'], ['c4', 'Cristal 4', '#2E8B6F'], ['ink', 'Texto', '#1E1B18'], ['accent', 'Números', '#B01E33']],
    fonts: [['Título', 'title', 'Cinzel', 700, 17], ['Lista', 'list', 'EB Garamond', 400, 7]],
    presets: [{ name: 'Catedral', style: {} }, { name: 'Atardecer', style: { bg: '#2B1B2E', lead: '#140C16', c1: '#F26430', c2: '#A4243B', c3: '#F9C74F', c4: '#6D597A', ink: '#FBEEE0', accent: '#F9C74F' } }, { name: 'Agua', style: { bg: '#EAF6F8', lead: '#0B3142', c1: '#0F7173', c2: '#86BBD8', c3: '#33658A', c4: '#C8E6E0', ink: '#0B3142', accent: '#0F7173' } }, { name: 'Rosa', style: { bg: '#FFF4F6', lead: '#4A1D35', c1: '#F48FB1', c2: '#CE93D8', c3: '#FFD6A5', c4: '#B5179E', ink: '#4A1D35', accent: '#B5179E' } }] },
  (ctx) => glass(ctx, [ctx.style.c1, ctx.style.c2, ctx.style.c3, ctx.style.c4], ctx.style.lead), side(36)),

  make({ id: 'g-azulejo', name: 'Azulejo', description: 'Baldosas de dos colores que se encadenan en una cenefa.',
    colors: [['bg', 'Hoja', '#FFFDF6'], ['t1', 'Baldosa', '#F2E8D5'], ['t2', 'Dibujo', '#1F5AA6'], ['ink', 'Texto', '#1A2B45'], ['accent', 'Números', '#C4552D']],
    fonts: [['Título', 'title', 'Abril Fatface', 400, 20], ['Lista', 'list', 'Rubik', 400, 6.2]],
    presets: [{ name: 'Azul cobalto', style: {} }, { name: 'Terracota', style: { bg: '#FFF8EE', t1: '#F3D9B8', t2: '#B4481E', ink: '#4A2413', accent: '#2C7A6B' } }, { name: 'Verde', style: { bg: '#FBFDF7', t1: '#E6EFD9', t2: '#2F6B4F', ink: '#1D3A2C', accent: '#C08A1E' } }, { name: 'Hidráulico', style: { bg: '#F4F1EC', t1: '#C9C3B8', t2: '#2B2B2B', ink: '#222222', accent: '#A23B2A' } }] },
  (ctx) => tiles(ctx, ctx.style.t1, ctx.style.t2),
  (ctx, draw) => { const { style: s, tracks, values } = ctx; return layer({ background: s.t1, overflow: 'hidden' }, full(ctx, draw),
    column({ inset: '10mm', padding: '6mm 7mm 5mm', background: s.bg, boxSizing: 'border-box' }, ...head(s, values), list(s, tracks), foot(s, values))); }),

  make({ id: 'g-ciudad', name: 'Ciudad isométrica', description: 'Un edificio por canción, de altura proporcional a su duración.',
    colors: [['bg', 'Fondo', '#FCE9D8'], ['top', 'Tejados', '#FFB38A'], ['left', 'Fachada con sol', '#E8615A'], ['right', 'Fachada en sombra', '#6D3B6B'], ['ink', 'Texto', '#3B1F3F'], ['accent', 'Números', '#C5443F']],
    fonts: [['Título', 'title', 'Montserrat', 800, 18], ['Lista', 'list', 'Montserrat', 500, 5.8]],
    presets: [{ name: 'Tarde', style: {} }, { name: 'Azul', style: { bg: '#E3EEF9', top: '#BBD8F2', left: '#5B9BD5', right: '#23507F', ink: '#14304D', accent: '#23669F' } }, { name: 'Noche', style: { bg: '#14142B', top: '#F9F871', left: '#7B5EA7', right: '#352F63', ink: '#F4F2FF', accent: '#F9F871' } }, { name: 'Hormigón', style: { bg: '#EFEFEC', top: '#D6D6D0', left: '#9C9C95', right: '#55554F', ink: '#2A2A27', accent: '#B8432F' } }] },
  (ctx) => city(ctx, [ctx.style.top, ctx.style.left, ctx.style.right]), banner(50), { bottom: 'auto', top: '8mm', background: 'none' }),
];
