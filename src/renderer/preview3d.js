// Vista previa en 3D: la caja (negra, o transparente con su trasera y sus lomos) cerrada o abierta,
// el disco por las dos caras y el librito, con texturas sacadas del diseño (el mismo motor que
// el PDF y el PNG). Three.js sólo se descarga al abrirla. Medidas en mm.
import { store, usedAssets } from './store.js';
import { h, button, select, toast } from './ui.js';
import { icon } from './icons.js';
import { renderSheet, mountSheet, whenReady, scaledState } from '../shared/render.js';
import { renderTray, fitTray, TRAY } from '../shared/tray.js';
import { renderLabel } from '../shared/disc-label.js';
import { sheetWidth, PANEL_MM } from '../shared/model.js';
import { isMultipage } from '../shared/pages.js';
import { fontCss, loadHtmlToImage } from './font-embed.js';
import { fitScale, fitCols } from './preview.js';
import { sheetConfig } from './printing.js';
import { errorText } from '../shared/error-text.js';

const PX_PER_MM = 96 / 25.4;
const TEX = 1024; // píxeles por lado de cada textura

let THREE = null;
let dlg = null;
let ctx = null; // escena viva mientras el diálogo está abierto

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** Pinta un elemento (en mm) fuera de la vista y lo devuelve como canvas. */
async function elementCanvas(el, wMm, hMm, pxWidth) {
  const lib = await loadHtmlToImage();
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${wMm}mm;height:${hMm}mm`;
  document.body.appendChild(host);
  try {
    mountSheet(host, el);
    await whenReady(host);
    const width = Math.round(wMm * PX_PER_MM);
    const height = Math.round(hMm * PX_PER_MM);
    return await lib.toCanvas(el, { width, height, pixelRatio: pxWidth / width, cacheBust: false, fontEmbedCSS: await fontCss(el, store.state.customFonts), style: { margin: '0' } });
  } finally { host.remove(); }
}

function crop(src, x, y, w, hgt) {
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  c.getContext('2d').drawImage(src, x, y, w, hgt, 0, 0, w, hgt);
  return c;
}

/**
 * Las piezas del diseño actual, pintadas: portada, dorso de la portada (lo que se
 * ve al abrir la caja), páginas 2 y 3 si es un librito, trasera, lomos y pegatina.
 */
async function makeTextures() {
  const { state } = store;
  const assets = usedAssets();
  const canvas = {};
  const fitted = scaledState(state, fitScale, fitCols);
  if (isMultipage(state)) {
    const one = (page) => elementCanvas(renderSheet(fitted, assets, { editor: false, spread: [page] }), PANEL_MM, PANEL_MM, TEX);
    canvas.cover = await one(1);
    canvas.page2 = await one(2);
    canvas.page3 = await one(3);
    canvas.back = await one(state.booklet.pages);
  } else {
    const W = sheetWidth(state);
    const sheet = renderSheet(fitted, assets, { editor: false });
    const full = await elementCanvas(sheet, W, PANEL_MM, Math.round(TEX * (W / PANEL_MM)));
    const side = full.height;
    if (state.booklet.enabled) {
      const coverLeft = state.booklet.coverSide === 'left';
      canvas.cover = crop(full, coverLeft ? 0 : side, 0, side, side);
      canvas.back = crop(full, coverLeft ? side : 0, 0, side, side);
    } else {
      canvas.cover = crop(full, 0, 0, side, side);
    }
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-30000px;top:0';
  document.body.appendChild(probe);
  let back;
  try { back = fitTray(state, assets, { scale: fitScale, cols: fitCols }, (el) => mountSheet(probe, el)); } finally { probe.remove(); }
  const tray = await elementCanvas(renderTray(back, assets), TRAY.w, TRAY.h, Math.round(TEX * (TRAY.w / TRAY.h)));
  const cut = Math.round(tray.width * (TRAY.spine / TRAY.w));
  canvas.spineA = crop(tray, 0, 0, cut, tray.height);
  canvas.spineB = crop(tray, tray.width - cut, 0, cut, tray.height);
  canvas.tray = crop(tray, cut, 0, tray.width - cut * 2, tray.height);
  const cfg = sheetConfig();
  canvas.label = await elementCanvas(renderLabel(state, assets, { diameter: cfg.diameter, hole: cfg.hole, bleed: 0 }), cfg.diameter, cfg.diameter, TEX);
  return { canvas, labelDiameter: cfg.diameter, labelHole: cfg.hole };
}

function texture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// --------------------------------------------------------------- modelos
// Todo está tumbado: x a lo ancho, y hacia arriba y -z hacia la parte de arriba
// del diseño. La vista decide si la pieza se enseña de pie o tumbada.

const HALF = Math.PI / 2;

/** Papel impreso: con algo de luz propia para que el blanco sea blanco desde cualquier lado. */
function paper(map, { color = 0xf4f2ec, side = THREE.FrontSide, roughness = 0.65 } = {}) {
  const base = map ? 0xffffff : color;
  return new THREE.MeshStandardMaterial({ map: map || null, color: base, emissive: base, emissiveMap: map || null, emissiveIntensity: 0.42, roughness, envMapIntensity: 0.45, side });
}

/** Plano con el diseño hacia arriba (o hacia abajo, legible al dar la vuelta a la caja). */
function print(w, d, map, { down = false, color } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paper(map, { color }));
  m.rotation.set(-HALF, down ? Math.PI : 0, 0);
  return m;
}

const box = (w, hgt, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat); m.position.set(x, y, z); return m; };

/** Aro plano mirando hacia arriba o hacia abajo. */
function ring(r1, r2, mat, y, down = false) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 128), mat);
  m.rotation.x = down ? HALF : -HALF;
  m.position.y = y;
  return m;
}

/**
 * Cara grabable: metal con el arco iris de un CD. Los surcos separan la luz
 * según el ángulo (red de difracción de 1,6 µm), así que los colores se mueven
 * al girar el disco, como en uno de verdad.
 */
function dataMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xc3cad2, metalness: 1, roughness: 0.16 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRadial;\nvarying vec3 vAlong;\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRadial = mat3(modelMatrix) * vec3(normalize(position.xy), 0.0);
        vAlong = mat3(modelMatrix) * vec3(-normalize(position.xy).y, normalize(position.xy).x, 0.0);
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRadial;
        varying vec3 vAlong;
        varying vec3 vWorld;
        vec3 hue(float nm) {
          vec3 k = (vec3(nm) - vec3(620.0, 540.0, 455.0)) / vec3(62.0, 48.0, 42.0);
          return exp(-k * k);
        }
        vec3 grating(vec3 light, vec3 view) {
          vec3 h = normalize(light) + view;
          float u = abs(dot(h, normalize(vRadial))) * 1600.0;
          float w = dot(h, normalize(vAlong));
          vec3 c = vec3(0.0);
          for (int n = 1; n < 5; n++) c += hue(u / float(n)) / float(n);
          return c * exp(-w * w * 16.0);
        }`)
      .replace('#include <opaque_fragment>', `
        vec3 toEye = normalize(cameraPosition - vWorld);
        outgoingLight += 0.55 * (grating(vec3(-0.5, 0.8, 0.7), toEye) + 0.7 * grating(vec3(0.9, 0.35, 0.5), toEye)
          + 0.6 * grating(vec3(-0.8, 0.1, -0.7), toEye) + 0.6 * grating(vec3(0.3, -0.6, 0.8), toEye));
        #include <opaque_fragment>`);
  };
  return m;
}

/** Disco de 120 mm: la pegatina por arriba y la cara grabada por abajo. */
function discMesh(tex) {
  const g = new THREE.Group();
  const T = 0.6; // medio grosor
  const silver = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.28 });
  const clear = () => new THREE.MeshStandardMaterial({ color: 0xe8eef4, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.38, side: THREE.DoubleSide });
  // Por arriba: plata, y encima la pegatina.
  g.add(ring(22, 60, silver, T));
  const inner = tex.labelHole / 2;
  g.add(ring(7.5, 22, clear(), T));
  g.add(ring(inner, tex.labelDiameter / 2, paper(tex.map.label, { roughness: 0.5 }), T + 0.12));
  // Por abajo: el centro transparente, el aro de apoyo y la zona grabada.
  g.add(ring(inner, tex.labelDiameter / 2, new THREE.MeshStandardMaterial({ color: 0xd4d7da, roughness: 0.9 }), T - 0.05, true)); // el papel, visto a través del plástico
  g.add(ring(7.5, 22, clear(), -T, true));
  g.add(ring(17, 18.2, new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.2, metalness: 0.4 }), -T - 0.04, true));
  g.add(ring(22, 58.4, dataMaterial(), -T, true));
  g.add(ring(58.4, 60, new THREE.MeshStandardMaterial({ color: 0xaab2bb, metalness: 0.7, roughness: 0.2 }), -T, true));
  for (const [r, side] of [[60, THREE.FrontSide], [7.5, THREE.BackSide]]) {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, T * 2, 128, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfd6dd, metalness: 0.5, roughness: 0.15, side })));
  }
  return g;
}

/** Plástico transparente con el filo marcado. */
function shell(w, hgt, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, hgt, d);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })));
  g.position.set(x, y, z);
  return g;
}

// Cómo es la caja de verdad. Es cosa de las cajas que tenga cada uno, no del diseño:
// se recuerda en el equipo.
const CASE_KEY = 'cdb-3d-case';
const CASES = [{ value: 'black', label: 'Caja negra' }, { value: 'clear', label: 'Transparente, con contraportada' }];
/** 'black' (por fuera y por los bordes, negra), 'clear' (se ven la trasera y los lomos) o 'slim'. */
function caseKind() {
  if ((store.state.box || 'jewel') !== 'jewel') return 'slim';
  try { return localStorage.getItem(CASE_KEY) === 'clear' ? 'clear' : 'black'; } catch { return 'black'; }
}

/** Sin caja (sobre o funda) sólo hay disco y librito. */
const hasCase = () => store.state.box !== 'none';

/** Plancha con las esquinas y los cantos un poco redondeados: así el canto recoge la luz. */
function slab(w, hgt, d, mat, x, y, z, r = 1.2) {
  const e = Math.min(0.35, hgt / 3);
  const [a, b] = [w / 2 - e, d / 2 - e];
  const s = new THREE.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: hgt - 2 * e, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 6 }), mat);
  m.rotation.x = -HALF;
  m.position.set(x, y - hgt / 2 + e, z);
  return m;
}

/**
 * Caja de 142 × 125 mm: normal (10 mm de grosor) o fina (5,2 mm). El disco va en una
 * bandeja negra y la tapa, transparente, lleva la portada; al abrirla se ve por dentro
 * la otra cara (la lista). Con `kind: 'clear'` detrás van la trasera y sus lomos.
 */
function jewelCase(tex, { open = 0, kind = 'black' } = {}) {
  const g = new THREE.Group();
  const OFF = 5.5; // la portada y el disco van corridos: a la izquierda está la bisagra
  const black = new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.5, metalness: 0 });
  const slim = kind === 'slim';
  const top = slim ? 3.2 : 5; // por dónde abre
  if (kind === 'clear') {
    // Fondo transparente y, dentro, la trasera; sus lomos suben por los lados.
    g.add(shell(142, 1, 125, 0, 0.5, 0), shell(1.2, 6.5, 125, 70.4, 4.25, 0), shell(1.2, 6.5, 125, -70.4, 4.25, 0));
    const back = print(138, 118, tex.map.tray, { down: true });
    back.position.y = 1.15;
    g.add(back);
    const up = new THREE.Vector3(0, 0, -1);
    for (const [map, side] of [[tex.map.spineA, 1], [tex.map.spineB, -1]]) {
      const spine = print(6.5, 118, map);
      const across = new THREE.Vector3(0, -side, 0);
      spine.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, new THREE.Vector3(side, 0, 0)));
      spine.position.set(side * 69.3, 4.45, 0);
      g.add(spine);
    }
  } else {
    // Todo de plástico negro liso: por fuera no se ve nada impreso.
    const outer = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.34, metalness: 0, envMapIntensity: 0.7 });
    const wall = slim ? 4.4 : 7.6;
    g.add(slab(142, 1.4, 125, outer, 0, 0.7, 0), slab(1.6, wall, 125, outer, 70.2, wall / 2, 0, 0.3), slab(1.6, wall, 125, outer, -70.2, wall / 2, 0, 0.3),
      slab(139, slim ? 2.6 : 5, 1.4, outer, 0, (slim ? 2.6 : 5) / 2, 61.6, 0.3), slab(139, slim ? 2.6 : 5, 1.4, outer, 0, (slim ? 2.6 : 5) / 2, -61.6, 0.3));
  }
  // Bandeja: suelo, hueco redondo, nervios de la bisagra y botón del centro.
  const tray = new THREE.Group();
  if (slim) { tray.scale.y = 0.55; tray.position.y = 0.3; } // la fina: lo mismo, más plano
  g.add(tray);
  tray.add(box(137.6, 1, 118, black, 0, 2, 0));
  // El hueco es más grande que el borde de arriba y de abajo: se recorta por ahí, como en la bandeja de verdad.
  const rim = new THREE.Shape();
  rim.moveTo(-68.8, -59); rim.lineTo(OFF - 14.7, -59); rim.absarc(OFF, 0, 60.8, -HALF - 0.2437, -Math.PI * 1.5 + 0.2437, true); rim.lineTo(-68.8, 59); rim.closePath();
  const rim2 = new THREE.Shape();
  rim2.moveTo(68.8, 59); rim2.lineTo(OFF + 14.7, 59); rim2.absarc(OFF, 0, 60.8, HALF - 0.2437, -HALF + 0.2437, true); rim2.lineTo(68.8, -59); rim2.closePath();
  for (const shape of [rim, rim2]) {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: false, curveSegments: 64 }), black);
    m.rotation.x = -HALF;
    m.position.y = 2.5;
    tray.add(m);
  }
  for (let i = 0; i < 6; i += 1) tray.add(box(0.9, 0.7, 117, black, -67 + i * 2, 6.2, 0));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(7.1, 7.3, 3.6, 40), black);
  hub.position.set(OFF, 4.3, 0);
  tray.add(hub);
  const disc = discMesh(tex);
  disc.position.set(OFF, slim ? 2.4 : 4, 0);
  g.add(disc);
  // Tapa, con la portada por fuera y su dorso por dentro.
  const lid = new THREE.Group();
  const deep = slim ? 2 : 5; // fondo de la tapa
  lid.position.set(-71, top, 0);
  lid.add(shell(142, 1, 125, 71, deep, 0), shell(142, deep - 1, 1, 71, deep / 2, 62), shell(142, deep - 1, 1, 71, deep / 2, -62));
  const front = print(120, 120, tex.map.cover);
  front.position.set(71 + OFF, deep - 0.65, 0);
  const inside = print(120, 120, tex.map.back, { down: true });
  inside.position.set(71 + OFF, deep - 1.05, 0);
  lid.add(front, inside);
  lid.rotation.z = open;
  g.add(lid);
  g.userData.lid = lid;
  return g;
}

/** Hoja con un poco de curva, impresa por las dos caras. `side`: 1 a la derecha del lomo, -1 a la izquierda. */
function leaf(front, back, side) {
  const S = PANEL_MM;
  const geo = new THREE.PlaneGeometry(S, S, 32, 1);
  geo.translate((side * S) / 2, 0, 0);
  const at = geo.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const t = Math.abs(at.getX(i)) / S;
    at.setZ(i, 13 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.55));
  }
  geo.computeVertexNormals();
  let mirrored = null;
  if (back) { // la cara de atrás se ve del revés: se da la vuelta a la imagen
    mirrored = back.clone();
    mirrored.wrapS = THREE.RepeatWrapping;
    mirrored.repeat.x = -1;
    mirrored.needsUpdate = true;
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, paper(front)), new THREE.Mesh(geo, paper(mirrored, { side: THREE.BackSide })));
  return g;
}

/** Librito abierto (o la hoja suelta, si el proyecto sólo tiene una). */
function bookletOpen(tex) {
  const g = new THREE.Group();
  const m = tex.map;
  if (m.page3) g.add(leaf(m.page2, m.cover, -1), leaf(m.page3, m.back, 1)); // varias páginas: 2 y 3, con la portada y la última detrás
  else if (m.back) g.add(leaf(m.back, null, -1), leaf(m.cover, null, 1)); // una hoja doblada: impresa por fuera
  else { const one = leaf(m.cover, null, 1); one.position.x = -60; g.add(one); }
  return g;
}

// --------------------------------------------------------------- escena

const VIEWS = [
  { id: 'set', label: 'Todo' },
  { id: 'closed', label: 'Caja cerrada' },
  { id: 'open', label: 'Caja abierta' },
  { id: 'disc', label: 'Disco' },
  { id: 'booklet', label: 'Libreto' },
];

/** Estudio con tres focos grandes: es lo que se refleja en el plástico y en el metal. */
function studio(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.MeshBasicMaterial({ color: 0x5a6068, side: THREE.BackSide })));
  const lamp = (w, hgt, power, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp(34, 16, 6, -12, 30, 14);
  lamp(10, 34, 4, 32, 6, 14);
  lamp(10, 30, 3, -32, 4, -10);
  lamp(30, 8, 2, 4, 6, -34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

/** Sombra suave en el suelo, para que la pieza no flote. */
function softShadow() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,.5)'); grad.addColorStop(0.55, 'rgba(0,0,0,.24)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -HALF;
  m.renderOrder = -1;
  return m;
}

/** Libera la geometría y los materiales; las texturas del diseño se guardan para las otras vistas. */
function free(root) {
  root.traverse((o) => { o.geometry?.dispose(); if (o.material) o.material.dispose(); });
}

function buildScene(canvas, tex) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0); // fondo transparente: se ve el del diálogo
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; // sin «tone mapping»: los colores del diseño, tal cual
  const scene = new THREE.Scene();
  const env = studio(renderer);
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, 1, 40, 2500);
  const key = new THREE.DirectionalLight(0xffffff, 0.75);
  key.position.set(-150, 260, 240);
  const front = new THREE.DirectionalLight(0xffffff, 0.9); // va con la cámara: lo que miras siempre está iluminado
  front.position.set(-60, 90, 0);
  front.target.position.set(0, 0, -400);
  camera.add(front, front.target);
  scene.add(key, camera);
  const holder = new THREE.Group();
  scene.add(holder);
  const shadow = softShadow();
  scene.add(shadow);
  tex.map = Object.fromEntries(Object.entries(tex.canvas).filter(([, c]) => c).map(([k, c]) => [k, texture(c)]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion');
  const state = { yaw: -0.5, pitch: 0.75, dist: 420, view: 'closed', auto: !reduce, lid: null, lidTarget: 0 };

  const LID_OPEN = 1.95;
  /** Caja, disco y librito juntos, como en una foto de producto. */
  const everything = () => {
    const g = new THREE.Group();
    const kind = caseKind();
    if (hasCase()) {
      const shut = jewelCase(tex, { kind });
      shut.rotation.x = HALF - 0.16;
      shut.position.set(-42, 1, -34);
      g.add(shut);
    }
    const disc = discMesh(tex);
    disc.rotation.x = HALF - 0.32;
    disc.position.set(hasCase() ? 62 : 0, -4, 12);
    disc.rotation.z = -0.12;
    g.add(disc);
    return g;
  };
  const setView = (id) => {
    const from = state.view;
    state.view = id;
    free(holder);
    holder.clear();
    state.lid = null;
    let obj;
    let floor;
    let size;
    if (id === 'set') {
      obj = everything();
      Object.assign(state, { dist: 420, pitch: 0.2, yaw: 0.16 });
      floor = -63.5; size = [300, 150];
    } else if (id === 'disc') {
      obj = discMesh(tex);
      obj.rotation.x = HALF; // de pie: al girar se ven las dos caras
      Object.assign(state, { dist: 300, pitch: 0.16, yaw: -0.45 });
      floor = -63; size = [130, 34];
    } else if (id === 'booklet') {
      obj = bookletOpen(tex);
      obj.rotation.x = -HALF;
      Object.assign(state, { dist: 470, pitch: 0.85, yaw: -0.35 });
      floor = -2; size = [300, 170];
    } else if (id === 'open') {
      obj = jewelCase(tex, { kind: caseKind(), open: reduce || from !== 'closed' ? LID_OPEN : 0 });
      obj.position.set(30, -52, 0);
      state.lid = obj.userData.lid;
      state.lidTarget = LID_OPEN;
      Object.assign(state, { dist: 540, pitch: 0.62, yaw: 0.3 });
      floor = -53; size = [230, 190];
    } else {
      obj = jewelCase(tex, { kind: caseKind() });
      obj.rotation.x = HALF; // de pie: portada, lomo y trasera al girar
      obj.position.z = -5;
      Object.assign(state, { dist: 350, pitch: 0.2, yaw: -0.55 });
      floor = -63.5; size = [190, 60];
    }
    shadow.position.y = floor;
    shadow.scale.set(size[0], size[1], 1);
    holder.add(obj);
  };

  const resize = () => {
    const w = canvas.clientWidth || 600;
    const hgt = canvas.clientHeight || 400;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
  };
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (state.auto) state.yaw += 0.005;
    if (state.lid) state.lid.rotation.z += (state.lidTarget - state.lid.rotation.z) * 0.08;
    // En pantallas estrechas (móvil en vertical) la cámara se aleja para que quepa.
    const d = state.dist * Math.max(1, 1.25 / camera.aspect);
    camera.position.set(Math.sin(state.yaw) * Math.cos(state.pitch) * d, Math.sin(state.pitch) * d, Math.cos(state.yaw) * Math.cos(state.pitch) * d);
    camera.lookAt(0, 0, 0);
    shadow.visible = camera.position.y > shadow.position.y;
    renderer.render(scene, camera);
  };

  // Girar con el ratón o el dedo, acercar con la rueda o con dos dedos.
  const pointers = new Map();
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); state.auto = false; });
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    if (pointers.size === 2) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) state.dist = Math.min(1200, Math.max(150, state.dist * (pinch / d)));
      pinch = d;
      return;
    }
    state.yaw -= (e.clientX - prev.x) * 0.008;
    state.pitch = Math.min(1.5, Math.max(-1.5, state.pitch + (e.clientY - prev.y) * 0.006));
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const end = (e) => { pointers.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); state.dist = Math.min(1200, Math.max(150, state.dist * (e.deltaY > 0 ? 1.08 : 1 / 1.08))); }, { passive: false });

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  setView(hasCase() ? 'closed' : 'disc');
  loop();
  /** Imagen a buen tamaño (3000 px de ancho), con fondo o sin él. */
  const picture = (background) => {
    const w = 3000;
    const hgt = Math.round(w / camera.aspect);
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(w, hgt, false);
    renderer.render(scene, camera);
    const out = document.createElement('canvas');
    out.width = w; out.height = hgt;
    const g = out.getContext('2d');
    if (background) { g.fillStyle = background; g.fillRect(0, 0, w, hgt); }
    g.drawImage(canvas, 0, 0);
    renderer.setPixelRatio(ratio);
    resize();
    renderer.render(scene, camera);
    return out;
  };
  return {
    state, setView, renderer, picture,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      free(scene);
      for (const t of Object.values(tex.map)) t.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}

export async function open3d() {
  if (!webglAvailable()) {
    toast('Este navegador o equipo no puede mostrar gráficos 3D (WebGL no disponible).', 'warn', 6000);
    return null;
  }
  if (!dlg) {
    dlg = h('dialog', { class: 'p3d-dlg', 'aria-label': 'Vista previa en 3D' });
    dlg.addEventListener('close', () => { ctx?.dispose(); ctx = null; dlg.replaceChildren(); });
    document.body.appendChild(dlg);
  }
  const canvas = h('canvas', { class: 'p3d-canvas', 'aria-label': 'Arrastra para girar; rueda o dos dedos para acercar' });
  const status = h('div', { class: 'p3d-status', text: 'Preparando las texturas del diseño…' });
  const views = h('div', { class: 'seg p3d-views', role: 'radiogroup' });
  const closeBtn = h('button', { type: 'button', class: 'icon ghost', title: 'Cerrar', 'aria-label': 'Cerrar' }, icon('x', { size: 18 }));
  closeBtn.addEventListener('click', () => dlg.close());
  const autoBtn = button('Giro automático', () => { if (ctx) { ctx.state.auto = !ctx.state.auto; autoBtn.classList.toggle('on', ctx.state.auto); } }, { icon: 'rotate', class: 'small', title: 'Giro automático' });
  const snap = button('Guardar imagen', () => {
    if (!ctx) return;
    ctx.picture(ground.value).toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const d = store.state.disc;
      const name = [d.artist, d.title].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Disco';
      Object.assign(document.createElement('a'), { href: url, download: `${name} (3D).png` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }, 'image/png');
  }, { icon: 'download', class: 'small', title: 'Guardar imagen' });
  const ground = select('', [{ value: '', label: 'Fondo transparente' }, { value: '#ffffff', label: 'Fondo blanco' }, { value: '#16171a', label: 'Fondo oscuro' }], () => {});
  ground.setAttribute('aria-label', 'Fondo de la imagen');
  const kindSel = select(caseKind(), CASES, (v) => {
    try { localStorage.setItem(CASE_KEY, v); } catch { /* sin almacenamiento */ }
    ctx?.setView(ctx.state.view);
  });
  kindSel.setAttribute('aria-label', 'Tipo de caja');
  kindSel.title = 'Tipo de caja de la vista 3D';
  dlg.replaceChildren(
    h('div', { class: 'p3d-head' }, h('b', { text: 'Vista previa en 3D' }), views, h('span', { class: 'spacer' }), closeBtn),
    h('div', { class: 'p3d-stage' }, canvas, status),
    h('div', { class: 'p3d-foot' }, (store.state.box || 'jewel') === 'jewel' ? kindSel : null, autoBtn, h('span', { class: 'spacer' }), ground, snap),
    h('p', { class: 'help p3d-help', text: 'Arrastra para girar y usa la rueda o dos dedos para acercar. Los colores de la vista previa son orientativos: el resultado depende del papel y de la impresora.' }));
  dlg.showModal();
  try {
    if (!THREE) THREE = await import('../vendor/three.module.min.js');
    const tex = await makeTextures();
    if (!dlg.open) return null;
    ctx = buildScene(canvas, tex);
    autoBtn.classList.toggle('on', ctx.state.auto);
    status.remove();
    for (const v of VIEWS.filter((x) => hasCase() || !['closed', 'open'].includes(x.id))) {
      const on = v.id === ctx.state.view;
      const b = h('button', { type: 'button', class: `seg-btn${on ? ' on' : ''}`, role: 'radio', 'aria-checked': String(on), text: v.label, 'data-view': v.id });
      b.addEventListener('click', () => {
        ctx.setView(v.id);
        for (const x of views.children) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }
      });
      views.appendChild(b);
    }
    return ctx;
  } catch (err) {
    status.textContent = `No se ha podido preparar la vista 3D. ${errorText(err)}`;
    return null;
  }
}
