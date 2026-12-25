// Vista previa en 3D: la caja slim cerrada o abierta, el disco con su
// pegatina y el librito, con texturas sacadas del diseño (el mismo motor que
// el PDF y el PNG). Three.js sólo se descarga al abrirla. Medidas en mm.
import { store, usedAssets } from './store.js';
import { h, button, toast } from './ui.js';
import { icon } from './icons.js';
import { renderSheet, mountSheet, whenReady, scaledState } from '../shared/render.js';
import { renderLabel } from '../shared/disc-label.js';
import { sheetWidth, PANEL_MM } from '../shared/model.js';
import { isMultipage } from '../shared/pages.js';
import { fontCss, loadHtmlToImage } from './font-embed.js';
import { fitScale, fitCols } from './preview.js';
import { sheetConfig } from './printing.js';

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

/** Texturas del diseño actual: portada, página de la lista y pegatina. */
async function makeTextures() {
  const { state } = store;
  const assets = usedAssets();
  let cover;
  let inside = null;
  const fitted = scaledState(state, fitScale, fitCols);
  if (isMultipage(state)) {
    // Librito de varias páginas: la portada (pág. 1) y su interior (pág. 2).
    const one = (page) => elementCanvas(renderSheet(fitted, assets, { editor: false, spread: [page] }), PANEL_MM, PANEL_MM, TEX);
    cover = await one(1);
    inside = await one(2);
  } else {
    const W = sheetWidth(state);
    const sheet = renderSheet(fitted, assets, { editor: false });
    const full = await elementCanvas(sheet, W, PANEL_MM, Math.round(TEX * (W / PANEL_MM)));
    const side = full.height;
    if (state.booklet.enabled) {
      const coverLeft = state.booklet.coverSide === 'left';
      cover = crop(full, coverLeft ? 0 : side, 0, side, side);
      inside = crop(full, coverLeft ? side : 0, 0, side, side);
    } else {
      cover = crop(full, 0, 0, side, side);
    }
  }
  const cfg = sheetConfig();
  const label = await elementCanvas(renderLabel(state, assets, { diameter: cfg.diameter, hole: cfg.hole, bleed: 0 }), cfg.diameter, cfg.diameter, TEX);
  return { cover, inside, label, labelDiameter: cfg.diameter, labelHole: cfg.hole };
}

function texture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// --------------------------------------------------------------- modelos

/** Disco: plata con la pegatina impresa encima. */
function discMesh(tex) {
  const g = new THREE.Group();
  const silver = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.9, roughness: 0.22 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(7.5, 60, 96), silver);
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);
  const r = tex.labelDiameter / 2;
  const label = new THREE.Mesh(
    new THREE.RingGeometry(tex.labelHole / 2, r, 128),
    new THREE.MeshStandardMaterial({ map: texture(tex.label), roughness: 0.55, metalness: 0 }),
  );
  // Las UV de RingGeometry son planas sobre el diámetro exterior: encajan con la imagen cuadrada.
  label.rotation.x = -Math.PI / 2;
  label.position.y = 0.05;
  g.add(label);
  const under = new THREE.Mesh(new THREE.RingGeometry(7.5, 60, 96), new THREE.MeshStandardMaterial({ color: 0xbfc6cf, metalness: 1, roughness: 0.12, side: THREE.BackSide }));
  under.rotation.x = -Math.PI / 2;
  under.position.y = -1.2;
  g.add(under);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 1.2, 96, 1, true), silver);
  edge.position.y = -0.6;
  g.add(edge);
  return g;
}

function plane(w, hgt, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), mat);
  return m;
}

/** Caja slim (142 × 125 × 5 mm): bandeja negra, tapa transparente y el librito dentro. */
function slimCase(tex, { open = 0 } = {}) {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.45, metalness: 0.1 });
  const clear = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  // Bandeja.
  const tray = new THREE.Mesh(new THREE.BoxGeometry(142, 2.2, 125), black);
  tray.position.y = 1.1;
  g.add(tray);
  // Disco en la bandeja (se ve con la caja abierta).
  const disc = discMesh(tex);
  disc.position.set(5, 2.5, 0); // centrado con el librito
  g.add(disc);
  // Tapa: gira sobre la bisagra de la izquierda.
  const lid = new THREE.Group();
  lid.position.set(-71, 2.4, 0);
  const lidBox = new THREE.Mesh(new THREE.BoxGeometry(142, 2.6, 125), clear);
  lidBox.position.set(71, 1.3, 0);
  lid.add(lidBox);
  const front = plane(120, 120, new THREE.MeshStandardMaterial({ map: texture(tex.cover), roughness: 0.6 }));
  front.rotation.x = -Math.PI / 2;
  front.position.set(71 + 5, 1.4, 0);
  lid.add(front);
  const backFace = plane(120, 120, tex.inside
    ? new THREE.MeshStandardMaterial({ map: texture(tex.inside), roughness: 0.6 })
    : new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }));
  backFace.rotation.x = Math.PI / 2;
  backFace.rotation.z = Math.PI;
  backFace.position.set(71 + 5, 1.2, 0);
  if (tex.inside) backFace.scale.x = -1;
  lid.add(backFace);
  lid.rotation.z = open;
  g.add(lid);
  g.userData.lid = lid;
  return g;
}

/** Librito suelto, abierto en V para ver la portada y la lista. */
function bookletOpen(tex) {
  const g = new THREE.Group();
  const paper = (t) => new THREE.MeshStandardMaterial({ map: t ? texture(t) : null, color: t ? 0xffffff : 0xf2f2ee, roughness: 0.7, side: THREE.FrontSide });
  const back = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.8 });
  const leaf = (t) => {
    const l = new THREE.Group();
    const f = plane(120, 120, paper(t));
    const b = plane(120, 120, back);
    b.rotation.y = Math.PI;
    l.add(f, b);
    return l;
  };
  const right = leaf(tex.cover);
  right.children.forEach((c) => { c.position.x = 60; });
  right.rotation.y = -0.25;
  const left = leaf(tex.inside || tex.cover);
  left.children.forEach((c) => { c.position.x = -60; });
  left.rotation.y = 0.25;
  g.add(left, right);
  return g;
}

// --------------------------------------------------------------- escena

const VIEWS = [
  { id: 'closed', label: 'Caja cerrada' },
  { id: 'open', label: 'Caja abierta' },
  { id: 'disc', label: 'Disco' },
  { id: 'booklet', label: 'Librito' },
];

function buildScene(canvas, tex) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0); // fondo transparente: se ve el del diálogo
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 3000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-150, 300, 200);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe6ff, 1.1);
  rim.position.set(250, 120, -200);
  scene.add(rim);
  const holder = new THREE.Group();
  scene.add(holder);
  const state = { yaw: -0.5, pitch: 0.75, dist: 420, view: 'closed', auto: true, lidTarget: 0, lid: null };

  const setView = (id) => {
    state.view = id;
    holder.clear();
    let obj;
    if (id === 'disc') { obj = discMesh(tex); state.dist = 300; state.pitch = 0.9; } else if (id === 'booklet') {
      obj = bookletOpen(tex); obj.rotation.x = -Math.PI / 2 + 0.2; state.dist = 430; state.pitch = 0.55;
    } else {
      obj = slimCase(tex, { open: id === 'open' ? -1.9 : 0 }); state.dist = id === 'open' ? 520 : 400; state.pitch = 0.75;
      if (id === 'open') obj.position.x = 50;
    }
    holder.add(obj);
  };

  const resize = () => {
    const w = canvas.clientWidth || 600;
    const hgt = canvas.clientHeight || 400;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion');
  if (reduce) state.auto = false;
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (state.auto) state.yaw += 0.004;
    // En pantallas estrechas (móvil en vertical) la cámara se aleja para que quepa.
    const d = state.dist * Math.max(1, 1.25 / camera.aspect);
    camera.position.set(Math.sin(state.yaw) * Math.cos(state.pitch) * d, Math.sin(state.pitch) * d, Math.cos(state.yaw) * Math.cos(state.pitch) * d);
    camera.lookAt(0, 0, 0);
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
    state.pitch = Math.min(1.5, Math.max(-0.2, state.pitch + (e.clientY - prev.y) * 0.006));
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const end = (e) => { pointers.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); state.dist = Math.min(1200, Math.max(150, state.dist * (e.deltaY > 0 ? 1.08 : 1 / 1.08))); }, { passive: false });

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  setView('closed');
  loop();
  return {
    state, setView, renderer,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => { o.geometry?.dispose(); const m = o.material; if (m) { m.map?.dispose(); m.dispose(); } });
      renderer.dispose();
    },
  };
}

export async function open3d() {
  if (!webglAvailable()) {
    toast('Este navegador o equipo no puede mostrar gráficos 3D (WebGL desactivado).', 'warn', 6000);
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
  const autoBtn = button('Girar sola', () => { if (ctx) { ctx.state.auto = !ctx.state.auto; autoBtn.classList.toggle('on', ctx.state.auto); } }, { icon: 'rotate', class: 'small', title: 'Girar sola' });
  const snap = button('Guardar imagen', () => {
    if (!ctx) return;
    const a = document.createElement('a');
    a.href = ctx.renderer.domElement.toDataURL('image/png');
    a.download = 'vista-3d.png';
    a.click();
  }, { icon: 'download', class: 'small', title: 'Guardar imagen' });
  dlg.replaceChildren(
    h('div', { class: 'p3d-head' }, h('b', { text: 'Vista previa en 3D' }), views, h('span', { class: 'spacer' }), autoBtn, snap, closeBtn),
    h('div', { class: 'p3d-stage' }, canvas, status),
    h('p', { class: 'help p3d-help', text: 'Arrastra para girar · rueda o dos dedos para acercar. Es una ayuda para ver el resultado: los colores reales dependen del papel y de la impresora.' }));
  dlg.showModal();
  try {
    if (!THREE) THREE = await import('../vendor/three.module.min.js');
    const tex = await makeTextures();
    if (!dlg.open) return null;
    ctx = buildScene(canvas, tex);
    autoBtn.classList.toggle('on', ctx.state.auto);
    status.remove();
    for (const v of VIEWS) {
      const b = h('button', { type: 'button', class: `seg-btn${v.id === 'closed' ? ' on' : ''}`, role: 'radio', 'aria-checked': String(v.id === 'closed'), text: v.label, 'data-view': v.id });
      b.addEventListener('click', () => {
        ctx.setView(v.id);
        for (const x of views.children) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }
      });
      views.appendChild(b);
    }
    return ctx;
  } catch (err) {
    status.textContent = `No se pudo preparar la vista 3D: ${err.message}`;
    return null;
  }
}
