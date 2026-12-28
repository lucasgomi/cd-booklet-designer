// Las ondas de los temas: fórmulas dibujadas en la tarjeta gráfica y siempre en
// movimiento lento. En el ordenador, Inicio las lleva en la cabecera, a la derecha del
// título; los demás espacios y el móvil, en la barra de arriba. Nunca detrás de un texto
// ni en el lienzo.
//
// Se mueven en toda la app mientras se ven, a 30 dibujos por segundo. Con movimiento reducido, o sin tarjeta gráfica, se quedan quietas; sin
// WebGL, la cabecera va lisa. Un tema nuevo tiene las suyas con una entrada en WAVES.
import { h } from '../shared/dom.js';
import { stillPreferred } from './motion.js';
import { currentTheme, onThemeChange } from './theme.js';
import { onPrefChange } from './prefs.js';
import { currentWorkspace, isMobile } from './workspace.js';

const HEAD = `#version 300 es
precision highp float;
uniform vec2 size;  // tamaño en puntos
uniform float dpr, t, unit;  // píxeles por punto, segundos y puntos por unidad
uniform vec2 fade;  // dónde nacen (a la izquierda) y desde qué altura se apagan
out vec4 color;
#define PX (1. / (unit * dpr))  // un píxel, en unidades del dibujo
float edge(float d) { return clamp(.5 - d, 0., 1.); }  // d: píxeles hasta el borde, negativo dentro
`;
const MAIN = `
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  vec4 c = paint(p / unit, smoothstep(0., fade.x, p.x), 1. - smoothstep(fade.y, max(size.y, fade.y + 1.), p.y));
  color = vec4(c.rgb * c.a, c.a);
}`;

/**
 * paint(q, x, y): color y opacidad en el punto q. x va de 0 (junto al título) a 1,
 * y de 1 a 0 hacia abajo: cada onda nace y se apaga a su manera.
 */
export const WAVES = {
  // Acid: un plano doblado dos veces y cortado en franjas, que se afilan al acabar.
  acid: `
vec4 paint(vec2 q, float x, float y) {
  q.x += .42 * sin(q.y * 1.7 + t * .21);
  float v = q.y + .36 * sin(q.x * 1.15 - t * .24) + .17 * sin(q.x * 2.3 + t * .19 + 1.3) + .2 * sin(q.x * .5 + t * .09);
  float s = v * 1.7, k = floor(s);
  float w = (.27 + .1 * sin(k * 2.4 + q.x * 1.2 + t * .3)) * smoothstep(0., 1., x * 1.2) * smoothstep(0., .8, y);
  return vec4(.816, .98, .224, edge((abs(fract(s) - .5) - w) / fwidth(s)) * smoothstep(0., .03, w));
}`,
  // Analog: una cinta de cinco franjas que se ensancha hacia el borde.
  analog: `
vec4 paint(vec2 q, float x, float y) {
  vec3 c[5] = vec3[5](vec3(.92, .65, .36), vec3(.85, .43, .18), vec3(.68, .28, .16), vec3(.46, .20, .14), vec3(.31, .22, .16));
  float mid = .54 + .19 * sin(q.x * .85 - t * .28) + .07 * sin(q.x * 1.9 + t * .21);
  float wide = mix(.045, .18, x * x);
  float s = (q.y - mid) / wide + 2.5, e = fwidth(s);
  int k = int(clamp(s, 0., 4.));
  vec3 col = mix(c[k], c[min(k + 1, 4)], k < 4 ? clamp((fract(s) - 1.) / e + 1., 0., 1.) : 0.);
  return vec4(col, edge((abs(s - 2.5) - 2.5) / e) * smoothstep(0., .5, x));
}`,
  // Titanium: líneas finas, como curvas de nivel; brillan donde se juntan.
  titanium: `
vec4 paint(vec2 q, float x, float y) {
  float v = q.y + .24 * sin(q.x * 1.05 - t * .2) + .1 * sin(q.x * 2.1 + q.y * 1.4 + t * .16);
  float s = v * 13. + 3.4 * sin(q.y * 2.1 + q.x * .8 - t * .13);
  float e = fwidth(s), d = abs(fract(s) - .5) / e;
  float near = smoothstep(.05, .3, e * dpr);
  return vec4(mix(vec3(.2, .42, .62), vec3(.53, .8, 1.), near), edge(d - mix(.45, .8, near) * dpr) * mix(.35, 1., near) * x * y);
}`,
  // Pearl: pliegues de seda, uno encima de otro, con el filo encendido.
  pearl: `
vec4 paint(vec2 q, float x, float y) {
  vec3 c[4] = vec3[4](vec3(.80, .79, .985), vec3(.96, .81, .94), vec3(.76, .94, .965), vec3(.76, .86, .99));
  vec3 col = vec3(.97, .973, .98);
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    float d = q.y - (-.12 + k * .26 + .2 * sin(q.x * (.75 + .09 * k) + k * 1.9 + t * (.16 + .02 * k)) + .06 * sin(q.x * 1.9 - k * 2.3 - t * .13));
    vec3 fold = mix(c[i % 4], vec3(.985), smoothstep(0., .5, d));
    fold = mix(fold, vec3(1.), .95 * exp(-max(d, 0.) * 55.));
    col = mix(col, fold, edge(-d / PX));
  }
  return vec4(col, x * y);
}`,
  // Swiss: barras y un círculo. La onda es la largura de las barras.
  swiss: `
float bar(float k) { return .6 + .24 * sin(k * .27 - t * .42) + .11 * sin(k * .13 + t * .23); }
vec4 paint(vec2 q, float x, float y) {
  float pitch = .15, k = floor(q.x / pitch), w = size.x / unit;
  float at = w * .7, r = .34;
  float d = length(q - vec2(at, bar(at / pitch))) - r;
  float in_bar = edge((abs(fract(q.x / pitch) - .5) - .27) * pitch / PX) * edge((q.y - bar(k) * smoothstep(0., 1., k * pitch * unit / fade.x)) / PX);
  float in_dot = edge(d / PX);
  vec3 col = mix(vec3(.902, .231, .196), vec3(.133), in_bar);
  return vec4(col, max(in_bar, in_dot));
}`,
};

/** Prepara el dibujo de un tema en un contexto; devuelve la función que lo pinta. */
export function waveProgram(gl, theme) {
  const make = (type, code) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    return s;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'));
  gl.attachShader(pr, make(gl.FRAGMENT_SHADER, HEAD + WAVES[theme] + MAIN));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(`Ondas «${theme}»: ${gl.getAttachedShaders(pr).map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
  const at = Object.fromEntries(['size', 'dpr', 't', 'unit', 'fade'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  return ({ w, h, dpr, t, unit, fade }) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pr);
    gl.uniform2f(at.size, w, h);
    gl.uniform2f(at.fade, ...fade);
    gl.uniform1f(at.dpr, dpr);
    gl.uniform1f(at.t, t);
    gl.uniform1f(at.unit, unit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// ---- montaje
const FRAME = 30;  // milisegundos entre dibujos: van despacio y así gastan la mitad
const canvas = h('canvas', { class: 'waves', 'aria-hidden': 'true' });
const programs = new Map();
let gl;  // sin definir, aún no se ha intentado; null, este equipo no puede
let slow = false;  // sin tarjeta gráfica: un dibujo y quieto
let view = null;  // lo que se está pintando
let t = 3;
let last = 0;
let loop = 0;
let seen = true;

function open() {
  if (gl !== undefined) return gl;
  const opts = { antialias: false, depth: false, powerPreference: 'low-power' };
  gl = canvas.getContext('webgl2', { ...opts, failIfMajorPerformanceCaveat: true });
  if (!gl) { gl = canvas.getContext('webgl2', opts); slow = true; }
  return gl;
}

function draw() {
  if (!view || gl.isContextLost()) return;
  if (!programs.has(view.theme)) programs.set(view.theme, waveProgram(gl, view.theme));
  programs.get(view.theme)({ ...view, t });
}

function tick(now) {
  loop = requestAnimationFrame(tick);
  if (now - last < FRAME) return;
  // Con un diálogo delante no se mueven: habría que desenfocar el fondo cada vez.
  if (!document.querySelector('dialog[open]')) { t += Math.min(now - last, 100) / 1000; draw(); }
  last = now;
}

function run() {
  const move = view && seen && !slow && !stillPreferred();
  if (!move) { cancelAnimationFrame(loop); loop = 0; } else if (!loop) loop = requestAnimationFrame(tick);
}

/** Hasta dónde llega el texto, no la caja: las ondas empiezan después. */
function textRight(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect().right;
}

/** Dónde van ahora y de qué tamaño, en puntos; null si no hay sitio. */
function place(theme) {
  if (isMobile() || currentWorkspace() !== 'home') {
    const host = document.querySelector('.topbar');
    const { right, height: tall } = host.getBoundingClientRect();
    const left = document.getElementById(isMobile() ? 'brand-name' : 'project-name').getBoundingClientRect().right + 12;
    // Las barras de Swiss se confundirían con los iconos: van antes de ellos y enteras.
    const end = theme === 'swiss' ? host.querySelector('.history').getBoundingClientRect().left : right;
    const w = end - left;
    return w < 40 ? null : { host, w, h: tall, off: right - end, ...(theme === 'swiss' ? { unit: 30, fade: [1, 1e4] } : { unit: 60, fade: [w * 0.6, 1e4] }) };
  }
  const host = document.querySelector('.home-main');
  if (!host) return null;
  const title = host.querySelector('h1');
  const box = host.getBoundingClientRect();
  const w = box.right - (title ? textRight(title) : box.left + 280) - 36;
  // Acaban con la fila del título: debajo ya hay texto.
  const tall = Math.min(144, title ? title.parentNode.getBoundingClientRect().bottom + 8 - box.top : 144);
  return w < 160 ? null : { host, w, h: tall, off: 0, unit: 100, fade: [Math.min(300, w * 0.45), 30] };
}

/** Pone las ondas en su sitio: al cambiar de tema, de espacio, de tamaño o de contenido. */
export function refreshWaves() {
  const theme = currentTheme().id;
  const able = !!WAVES[theme] && !!open();
  document.documentElement.toggleAttribute('data-waves', able);
  const at = able ? place(theme) : null;
  view = null;
  if (at) {
    if (canvas.parentNode !== at.host) { at.host.prepend(canvas); resized.disconnect(); resized.observe(at.host); }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const [w, tall] = [Math.round(at.w * dpr), Math.round(at.h * dpr)];
    if (canvas.width !== w || canvas.height !== tall) Object.assign(canvas, { width: w, height: tall });
    Object.assign(canvas.style, { width: `${at.w}px`, height: `${at.h}px`, right: `${at.off}px` });
    view = { ...at, theme, dpr };
    draw();
  } else canvas.remove();
  run();
}

const resized = new ResizeObserver(refreshWaves);

export function initWaves() {
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); programs.clear(); canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', () => { canvas.hidden = false; draw(); });
  onThemeChange(refreshWaves);
  onPrefChange((k) => { if (k === 'reduceMotion') run(); });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', run);
}
