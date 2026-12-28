// Las ondas de los temas: fórmulas dibujadas en la tarjeta gráfica y siempre en
// movimiento lento. En el ordenador, Inicio las lleva en la cabecera, a la derecha del
// título; los demás espacios y el móvil, en la barra de arriba (las escenas, en el Inicio del
// móvil de pie, en una franja propia). Nunca detrás de un texto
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
uniform highp sampler2D glyphs;  // letras, de menos a más tinta (sólo los temas de LETTERS)
uniform ivec3 cell;  // ancho y alto de cada una, en píxeles, y cuántas hay
vec2 spot(vec2 q) { return (floor(q * unit * dpr / vec2(cell.xy)) + .5) * vec2(cell.xy) / (unit * dpr); }  // centro de la celda de q
float letter(vec2 q, float ink) {  // ink: de 0 (nada) a 1; devuelve lo pintado en q
  ivec2 p = ivec2(q * unit * dpr);
  return texelFetch(glyphs, ivec2(int(clamp(ink, 0., .999) * float(cell.z)) * cell.x + p.x % cell.x, p.y % cell.y), 0).r;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.3) * .3 + noise(p * 4.3 + 1.7) * .15; }
// Una escena escrita con letras: v, cuánta tinta lleva la letra; b, cuánta luz; y el halo que deja alrededor.
vec4 written(vec2 q, vec3 col, float v, float b) { return vec4(col, clamp(max(letter(q, v) * b, .13 * v * b), 0., 1.)); }
float star(vec2 id, float many) {  // estrellas sueltas que titilan
  float n = hash(id * 1.7 + 3.1);
  return step(1. - many, n) * (.35 + .65 * pow(.5 + .5 * sin(t * (.6 + 1.7 * hash(id + 9.)) + n * 900.), 2.));
}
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
  // Las que siguen son escenas de noche escritas con letras: cada celda decide su carácter,
  // su color y su luz. c es el centro de la celda; H y W, el alto y el ancho del dibujo.
  //
  // Tide: una costa vista desde el aire. Cada ola entra, se rompe en la orilla, deja un encaje
  // de espuma que se deshace y se retira por la arena.
  tide: `
vec4 paint(vec2 q, float x, float y) {
  vec2 c = spot(q), id = floor(c * 97.);
  float H = size.y / unit, W = size.x / unit;
  vec2 m = c - vec2(W * .5, H * .5);
  float l = dot(m, vec2(.8, -.6));  // a lo largo de la orilla
  float s = dot(m, vec2(.6, .8)) + .26 * sin(l * 1.2 + .6) + .62 * (noise(vec2(l * 1.5, 3.)) - .5) + .24 * (noise(vec2(l * 4.2, t * .12)) - .5);  // hacia la arena
  float T = t / 7. + .12 * sin(l * .9 + 1.), p = fract(T), k = floor(T);
  float reach = p < .25 ? 1. - smoothstep(.5, 1.25, p + 1.) : p < .5 ? smoothstep(.25, .5, p) : 1. - smoothstep(.5, 1.25, p);
  float shore = .36 * reach - .16;
  float foam = 0.;
  for (int i = 0; i < 2; i++) {  // la ola de ahora y lo que queda de la anterior
    float a = p + float(i), front = mix(-1.25, shore, smoothstep(0., .45, a)), back = front - s;
    vec2 g = vec2(l, s - front * .75) * 3.1 + (k - float(i)) * 5.7;
    g += .9 * vec2(noise(g * .8 + t * .1), noise(g * .8 + 11.)) ;
    float lace = 1. - abs(2. * cloud(g) - 1.) * 2.6;  // hilos con agujeros
    float full = 1. - back / (.16 + .95 * smoothstep(.2, 1.1, a));
    float amount = full * smoothstep(.04, .3, a) * smoothstep(1.8, .55, a);
    foam = max(foam, step(0., back) * smoothstep(.12, .62, amount + (lace - .55) * mix(.35, 1.5, smoothstep(.25, 1., a)) * step(.02, amount)));
  }
  float off = s - shore, n = hash(id), wet = hash(id + k);
  if (off < 0.) {
    foam = max(foam, exp(off * 16.) * (.5 + .4 * n));
    float swell = pow(noise(vec2(l * 1.3 + 4., (s - t * .05) * 5.5) + .5 * noise(c * 5.)), 2.5) * 1.5;
    float near = exp(off * 1.3), sea = swell * mix(.45, 1.15, near);
    float v = max(foam * (.72 + .3 * n), .1 + .5 * sea);
    vec3 water = mix(vec3(.13, .36, .52), vec3(.22, .74, .64), clamp(near * 1.2 + swell * .3, 0., 1.));
    return written(q, mix(water, vec3(.90, .95, .94), smoothstep(.3, .75, foam)), v, max(smoothstep(0., .5, foam), .12 + sea) * smoothstep(0., .3, x) * smoothstep(0., .14, y));
  }
  float spray = step(.62, wet) * exp(-off * 6.) * smoothstep(.3, .5, p) * smoothstep(1.1, .55, p);
  float gold = star(id, .05), patchy = .35 + .8 * cloud(c * 1.3 + 5.);
  float sand = exp(-off * .42) * patchy;
  vec3 col = mix(mix(vec3(.62, .35, .16), vec3(.98, .78, .36), gold), vec3(.80, .93, .90), step(.05, spray));
  return written(q, col, max(max(.12 + .1 * step(.5, n) + .1 * step(.86, n), .52 * gold), .6 * spray), max(max(1.05 * sand, gold * sand * 2.2), spray * 1.6) * smoothstep(0., .3, x) * smoothstep(0., .14, y));
}`,
  // Aurora: cortinas de luz sobre un lago, con sus rayos y sus estrellas.
  aurora: `
vec4 paint(vec2 q, float x, float y) {
  vec2 c = spot(q), id = floor(c * 97.);
  float H = size.y / unit, k = 2.5 / max(H, 1.1);
  float ground = H * (.80 + .05 * sin(c.x * 1.3) + .1 * (cloud(vec2(c.x * 1.8, 2.)) - .5)), lake = H * .86;
  bool wet = c.y > lake;
  vec2 g = vec2(c.x + (wet ? .05 * sin(c.y * 40. + t) : 0.), wet ? 2. * lake - c.y : c.y);
  vec3 sum = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float j = float(i);
    float u = g.x * (.75 + .16 * j) + j * 2.3 + t * (.05 + .015 * j);
    float base = H * (.60 - .11 * j + .19 * sin(u * 1.25) + .09 * sin(u * 2.9 - t * .16));
    float up = (base - g.y) * k;
    float rays = .25 + 1.05 * noise(vec2(u * 9. + 2. * sin(u * 1.7 + t * .12), t * .22 + j * 5.));
    float light = smoothstep(-.09, .05, up) * exp(-max(up, 0.) * (1.15 + .3 * j)) * rays * (.55 + .45 * sin(u * 1.6 + t * .1 + j * 2.));
    sum += max(light, 0.) * mix(j == 1. ? vec3(.86, .28, .72) : vec3(.16, .95, .60), j == 0. ? vec3(.22, .55, .92) : vec3(.62, .26, .90), smoothstep(.0, 1.2, up));
  }
  float lit = max(sum.r, max(sum.g, sum.b)), b = clamp(lit * 1.25, 0., 1.);
  float s = star(id, .03) * step(lit, .3);
  if (!wet && c.y > ground) return written(q, vec3(.10, .22, .30), .3 + .4 * hash(id), .4 * smoothstep(0., .4, x) * smoothstep(0., .1, y));
  if (wet) b *= .35 + .5 * step(.45, noise(vec2(c.x * 3., c.y * 30. - t * .8)));
  vec3 col = mix(sum / max(lit, .001), vec3(1.), .25 * smoothstep(.7, 1.1, lit));
  if (s > 0. && !wet) return written(q, vec3(.85, .93, 1.), .45, s * smoothstep(0., .4, x));
  return written(q, col, .1 + .8 * b, b * smoothstep(0., .4, x) * smoothstep(0., .14, y));
}`,
  // Sakura: un cerezo en flor de noche, que se mece y suelta pétalos.
  sakura: `
float limb(vec2 p, vec2 a, vec2 b, float r0, float r1) { vec2 d = b - a; float u = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * u) - mix(r0, r1, u); }
vec4 paint(vec2 q, float x, float y) {
  vec2 c = spot(q), id = floor(c * 97.);
  float H = size.y / unit, W = size.x / unit, k = max(H, 1.4) / 2.5;
  float wind = sin(t * .5) + .5 * sin(t * 1.1 + 2.);
  vec2 g = (c - vec2(W * .62, H * .94)) / k;  // con el pie del árbol en el origen
  g.x -= .02 * wind * max(-g.y, 0.);
  vec2 r = g;
  float wood = min(min(limb(r, vec2(0., 0.), vec2(.05, -.75), .15 + .12 * smoothstep(-.25, 0., g.y), .085), limb(r, vec2(.05, -.7), vec2(-.75, -1.35), .07, .02)), min(limb(r, vec2(.05, -.7), vec2(.85, -1.4), .065, .02), limb(r, vec2(.05, -.7), vec2(.12, -1.75), .06, .02)));
  wood += .04 * (noise(g * 14.) - .5);
  float crown = 1. - length((g - vec2(.02, -1.52)) / vec2(1.72, .74)) + .75 * (cloud(g * 2.4 + 3.) - .52);
  float puff = noise(g * vec2(3.6, 4.4) + .08 * wind) * .5 + noise(g * 8.5) * .3 + noise(g * 17.) * .2;
  float n = hash(id);
  vec3 col = vec3(0.); float v = 0., b = 0.;
  if (wood < 0.) { col = mix(vec3(.42, .25, .22), vec3(.72, .48, .42), n); v = .35 + .4 * n; b = .95; }
  float bloom = smoothstep(.02, .2, crown) * smoothstep(.33, .47, puff + .08 * n);
  if (bloom > .12) {
    float light = clamp(.42 + 2.3 * (puff - .5) - .5 * (g.y + 1.5) + .25 * (n - .5), 0., 1.) * (.88 + .12 * sin(t * 1.3 + n * 40.));
    col = mix(vec3(.72, .24, .44), vec3(1., .84, .90), light); v = .32 + .66 * light * bloom; b = bloom * (.5 + .7 * light);
  }
  if (b < .2) for (int i = 0; i < 3; i++) {  // pétalos: tres capas que caen a distinta velocidad
    float j = float(i), sz = .22 + .05 * j;
    vec2 f = c + vec2(t * (.16 + .05 * j) + .1 * sin(t * .7 + c.y * 2. + j), -t * (.13 + .05 * j)) + j * 3.7;
    vec2 a = floor(f / sz), o = fract(f / sz) - .5 - .5 * (vec2(hash(a), hash(a + 5.)) - .5);
    float lone = step(.72, hash(a + 21.)) * step(length(o * sz * vec2(1., .7)), .034);
    if (lone > 0.) { col = mix(vec3(.80, .42, .56), vec3(1., .80, .87), hash(a + 2.)); v = .42 + .25 * hash(a + 8.); b = .55 + .3 * hash(a + 4.); }
  }
  float bed = step(H * .93, c.y) * step(.4, n) * smoothstep(2.4, .3, abs(g.x));
  if (b < .2 && bed > 0.) { col = vec3(.78, .42, .55); v = .3 + .3 * n; b = .6 * bed; }
  return written(q, col, v, b * smoothstep(0., .25, x) * smoothstep(0., .06, y));
}`,
  // Moonlight: la luna y su reflejo, que tiembla en el agua.
  moonlight: `
vec4 paint(vec2 q, float x, float y) {
  vec2 c = spot(q), id = floor(c * 97.);
  float H = size.y / unit, W = size.x / unit, r = H * .27, n = hash(id);
  vec2 at = vec2(W * .6, H * .33);
  float sky = H * .64, d = length(c - at) / r;
  float v = 0., b = 0.;
  if (c.y < sky) {
    float halo = exp(-max(d - 1., 0.) * 2.2);
    float veil = cloud(vec2(c.x * .9 - t * .05, c.y * 3.2));
    v = .12 + .3 * halo * veil; b = .5 * halo * veil + star(id, .02) * .8;
    if (star(id, .02) > .4) v = .45;
    if (d < 1.) {
      vec2 g = (c - at) / r;
      float seas = smoothstep(.42, .66, cloud(g * 1.7 + 4.2)), limb = sqrt(1. - d * d);
      v = clamp((.55 + .45 * limb) * (1. - .55 * seas) + .12 * (n - .5), .2, 1.);
      b = (.55 + .45 * limb) * (1. - .35 * seas) * (1. - .5 * smoothstep(.55, .75, veil) * smoothstep(-.2, .9, g.y));
    }
  } else {
    float deep = (c.y - sky) / (H - sky);
    float wave = noise(vec2(c.x * mix(5., 2.2, deep) + sin(t * .3 + c.y * 9.), c.y * mix(34., 15., deep) - t * .9));
    float path = exp(-pow((c.x - at.x + .12 * sin(c.y * 13. + t * .8)) / (r * mix(.6, 1.35, deep)), 2.));
    float glint = smoothstep(.72 - .5 * path, .95 - .4 * path, wave);
    v = .14 + .8 * glint * path + .2 * glint; b = .10 + glint * (.22 + .95 * path);
  }
  return written(q, mix(vec3(.45, .53, .64), vec3(.95, .96, .94), clamp(b * 1.2, 0., 1.)), v, b * smoothstep(0., .4, x) * smoothstep(0., .14, y));
}`,
  // Fireworks: palmeras de fuego que se abren, caen y se apagan sobre el agua.
  fireworks: `
vec4 paint(vec2 q, float x, float y) {
  vec2 c = spot(q), id = floor(c * 97.);
  float H = size.y / unit, W = size.x / unit, sea = H * .86, n = hash(id);
  vec3 tint[5] = vec3[5](vec3(1., .78, .36), vec3(1., .48, .52), vec3(1., .86, .58), vec3(.42, .82, .92), vec3(.80, .56, 1.));
  vec3 sum = vec3(0.), glow = vec3(0.);
  float v = 0.;
  for (int i = 0; i < 5; i++) {
    float j = float(i), T = t / 6.5 + j * .37, k = floor(T), a = fract(T) * 6.5;
    float h1 = hash(vec2(k, j)), h2 = hash(vec2(j, k + 7.)), big = H * mix(.30, .52, h2);
    vec2 at = vec2(W * (.24 + .16 * j + .1 * h1), H * mix(.28, .46, hash(vec2(k + 3., j))));
    vec3 hue = tint[int(pow(hash(vec2(k, j + 4.)), 1.5) * 4.99)];
    if (a < 1.1) {  // sube
      float u = a / 1.1, yy = mix(sea, at.y, 1. - (1. - u) * (1. - u));
      float up = step(abs(c.x - at.x), .035) * step(yy, c.y) * exp(-(c.y - yy) * 7.) * step(c.y, sea);
      sum += up * vec3(1., .8, .5); v = max(v, up * .5);
      continue;
    }
    a -= 1.1;
    vec2 g = c - at; g.y -= .035 * a * a * H * .5;
    float R = big * (1. - exp(-2.1 * a)), d = length(g), life = smoothstep(4.6, 1.2, a);
    float rays = 30. + floor(14. * h1), turn = atan(g.y, g.x) / 6.28318 * rays;
    float ray = hash(vec2(floor(turn), k + j * 13.)), tip = R * (.62 + .38 * ray);
    float line = smoothstep(.5, .1, abs(fract(turn) - .5) * min(1., d * rays * .16));
    float body = step(d, tip) * exp(-(tip - d) / (big * mix(.8, .42, clamp(a / 3., 0., 1.)))) * line * .85;
    float spark = smoothstep(.07, .0, abs(d - tip)) * line * step(.35, ray) * 1.1;
    float shine = (body + spark) * life * (.7 + .5 * step(.4, hash(id + floor(t * 9.))) * smoothstep(1., 3., a) + .3 * smoothstep(1., 0., a));
    shine += exp(-d * 7.) * exp(-a * 3.) * 2.;
    sum += shine * mix(hue, vec3(1., .97, .9), clamp(spark * life * .6 + exp(-a * 3.), 0., 1.));
    v = max(v, shine);
    glow += hue * life * exp(-pow((c.x - at.x) / big, 2.));
  }
  if (c.y > sea) {
    float wave = noise(vec2(c.x * 6. + sin(t * .5), c.y * 36. - t * .9));
    float g = smoothstep(.45, .85, wave);
    sum = glow * g * .8 + vec3(.12, .14, .22); v = .15 + .5 * g * max(glow.r, max(glow.g, glow.b));
  } else if (c.y > sea - .1) {  // las luces de la otra orilla
    float w = step(.72, n) * (.5 + .5 * hash(id + 2.));
    sum += vec3(1., .74, .38) * w; v = max(v, w * .45);
  } else {
    float s = star(id, .012) * step(v, .1);
    sum += vec3(.7, .75, .9) * s * .7; v = max(v, s * .4);
  }
  float b = max(sum.r, max(sum.g, sum.b));
  return written(q, sum / max(b, .001), v, min(b, 1.) * smoothstep(0., .3, x) * smoothstep(0., .1, y));
}`,
  // Phosphor: ceros, unos y signos que se encienden al pasar una onda por la pantalla.
  phosphor: `
vec4 paint(vec2 q, float x, float y) {
  vec2 c = spot(q), id = floor(c * 97.);
  float h = min(size.y, 144.) / unit;
  float mid = h * .5 + h * .3 * sin(c.x * 1.5 - t * .55) * sin(c.x * .37 + t * .17) + h * .09 * sin(c.x * 5.1 + t * .9);
  float d = abs(c.y - mid) / h;
  float tail = exp(-d * 7.);  // la estela del haz
  float n = hash(id + floor(t * 3. + hash(id) * 9.));
  float v = tail * (.65 + .5 * n) + .1 * step(.9, n);
  vec3 col = mix(vec3(.09, .42, .21), mix(vec3(.30, 1., .53), vec3(.9, 1., .93), smoothstep(.75, 1., tail)), smoothstep(.1, .6, v));
  float scan = mix(1., .72, step(.5, fract(q.y * unit / 3.)));
  return vec4(col, letter(q, v) * scan * x * smoothstep(0., .4, y));
}`,
  // Riso: dos tintas en puntos, cada una con su trama y su ola; donde se pisan, oscurecen.
  riso: `
float screen(vec2 q, float a, float v) {
  mat2 m = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec2 g = m * q / .085;
  return edge((length(fract(g) - .5) - v * .74) * .085 / PX) * step(.06, v);
}
vec4 paint(vec2 q, float x, float y) {
  float a = q.y - .55 - .24 * sin(q.x * 1.25 - t * .3) - .1 * sin(q.x * 2.7 + t * .22);
  float b = q.y - .8 - .26 * sin(q.x * .95 + t * .24 + 2.) - .08 * sin(q.x * 3.1 - t * .27);
  float blue = screen(q, .26, x * y * smoothstep(.62, 0., abs(a)));
  float coral = screen(q, 1.31, x * y * smoothstep(.55, 0., abs(b)));
  vec3 col = mix(vec3(1.), vec3(.17, .25, .75), blue) * mix(vec3(1.), vec3(.95, .36, .27), coral);
  return vec4(col, max(blue, coral));
}`,
};

/** Temas escritos con letras: de menos a más tinta, y tamaño de cada una en puntos. */
const SCENE = [' .:-+*xo%08@', 5, 8];
const LETTERS = { tide: SCENE, aurora: SCENE, sakura: SCENE, moonlight: SCENE, fireworks: SCENE, phosphor: [' .:;!10?$#', 8, 13] };
/** Los temas que son una escena entera, no una onda. */
const SCENES = new Set(Object.keys(LETTERS).filter((id) => LETTERS[id] === SCENE));
/** Las letras en una tira, al tamaño justo de la pantalla: se copian punto por punto y salen nítidas. */
function letterStrip([chars, w, hh], dpr) {
  const [cw, ch] = [Math.round(w * dpr), Math.round(hh * dpr)];
  const c = h('canvas', { width: cw * chars.length, height: ch });
  const g = c.getContext('2d');
  g.fillRect(0, 0, c.width, ch);
  g.fillStyle = '#fff';
  g.font = `${Math.round(hh * 0.98 * dpr)}px "JetBrains Mono", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...chars].forEach((x, i) => g.fillText(x, (i + 0.5) * cw, ch * 0.54));
  return { image: c, cell: [cw, ch, chars.length] };
}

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
  const at = Object.fromEntries(['size', 'dpr', 't', 'unit', 'fade', 'cell'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  let [strip, at_dpr, cell] = [null, 0, null];
  return ({ w, h, dpr, t, unit, fade }) => {
    if (LETTERS[theme] && at_dpr !== dpr) {
      const made = letterStrip(LETTERS[theme], dpr);
      strip ||= gl.createTexture();
      [at_dpr, cell] = [dpr, made.cell];
      gl.bindTexture(gl.TEXTURE_2D, strip);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, made.image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pr);
    if (strip) { gl.bindTexture(gl.TEXTURE_2D, strip); gl.uniform3i(at.cell, ...cell); }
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
  // En el móvil de pie, las escenas tienen su propia franja encima de Inicio.
  if (isMobile() && currentWorkspace() === 'home' && SCENES.has(theme) && window.innerHeight > window.innerWidth) {
    const host = document.querySelector('.ws-home');
    const w = host?.clientWidth || 0;
    return w < 40 ? null : { host, w, h: 176, off: 0, unit: 100, fade: [w * 0.12, 30] };
  }
  if (isMobile() || currentWorkspace() !== 'home') {
    const host = document.querySelector('.topbar');
    const { right, height: tall } = host.getBoundingClientRect();
    const left = document.getElementById(isMobile() ? 'brand-name' : 'project-name').getBoundingClientRect().right + 12;
    // Las barras de Swiss se confundirían con los iconos: van antes de ellos y enteras. Y las
    // letras y los puntos, en cuanto hay sitio; en el móvil van detrás, más rebajadas.
    const before = theme === 'swiss' || (!isMobile() && (theme === 'riso' || !!LETTERS[theme]));
    const end = before ? host.querySelector('.history').getBoundingClientRect().left : right;
    const w = end - left;
    return w < 40 ? null : { host, w, h: tall, off: right - end, soft: before && theme !== 'swiss', ...(theme === 'swiss' ? { unit: 30, fade: [1, 1e4] } : { unit: 60, fade: [w * 0.6, 1e4] }) };
  }
  const host = document.querySelector('.home-main');
  if (!host) return null;
  const title = host.querySelector('h1');
  const box = host.getBoundingClientRect();
  const w = box.right - (title ? textRight(title) : box.left + 280) - 36;
  // Acaban con la fila del título: debajo ya hay texto.
  const most = SCENES.has(theme) ? 270 : 144; // las escenas necesitan más sitio (spaces.css se lo hace)
  const tall = Math.min(most, title ? title.parentNode.getBoundingClientRect().bottom + 8 - box.top : 144);
  return w < 160 ? null : { host, w, h: tall, off: 0, unit: 100, fade: [Math.min(300, w * 0.45), 30] };
}

/** Pone las ondas en su sitio: al cambiar de tema, de espacio, de tamaño o de contenido. */
export function refreshWaves() {
  const theme = currentTheme().id;
  const able = !!WAVES[theme] && !!open();
  if (able) document.documentElement.dataset.waves = SCENES.has(theme) ? 'scene' : ''; else delete document.documentElement.dataset.waves;
  const at = able ? place(theme) : null;
  view = null;
  if (at) {
    if (canvas.parentNode !== at.host) { at.host.prepend(canvas); resized.disconnect(); resized.observe(at.host); }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const [w, tall] = [Math.round(at.w * dpr), Math.round(at.h * dpr)];
    if (canvas.width !== w || canvas.height !== tall) Object.assign(canvas, { width: w, height: tall });
    Object.assign(canvas.style, { width: `${at.w}px`, height: `${at.h}px`, right: `${at.off}px`, maskImage: at.soft ? 'linear-gradient(to left, transparent, #000 48px)' : '' });
    view = { ...at, theme, dpr };
    draw();
  } else canvas.remove();
  run();
}

const resized = new ResizeObserver(refreshWaves);

export function initWaves() {
  // Hasta que llega la tipografía de las letras se dibujan con la del sistema.
  document.fonts?.load('16px "JetBrains Mono"').then(() => { for (const id of Object.keys(LETTERS)) programs.delete(id); draw(); }).catch(() => {});
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); programs.clear(); canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', () => { canvas.hidden = false; draw(); });
  onThemeChange(refreshWaves);
  onPrefChange((k) => { if (k === 'reduceMotion') run(); });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', run);
}
