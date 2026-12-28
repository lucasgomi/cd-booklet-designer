// Generadores que dibujan el disco: las duraciones de sus canciones o el sonido de un archivo.
// Nada se inventa. Una canción sin duración se queda con el trazo mínimo; si no la tiene
// ninguna, todas ocupan lo mismo. Sin audio, los de audio no pintan nada.
import { TAU, f, clamp, mix, col, mixColor, band, polar, poly, line, dot, rect, fillPath, strokePath, num, color, choice, flag, BACK } from './kit.js';

const PALETTE = [choice('paint', 'Reparto del color', 'cycle', [['cycle', 'Por turnos'], ['length', 'Según la duración'], ['order', 'De la primera a la última'], ['long', 'Destacar la más larga']]),
  color('c1', 'Color 1', '#E4572E'), color('c2', 'Color 2', '#17324D'), color('c3', 'Color 3', '#F3B61F', { when: (p) => p.paint === 'cycle' }), color('c4', 'Color 4', '#5C9EAD', { when: (p) => p.paint === 'cycle' })];
const ORDER = choice('order', 'Orden', 'disc', [['disc', 'El del disco'], ['long', 'De más larga a más corta'], ['short', 'De más corta a más larga'], ['back', 'Al revés']]);
const SCALE = choice('scale', 'Escala', 'real', [['real', 'Proporcional'], ['soft', 'Suavizada'], ['strong', 'Exagerada']], { help: '«Exagerada» reparte la escala entre la canción más corta y la más larga.' });

/** Las canciones como hay que dibujarlas: [{ secs, k (0 a 1 respecto a la más larga), share (parte del total), color, i }]. */
export function songs(p, tracks) {
  let secs = (tracks.length ? tracks : [{ seconds: 0 }]).map((t) => Math.max(0, Number(t.seconds) || 0));
  if (!secs.some(Boolean)) secs = secs.map(() => 1);
  const top = Math.max(...secs);
  const least = Math.min(...secs.filter(Boolean));
  const total = secs.reduce((a, b) => a + b, 0);
  const longest = secs.indexOf(top);
  const size = (s) => { if (!s) return 0; const t = s / top; if (p.scale === 'soft') return Math.sqrt(t); return p.scale === 'strong' && top > least ? 0.12 + 0.88 * ((s - least) / (top - least)) : t; };
  const pal = [p.c1, p.c2, p.c3, p.c4];
  const tint = (s, i) => {
    if (p.paint === 'length') return mixColor(p.c2, p.c1, top > least && s ? (s - least) / (top - least) : 0.5);
    if (p.paint === 'order') return mixColor(p.c1, p.c2, secs.length > 1 ? i / (secs.length - 1) : 0);
    if (p.paint === 'long') return i === longest ? p.c1 : p.c2;
    return pal[i % 4];
  };
  const out = secs.map((s, i) => ({ i, secs: s, k: size(s), share: s / total, color: tint(s, i) }));
  if (p.order === 'long') out.sort((a, b) => b.secs - a.secs);
  if (p.order === 'short') out.sort((a, b) => a.secs - b.secs);
  if (p.order === 'back') out.reverse();
  return out;
}
const paint = (parts) => parts.map(([d, c]) => fillPath(d, c)).join('');

const anillos = {
  id: 'anillos', name: 'Anillos por duración', description: 'Una canción por anillo, por arco o por segmento.',
  params: [choice('kind', 'Forma', 'rings', [['rings', 'Anillos concéntricos'], ['arcs', 'Arcos proporcionales'], ['segments', 'Segmentos de un círculo']]), num('inner', 'Hueco central', 0.24, 0, 0.9, 0.01, '×'), num('outer', 'Radio', 0.96, 0.2, 3, 0.01, '×'), num('gap', 'Separación', 0.7, 0, 5, 0.05, 'mm'), num('thick', 'Grosor', 1, 0.1, 1, 0.02, '×'),
    num('sweep', 'Vuelta que llena la más larga', 0.86, 0.1, 1, 0.01, '×', { when: (p) => p.kind === 'arcs' }), num('open', 'Vuelta que ocupan', 1, 0.1, 1, 0.01, '×', { when: (p) => p.kind !== 'arcs' }), num('turn', 'Giro', 0, 0, 360, 1, '°'), num('cx', 'Centro horizontal', 50, -20, 120, 1, '%'), num('cy', 'Centro vertical', 50, -20, 120, 1, '%'), color('rail', 'Guía', '', { none: true, when: (p) => p.kind === 'arcs' }), ORDER, SCALE, ...PALETTE, BACK],
  draw(p, { w, h, tracks }) {
    const [cx, cy] = [(p.cx * w) / 100, (p.cy * h) / 100];
    const R = (Math.min(w, h) / 2) * p.outer;
    const r0 = R * p.inner;
    const S = songs(p, tracks);
    const turn = p.turn / 360;
    const room = R - r0;
    if (p.kind === 'segments') {
      let a = turn;
      const [lo, hi] = [mix(r0, R, 0), r0 + room * p.thick];
      const gap = Math.min(p.gap / (TAU * hi), 0.4 / S.length);
      return paint(S.map((s) => { const b = a + s.share * p.open; const d = S.length === 1 && p.open === 1 ? band(cx, cy, lo, hi, 0, 1) : band(cx, cy, lo, hi, a + gap / 2, Math.max(a + gap / 2 + 0.001, b - gap / 2)); a = b; return [d, s.color]; }));
    }
    if (p.kind === 'arcs') {
      const pitch = room / S.length;
      const t = Math.max(0.2, Math.min(pitch * p.thick, pitch - Math.min(p.gap, pitch * 0.3)));
      return S.map((s, i) => { const r = R - pitch * (i + 0.5); return (p.rail ? fillPath(band(cx, cy, r - 0.13, r + 0.13, turn, turn + p.sweep), p.rail) : '') + fillPath(band(cx, cy, r - t / 2, r + t / 2, turn, turn + Math.max(0.004, s.k * p.sweep)), s.color); }).join('');
    }
    const gap = Math.min(p.gap, (room / S.length) * 0.5);
    const sum = S.reduce((a, s) => a + Math.max(0.05, s.k), 0);
    let r = R;
    return paint(S.map((s) => { const deep = ((room - gap * (S.length - 1)) * Math.max(0.05, s.k)) / sum; const d = band(cx, cy, r - Math.max(0.3, deep * p.thick), r, turn, turn + p.open); r -= deep + gap; return [d, s.color]; }));
  },
};

const barras = {
  id: 'barras', name: 'Barras por duración', description: 'Una barra por canción, tan larga como ella.',
  params: [choice('dir', 'Dirección', 'up', [['up', 'Verticales'], ['side', 'Horizontales']]), choice('from', 'Apoyo', 'end', [['end', 'Abajo o a la izquierda'], ['mid', 'En el centro'], ['start', 'Arriba o a la derecha']]), num('thick', 'Grosor', 0.72, 0.05, 1, 0.01, '×', { help: 'Con 1, las barras se tocan.' }), num('reach', 'Largo', 1, 0.1, 1, 0.01, '×'), choice('cap', 'Extremos', 'flat', [['flat', 'Rectos'], ['round', 'Redondos']]), num('cut', 'Cortes por minuto', 0, 0, 6, 1, '', { help: 'Parte cada barra en trozos de la misma duración.' }), ORDER, SCALE, ...PALETTE, BACK],
  draw(p, { w, h, tracks }) {
    const S = songs(p, tracks);
    const up = p.dir === 'up';
    const [L, T] = up ? [h, w] : [w, h];
    const pitch = T / S.length;
    const t = pitch * p.thick;
    return paint(S.map((s, i) => {
      const len = Math.max(0.4, s.k * L * p.reach);
      const from = p.from === 'mid' ? (L - len) / 2 : (p.from === 'end') === up ? L - len : 0;
      const at = pitch * i + (pitch - t) / 2;
      const bar = (a, l) => {
        if (p.cap === 'round') { const r = Math.min(t, l) / 2; return up ? `M${f(at)} ${f(a + r)}a${f(r)} ${f(r)} 0 0 1 ${f(2 * r)} 0v${f(l - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(-2 * r)} 0Z`.replace(f(2 * r), f(t)).replace(f(-2 * r), f(-t)) : `M${f(a + r)} ${f(at)}h${f(l - 2 * r)}a${f(r)} ${f(r)} 0 0 1 0 ${f(t)}h${f(-(l - 2 * r))}a${f(r)} ${f(r)} 0 0 1 0 ${f(-t)}Z`; }
        return up ? rect(at, a, t, l) : rect(a, at, l, t);
      };
      const n = p.cut && s.secs > 1 ? Math.max(1, Math.round((s.secs / 60) * p.cut)) : 1;
      const step = len / n;
      const air = n > 1 ? Math.min(0.5, step * 0.3) : 0;
      return [Array.from({ length: n }, (_, q) => bar(from + q * step + air / 2, step - air)).join(''), s.color];
    }));
  },
};

const sol = {
  id: 'sol', name: 'Distribución radial', description: 'Las canciones salen de un centro como los rayos de un sol.',
  params: [choice('kind', 'Forma', 'wedge', [['wedge', 'Cuñas'], ['bars', 'Barras'], ['dots', 'Bolas'], ['petals', 'Pétalos']]), num('inner', 'Hueco central', 0.26, 0, 0.85, 0.01, '×'), num('outer', 'Radio', 0.96, 0.2, 3, 0.01, '×'), num('thick', 'Grosor', 0.84, 0.05, 1, 0.01, '×'), choice('width', 'Ancho de cada una', 'even', [['even', 'Igual para todas'], ['share', 'Según su duración']]),
    num('open', 'Vuelta que ocupan', 1, 0.2, 1, 0.01, '×'), num('turn', 'Giro', 0, 0, 360, 1, '°'), num('cx', 'Centro horizontal', 50, -20, 120, 1, '%'), num('cy', 'Centro vertical', 50, -20, 120, 1, '%'), ORDER, SCALE, ...PALETTE, BACK],
  draw(p, { w, h, tracks }) {
    const [cx, cy] = [(p.cx * w) / 100, (p.cy * h) / 100];
    const R = (Math.min(w, h) / 2) * p.outer;
    const r0 = R * p.inner;
    const S = songs(p, tracks);
    let a = p.turn / 360;
    return paint(S.map((s) => {
      const wide = p.open * (p.width === 'share' ? s.share : 1 / S.length);
      const [m, half] = [a + wide / 2, (wide * p.thick) / 2];
      a += wide;
      const r1 = r0 + Math.max(0.6, (R - r0) * s.k);
      if (p.kind === 'wedge') return [band(cx, cy, r0, r1, m - half, m + half), s.color];
      const t = Math.max(0.15, Math.min(TAU * Math.max(r0, R * 0.12) * half, 12));
      if (p.kind === 'dots') { const q = Math.min(s.k * TAU * R * 0.62 * half, (R - r0) * 0.3); return [dot(...polar(cx, cy, r1 - q, m), Math.max(0.4, q)) + poly([polar(cx, cy, r0, m - 0.12 / (TAU * R)), polar(cx, cy, r1 - q, m - 0.12 / (TAU * R)), polar(cx, cy, r1 - q, m + 0.12 / (TAU * R)), polar(cx, cy, r0, m + 0.12 / (TAU * R))]), s.color]; }
      if (p.kind === 'petals') { const [n, o] = [polar(cx, cy, r0, m), polar(cx, cy, r1, m)]; const c = (q) => polar(cx, cy, mix(r0, r1, 0.62), m + q * half * 1.7).map(f).join(' '); return [`M${n.map(f).join(' ')}Q${c(-1)} ${o.map(f).join(' ')}Q${c(1)} ${n.map(f).join(' ')}Z`, s.color]; }
      const [u, v] = [Math.sin(m * TAU), -Math.cos(m * TAU)];
      return [poly([[cx + u * r0 - v * t, cy + v * r0 + u * t], [cx + u * r1 - v * t, cy + v * r1 + u * t], [cx + u * r1 + v * t, cy + v * r1 - u * t], [cx + u * r0 + v * t, cy + v * r0 - u * t]]), s.color];
    }));
  },
};

const linea = {
  id: 'linea', name: 'Línea temporal', description: 'El disco entero en una sola línea que va dando la vuelta.',
  params: [choice('kind', 'Recorrido', 'snake', [['snake', 'De lado a lado'], ['rows', 'Renglones'], ['spiral', 'Espiral'], ['arc', 'Arcos de ida y vuelta']]), num('rows', 'Vueltas', 6, 1, 30, 1), num('thick', 'Grosor', 0.62, 0.04, 1, 0.01, '×'), num('gap', 'Separación entre canciones', 0.8, 0, 6, 0.1, 'mm'), choice('cap', 'Extremos', 'butt', [['butt', 'Rectos'], ['round', 'Redondos']]), num('inner', 'Hueco central', 0.2, 0, 0.8, 0.01, '×', { when: (p) => p.kind === 'spiral' || p.kind === 'arc' }), num('open', 'Vuelta que ocupan', 0.75, 0.1, 0.98, 0.01, '×', { when: (p) => p.kind === 'arc' }), num('turn', 'Giro', 0, 0, 360, 1, '°', { when: (p) => p.kind === 'spiral' || p.kind === 'arc' }), ORDER, ...PALETTE, BACK],
  draw(p, { w, h, tracks }) {
    const S = songs({ ...p, scale: 'real' }, tracks);
    const round = p.kind === 'spiral' || p.kind === 'arc';
    const pitch = round ? ((Math.min(w, h) / 2) * (1 - p.inner)) / p.rows : h / p.rows;
    const t = pitch * p.thick;
    // El recorrido, punto a punto; luego se corta por donde acaba cada canción.
    const path = [];
    if (p.kind === 'spiral') { const R = Math.min(w, h) / 2 - t / 2; for (let i = 0; i <= p.rows * 90; i += 1) path.push(polar(w / 2, h / 2, Math.max(0.1, R - (i / 90) * pitch * ((p.rows - p.thick / 2) / p.rows)), i / 90 + p.turn / 360)); } else if (p.kind === 'arc') {
      const R = Math.min(w, h) / 2;
      for (let j = 0; j < p.rows; j += 1) {
        const r = R - (j + 0.5) * pitch;
        const pad = (q) => (q ? (pitch + t) / 2 / TAU / Math.max(1, r) : 0); // sitio para la curva
        const [a, b] = [pad(j > 0), p.open - pad(j < p.rows - 1)];
        const back = j % 2;
        for (let q = 0; q <= 60; q += 1) path.push(polar(w / 2, h / 2, r, (back ? mix(p.open - pad(j > 0), pad(j < p.rows - 1), q / 60) : mix(a, b, q / 60)) + p.turn / 360));
        if (j < p.rows - 1) for (let q = 1; q < 48; q += 1) { const g = (q / 48) * Math.PI; const rr = r - (pitch / 2) * (1 - Math.cos(g)); path.push(polar(w / 2, h / 2, rr, (back ? pad(1) : p.open - pad(1)) + ((back ? -1 : 1) * Math.sin(g) * pitch) / 2 / TAU / Math.max(1, rr) + p.turn / 360)); }
      }
    } else {
      const pad = p.kind === 'snake' ? (pitch + t) / 2 : 0; // sitio para la curva, con su grosor
      for (let j = 0; j < p.rows; j += 1) {
        const y = (j + 0.5) * pitch;
        const back = p.kind === 'snake' && j % 2;
        const [x0, x1] = [j === 0 || p.kind === 'rows' ? 0 : pad, j === p.rows - 1 || p.kind === 'rows' ? w : w - pad];
        const [a, b] = back ? [w - (j === 0 ? 0 : pad), j === p.rows - 1 ? 0 : pad] : [x0, x1];
        for (let q = 0; q <= 30; q += 1) path.push([mix(a, b, q / 30), y, q === 0 && p.kind === 'rows']);
        if (p.kind === 'snake' && j < p.rows - 1) for (let q = 1; q < 48; q += 1) { const g = (q / 48) * Math.PI; path.push([b + (back ? -1 : 1) * Math.sin(g) * (pitch / 2), y + (pitch / 2) * (1 - Math.cos(g))]); }
      }
    }
    const len = [0];
    for (let i = 1; i < path.length; i += 1) len.push(len[i - 1] + (path[i][2] ? 0 : Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])));
    const L = len[len.length - 1];
    const capped = p.cap === 'round' ? t : 0;
    const at = (d) => { let i = 1; while (i < len.length - 1 && len[i] < d) i += 1; const s = len[i] - len[i - 1]; const q = s ? clamp((d - len[i - 1]) / s, 0, 1) : 0; return { i, p: [mix(path[i - 1][0], path[i][0], q), mix(path[i - 1][1], path[i][1], q)] }; };
    let d0 = 0;
    return S.map((s) => {
      const size = s.share * L;
      const room = Math.min(p.gap + capped, size * 0.7);
      const [a, b] = [at(d0 + room / 2), at(d0 + size - room / 2)];
      d0 += size;
      let d = `M${a.p.map(f).join(' ')}`;
      const near = (q, i) => Math.hypot(path[i][0] - q.p[0], path[i][1] - q.p[1]) < 0.25; // un tramo diminuto torcería el corte
      for (let i = a.i; i < b.i; i += 1) if (path[i][2] || !(near(a, i) || near(b, i))) d += `${path[i][2] ? 'M' : 'L'}${f(path[i][0])} ${f(path[i][1])}`;
      return strokePath(`${d}L${b.p.map(f).join(' ')}`, s.color, t, ` stroke-linejoin="${p.cap === 'round' ? 'round' : 'miter'}" stroke-linecap="${p.cap}"`);
    }).join('');
  },
};

const total = {
  id: 'total', name: 'Duración total', description: 'Una marca por cada trozo de tiempo del disco, con el color de su canción.',
  params: [choice('each', 'Cada marca son', 30, [[10, '10 segundos'], [15, '15 segundos'], [30, '30 segundos'], [60, '1 minuto']]), choice('shape', 'Marca', 'dot', [['dot', 'Punto'], ['square', 'Cuadrado'], ['tick', 'Raya']]), num('thick', 'Tamaño de la marca', 0.74, 0.1, 1, 0.01, '×'), ORDER, ...PALETTE, BACK],
  draw(p, { w, h, tracks }) {
    if (!tracks.some((t) => t.seconds > 0)) return ''; // sin duraciones no hay total que contar
    const S = songs({ ...p, scale: 'real' }, tracks);
    const marks = [];
    let t = 0;
    for (const s of S) { t += s.secs; while (marks.length < Math.round(t / p.each)) marks.push(s.color); }
    const n = Math.max(1, marks.length);
    let cols = 1;
    while (cols * Math.floor(h / (w / cols)) < n && cols < 400) cols += 1;
    const rows = Math.ceil(n / cols);
    const [a, b] = [w / cols, h / rows];
    const q = Math.min(a, b) * p.thick;
    const by = new Map();
    marks.forEach((c, i) => { const [x, y] = [((i % cols) + 0.5) * a, (Math.floor(i / cols) + 0.5) * b]; by.set(c, (by.get(c) || '') + (p.shape === 'dot' ? dot(x, y, q / 2) : p.shape === 'tick' ? rect(x - q / 8, y - b * 0.42, q / 4, b * 0.84) : rect(x - q / 2, y - q / 2, q, q))); });
    return [...by].map(([c, d]) => fillPath(d, c)).join('');
  },
};

const onda = {
  id: 'onda', name: 'Forma de onda', description: 'La señal de un archivo de audio tuyo.', group: 'audio', needs: 'audio',
  params: [choice('kind', 'Dibujo', 'bars', [['bars', 'Barras'], ['shape', 'Silueta'], ['line', 'Línea'], ['ring', 'En círculo']]), num('count', 'Barras', 90, 10, 400, 1, '', { when: (p) => p.kind === 'bars' || p.kind === 'ring' }), num('thick', 'Grosor', 0.6, 0.05, 1, 0.01, '×', { when: (p) => p.kind === 'bars' || p.kind === 'ring' }), num('gain', 'Altura', 1, 0.2, 4, 0.05, '×'), flag('half', 'Solo la mitad de arriba', false, { when: (p) => p.kind !== 'ring' }), num('inner', 'Hueco central', 0.45, 0, 0.9, 0.01, '×', { when: (p) => p.kind === 'ring' }), num('stroke', 'Grosor de la línea', 0.4, 0.15, 3, 0.05, 'mm', { when: (p) => p.kind === 'line' }), color('c1', 'Color', '#E4572E'), color('c2', 'Color del final', '', { none: true, when: (p) => p.kind === 'bars' || p.kind === 'ring' }), BACK],
  draw(p, { w, h, audio }) {
    const raw = audio.peaks;
    const top = Math.max(1, ...raw);
    const n = p.kind === 'bars' || p.kind === 'ring' ? p.count : Math.min(raw.length, 600);
    const v = Array.from({ length: n }, (_, i) => { const [a, b] = [Math.floor((i * raw.length) / n), Math.max(Math.floor((i * raw.length) / n) + 1, Math.floor(((i + 1) * raw.length) / n))]; let m = 0; for (let k = a; k < b; k += 1) m = Math.max(m, raw[k] || 0); return Math.min(1, (m / top) * p.gain); });
    const tint = (i) => (p.c2 ? mixColor(p.c1, p.c2, i / n) : p.c1);
    if (p.kind === 'ring') {
      const R = Math.min(w, h) / 2;
      const r0 = R * p.inner;
      return v.map((q, i) => fillPath(band(w / 2, h / 2, r0, r0 + Math.max(0.3, (R - r0) * q), (i + (1 - p.thick) / 2) / n, (i + 1 - (1 - p.thick) / 2) / n), tint(i))).join('');
    }
    if (p.kind === 'bars') { const a = w / n; return v.map((q, i) => { const t = Math.max(0.3, q * h); return fillPath(rect(a * (i + (1 - p.thick) / 2), p.half ? h - t : (h - t) / 2, a * p.thick, t), tint(i)); }).join(''); }
    const up = v.map((q, i) => [(i / (n - 1)) * w, p.half ? h - q * h : h / 2 - (q * h) / 2]);
    if (p.kind === 'line') return strokePath(line(p.half ? up : up.map(([x, y], i) => [x, i % 2 ? h - y : y])), p.c1, p.stroke, ' stroke-linejoin="round"');
    return fillPath(poly([...up, ...(p.half ? [[w, h], [0, h]] : [...up].reverse().map(([x, y]) => [x, h - y]))]), p.c1);
  },
};

const espectro = {
  id: 'espectro', name: 'Espectro', description: 'Graves y agudos de un archivo de audio tuyo, segundo a segundo.', group: 'audio', needs: 'audio',
  params: [choice('kind', 'Dibujo', 'grid', [['grid', 'Cuadrícula'], ['dots', 'Puntos'], ['relief', 'Relieve'], ['ring', 'En círculo']]), num('cols', 'Columnas', 80, 12, 160, 1), num('rows', 'Bandas', 28, 6, 48, 1), num('floor', 'Umbral', 0.15, 0, 0.8, 0.01, '', { help: 'Lo que suena más flojo que esto no se dibuja.' }), num('inner', 'Hueco central', 0.35, 0, 0.85, 0.01, '×', { when: (p) => p.kind === 'ring' }),
    color('c1', 'Flojo', '#2B1B5A'), color('c2', 'Medio', '#D1495B'), color('c3', 'Fuerte', '#FFD166'), { ...BACK, value: '#0E0B1C' }],
  draw(p, { w, h, audio }) {
    const { bands, frames, spectrum } = audio;
    if (!spectrum?.length) return '';
    const val = (i, j) => { const [a, b] = [Math.floor((i * frames) / p.cols), Math.floor(((i + 1) * frames) / p.cols)]; const q = Math.min(bands - 1, Math.floor((j * bands) / p.rows)); let [s, k] = [0, 0]; for (let x = a; x < Math.max(a + 1, b); x += 1) { s += spectrum[x * bands + q] || 0; k += 1; } return s / k / 255; };
    const tint = (v) => { const q = Math.round(v * 12) / 12; return q < 0.5 ? mixColor(p.c1, p.c2, q * 2) : mixColor(p.c2, p.c3, q * 2 - 1); };
    const [a, b] = [w / p.cols, h / p.rows];
    const R = Math.min(w, h) / 2;
    const by = new Map();
    const add = (c, d) => by.set(c, (by.get(c) || '') + d);
    if (p.kind === 'relief') {
      let out = '';
      const step = h / (p.rows + 4);
      for (let j = p.rows - 1; j >= 0; j -= 1) { const y = h - (j + 0.4) * step; const pts = Array.from({ length: p.cols }, (_, i) => [(i / (p.cols - 1)) * w, y - Math.max(0, val(i, j) - p.floor) * step * 5]); out += `<path d="${poly([...pts, [w, h + 5], [0, h + 5]])}" fill="${col(p.bg || '#FFFFFF')}"/>${strokePath(line(pts), tint(1 - j / p.rows), 0.3, ' stroke-linejoin="round"')}`; }
      return out;
    }
    for (let i = 0; i < p.cols; i += 1) {
      for (let j = 0; j < p.rows; j += 1) {
        const v = val(i, j);
        if (v <= p.floor) continue;
        const k = (v - p.floor) / (1 - p.floor);
        if (p.kind === 'ring') { const r0 = R * p.inner; const deep = (R - r0) / p.rows; add(tint(k), band(w / 2, h / 2, r0 + j * deep, r0 + (j + 0.9) * deep, i / p.cols, (i + 0.92) / p.cols)); } else if (p.kind === 'dots') add(tint(k), dot((i + 0.5) * a, h - (j + 0.5) * b, (Math.min(a, b) / 2) * Math.sqrt(k)));
        else add(tint(k), rect(i * a, h - (j + 1) * b, a * 1.02, b * 1.02));
      }
    }
    return [...by].map(([c, d]) => fillPath(d, c)).join('');
  },
};

export default [anillos, barras, sol, linea, total, onda, espectro].map((g) => ({ group: 'music', needs: 'tracks', ...g }));
