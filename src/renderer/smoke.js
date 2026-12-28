// Prueba automática de humo (npm run smoke): recorre la app con el
// proyecto de ejemplo, hace capturas y exporta PDF y PNG.
import { store, commit, undo, usedAssets } from './store.js';
import { switchTemplate } from './panels/design.js';
import { drawCover, drawSticker } from './example.js';
import { addAsset } from './store.js';
import { currentStyle, syncGroups } from '../shared/model.js';
import { makeTrack } from '../shared/tracklist.js';
import { seeded } from '../shared/templates/common.js';
import { lastAnalysis, fitScale, fitCols } from './preview.js';
import { addLayer, selectLayer } from './panels/layers.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Títulos de ejemplo de longitudes variadas para el disco largo. */
const WORDS = ['Amor', 'Noche', 'Ciudad', 'Fuego', 'Mar', 'Luna', 'Caballo', 'Domingo', 'Verano', 'Eléctrico', 'Despacio', 'Corazón', 'Ruido', 'Cielo', 'Bailar', 'Para', 'de', 'la', 'en', 'Siempre'];
function longAlbum(n) {
  const r = seeded(42);
  return Array.from({ length: n }, (_, i) => {
    const words = 1 + Math.floor(r() * 4);
    let title = Array.from({ length: words }, () => WORDS[Math.floor(r() * WORDS.length)]).join(' ');
    if (i % 9 === 4) title += ' (Remix)';
    if (i % 13 === 7) title += ' (feat. Alguien Muy Famoso)';
    return makeTrack(title, 120 + Math.floor(r() * 180));
  });
}

/** Modo disco largo: CDBOOK_SMOKE_LONG=45 npm run smoke */
async function runLong(n, showTab) {
  const report = { steps: [], errors: [], long: {} };
  commit((s) => { s.tracks = longAlbum(n); s.images.stickers = []; }, { rebuild: true });
  const { TEMPLATES } = await import('../shared/templates/index.js');
  for (const auto of [false, true]) {
    commit((s) => { s.autoFit = auto; }, { rebuild: true });
    for (const t of TEMPLATES) {
      switchTemplate(t.id);
      showTab('design');
      await wait(350);
      report.long[`${auto ? 'auto' : 'sin'}:${t.id}`] = { scale: fitScale, cols: fitCols, vertical: lastAnalysis.vertical, titles: lastAnalysis.overflow.length };
      if (auto) {
        const res = await window.api.exportPng({ state: store.state, assets: usedAssets(), suggestedName: `largo-${t.id}`, fitScale, fitCols });
        report.steps.push({ name: `largo-${t.id}`, ok: !!res });
      }
    }
  }
  await window.api.smokeDone(report);
}

export async function runSmoke({ commands, showTab, exportPdf, exportLabelsPdf, exportLabelPng, exportTray, setWorkspace, setTool, setSurface, selectText }) {
  const longN = await window.api.smokeLong();
  if (longN) { window.confirm = () => true; await wait(1200); await runLong(longN, showTab); return; }
  const report = { steps: [], errors: [] };
  window.confirm = () => true; // sin diálogos bloqueantes durante la prueba
  window.addEventListener('error', (e) => {
    // Aviso benigno de Chromium al redimensionar.
    if (!/ResizeObserver loop/.test(e.message)) report.errors.push(String(e.message));
  });
  const step = async (name, fn) => {
    console.log('paso', name);
    try {
      await fn();
      await wait(700);
      report.steps.push({ name, ok: true, warnings: document.getElementById('warnings').innerText.split('\n').filter(Boolean) });
      await window.api.smokeCapture(name);
    } catch (err) {
      report.steps.push({ name, ok: false, error: String(err?.stack || err) });
    }
  };
  const exp = async (kind, name) => {
    const payload = { state: store.state, assets: usedAssets(), suggestedName: name, fitScale, fitCols };
    const res = kind === 'pdf' ? await window.api.exportPdf(payload) : await window.api.exportPng(payload);
    report.steps.push({ name: `export-${kind}-${name}`, ok: !!res, result: res });
  };

  await wait(1200);
  // Inicio, los trece temas y el asistente de proyecto.
  await step('00-inicio', async () => { setWorkspace('home'); await wait(1500); if (!document.querySelector('.home-tpl')) throw new Error('no salen las plantillas'); });
  await step('00-ajustes', async () => {
    document.querySelector('[data-cmd="settings"]').click();
    await wait(600);
    const b = document.getElementById('check-updates');
    if (!b) throw new Error('falta «Buscar actualizaciones»');
    b.scrollIntoView();
  });
  document.querySelector('.settings-dlg')?.close();
  await step('00-asistente', async () => {
    document.querySelector('.home-action.primary').click();
    await wait(600);
    if (!document.querySelector('dialog.wizard[open]')) throw new Error('no se abre el asistente');
  });
  document.querySelector('dialog.wizard')?.close();
  setWorkspace('design');
  {
    const { THEMES, setTheme, themeChoice } = await import('./theme.js');
    const before = themeChoice();
    for (const th of THEMES) {
      await step(`00-tema-${th.id}`, () => { setTheme(th.id); if (document.documentElement.dataset.theme !== th.id) throw new Error('no cambia'); });
    }
    // Las ondas de cada tema se dibujan (si aquí hay WebGL).
    if (document.createElement('canvas').getContext('webgl2')) await step('00-ondas', async () => {
      const { WAVES, refreshWaves } = await import('./waves.js');
      setWorkspace('home');
      await wait(400);
      for (const id of Object.keys(WAVES)) {
        setTheme(id);
        refreshWaves();
        const c = document.querySelector('.home-main > canvas.waves');
        const gl = c.getContext('webgl2');
        const px = new Uint8Array(c.width * c.height * 4);
        gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        // Las de Titanium son líneas finas: en una ventana pequeña cubren un 8 %. Sin pintar, 0.
        const share = px.filter((v, i) => i % 4 === 3 && v > 40).length / (c.width * c.height);
        if (share < 0.04) throw new Error(`las de ${id} no pintan (${c.width} × ${c.height}, ${(share * 100).toFixed(1)} %)`);
      }
    });
    setWorkspace('design');
    setTheme(before);
  }
  // Todas las herramientas con todas las partes del disco: ninguna se queda en blanco.
  await step('00-herramientas', async () => {
    const { TOOLS } = await import('./workspace.js');
    for (const sf of ['list', 'cd', 'tray', 'spine']) {
      setSurface(sf);
      for (const tl of TOOLS.filter((x) => x.id !== 'props')) {
        setTool(tl.id);
        await wait(60);
        if (!document.getElementById('tool-body').childElementCount) throw new Error(`${tl.id} vacía con ${sf}`);
      }
      if (!document.getElementById('inspector').textContent.trim()) throw new Error(`propiedades vacías con ${sf}`);
    }
    setSurface('list');
  });
  await step('01-cabecera-lista', () => showTab('disc'));
  await step('02-canciones', () => showTab('tracks'));
  await step('03-ticket-avisos', () => { switchTemplate('ticket'); showTab('design'); });
  report.overflowBefore = lastAnalysis.overflow.map((o) => `${o.title} -> ${o.suggestion}`);
  await step('04-ticket-abreviado', () => {
    const btn = [...document.querySelectorAll('#warnings button')].find((b) => /todas/i.test(b.textContent))
      || document.querySelector('#warnings button');
    btn?.click();
  });
  report.overflowAfter = lastAnalysis.overflow.length;
  await exp('pdf', 'ticket');
  await exp('png', 'ticket');
  await step('05-ticket-qr', () => commit((s) => { s.styles.ticket = { ...currentStyle(s), codeType: 'qr', codeContent: 'https://open.spotify.com' }; }, { rebuild: 'design' }));
  await step('06-sticker-seleccionado', async () => {
    // El ejemplo ya no trae stickers: se añade uno para probarlos.
    addAsset('img_sticker_smoke', drawSticker('#2bb3d9'));
    commit((s) => { s.images.stickers = [{ id: 'st_smoke', asset: 'img_sticker_smoke', name: 'globo.png', x: 99, y: 11.5, w: 14, rot: -8, shadow: true, flip: false, opacity: 1 }]; }, { rebuild: true });
    switchTemplate('header-list');
    showTab('images');
    await wait(300);
    const el = document.querySelector('.cdb-sticker');
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
    window.dispatchEvent(new PointerEvent('pointerup'));
  });
  await step('07-librito', () => {
    const id = 'img_cover_smoke';
    addAsset(id, drawCover());
    commit((s) => { s.images.cover = id; s.booklet.enabled = true; }, { rebuild: true });
    showTab('booklet');
  });
  await exp('pdf', 'librito');
  await exp('png', 'librito');
  // Otras resoluciones y JPEG; hoja de calibración.
  {
    const payload = { state: store.state, assets: usedAssets(), fitScale, fitCols };
    const jpg = await window.api.exportPng({ ...payload, suggestedName: 'librito-150', dpi: 150, format: 'jpg', quality: 90 });
    report.steps.push({ name: 'export-jpg-150', ok: !!jpg && jpg.width === Math.round(240 / 25.4 * 150), result: jpg });
    const big = await window.api.exportPng({ ...payload, suggestedName: 'librito-600', dpi: 600 });
    report.steps.push({ name: 'export-png-600', ok: !!big && big.width === Math.round(240 / 25.4 * 600), result: big });
    report.steps.push({ name: 'export-calibracion', ok: !!(await window.api.exportCalibration()) });
  }
  // Editor libre: un texto con campos, una forma girada y un QR; se exportan.
  await step('07-capas', async () => {
    showTab('layers');
    addLayer('text', { text: '{artista}', size: 26, weight: 800, upper: true, x: 60, y: 104, w: 100, color: '#ffffff', bg: '#111111', pad: 1.5 });
    addLayer('rect', { x: 100, y: 20, w: 24, h: 10, rot: -12, fill: '#e2766b', radius: 2 });
    addLayer('qr', { x: 104, y: 100, w: 18, h: 18, content: 'https://example.com' });
    await wait(300);
    if (document.querySelectorAll('#sheet-host .cdb-layer').length !== 3) throw new Error('no se ven las capas');
    if (!/Artista/i.test(document.querySelector('#sheet-host .cdb-layer-text').textContent)) throw new Error('el texto no rellena {artista}');
  });
  await exp('png', 'capas');
  await exp('pdf', 'capas');
  // Formas unidas, y esa forma como marco de una foto (en el PDF, recortada como en pantalla).
  await step('07-marco', async () => {
    const { uniteLayers, setFrame } = await import('./shape-tools.js');
    const ids = [addLayer('rect', { x: 40, y: 50, w: 36, h: 36 }), addLayer('ellipse', { x: 62, y: 62, w: 34, h: 34 })].map((l) => l.id);
    uniteLayers(ids);
    const made = store.state.layers.at(-1);
    if (made.shape !== 'custom' || Math.abs(made.w - 57) > 0.3 || Math.abs(made.h - 47) > 0.3) throw new Error(`la unión mide ${made.w} × ${made.h}`);
    const photo = addLayer('image', { asset: store.state.images.background, x: 90, y: 70, w: 40, h: 40, view: { x: 100, y: 50, z: 1.5, r: 1.5 }, stroke: '#111111', strokeW: 0.6 });
    setFrame(photo.id, 'heart');
    await wait(300);
    if (!document.querySelector(`#sheet-host [data-layer-id="${photo.id}"] > div`).style.clipPath) throw new Error('la foto no se recorta con el marco');
  });
  await exp('png', 'marco');
  await exp('pdf', 'marco');
  // Tipografía subida por el usuario (un archivo incluido con otro nombre) y SVG.
  await step('07-fuente-propia', async () => {
    const url = await fetch(new URL('../vendor/fonts/anton-latin-400-normal.woff2', import.meta.url)).then((r) => r.blob())
      .then((b) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }));
    addAsset('font_smoke', url);
    commit((s) => {
      s.userFonts = [{ family: 'Letra Subida', weight: 400, style: 'normal', format: 'woff2', asset: 'font_smoke', file: 'subida.woff2' }];
      const l = s.layers.find((x) => x.type === 'text');
      if (l) l.font = 'Letra Subida';
    }, { rebuild: 'fonts' });
    await wait(600);
    if (!document.fonts.check("12px 'Letra Subida'")) throw new Error('no carga la tipografía subida');
  });
  await exp('png', 'fuente-propia');
  report.steps.push({ name: 'export-svg', ok: !!(await commands['export-svg']()) });
  selectLayer(null);
  for (let i = 0; i < 4; i += 1) undo();
  // Explorador de estilos: todas las plantillas, filtro «oscuros» y azul, aplicar el primero.
  await step('07-explorador-estilos', async () => {
    const { openStyleExplorer } = await import('./style-explorer.js');
    openStyleExplorer({ scope: 'all' });
    await wait(400);
    document.querySelector('.sx-dlg [data-mood="oscuro"]').click();
    document.querySelector('.sx-dlg .sx-hue[aria-label="Azul"]').click();
    await wait(1200);
    const n = Number(document.querySelector('.sx-count').textContent.match(/\d+/)?.[0]);
    report.estilosFiltrados = n;
    if (!n) throw new Error('el filtro no deja ningún estilo');
    const card = document.querySelector('.sx-dlg .sx-card');
    card.click();
    await wait(400);
    document.querySelector('.sx-p-actions .primary').click();
    await wait(400);
  });
  document.querySelector('dialog.sx-dlg')?.close();
  undo();
  // Vista 3D: se abre, prueba las cuatro vistas y se cierra (si hay WebGL).
  await step('07-vista-3d', async () => {
    const { open3d, webglAvailable } = await import('./preview3d.js');
    if (!webglAvailable()) { report.webgl = false; return; }
    const ctx = await open3d();
    if (!ctx) throw new Error('no se abre la vista 3D');
    for (const v of ['open', 'disc', 'booklet', 'closed']) { ctx.setView(v); await wait(250); }
  });
  document.querySelector('dialog.p3d-dlg')?.close();
  // Librito de 8 páginas: la lista en la 3, un texto en la 6, PDF montado y PNG de un pliego.
  await step('07-librito-8', async () => {
    showTab('booklet');
    commit((s) => { s.booklet.pages = 8; s.booklet.listPage = 3; }, { rebuild: 'booklet' });
    addLayer('text', { panel: 'p6', text: 'Página seis', size: 22, x: 60, y: 60 });
    await wait(500);
    if (document.querySelectorAll('#spread-nav .strip-card.spread-btn').length !== 5) throw new Error('no salen los 5 pliegos');
    if (!document.querySelector('#sheet-host .cdb-panel-list')) throw new Error('no se ve la lista en su pliego');
  });
  {
    const payload = { state: store.state, assets: usedAssets(), fitScale, fitCols, spread: [6, 7] };
    const pdf = await window.api.exportPdf({ ...payload, suggestedName: 'librito-8' });
    report.steps.push({ name: 'export-pdf-librito-8', ok: !!pdf, result: pdf });
    const png = await window.api.exportPng({ ...payload, suggestedName: 'librito-8-p6-7', dpi: 150 });
    report.steps.push({ name: 'export-png-pliego', ok: !!png && png.width === Math.round(240 / 25.4 * 150), result: png });
  }
  selectLayer(null);
  undo(); undo();
  // Colores de la portada: sacar y aplicar.
  await step('07-colores-portada', async () => {
    setTool('colors');
    await wait(200);
    for (let i = 0; i < 20 && !document.querySelector('.pal-row'); i += 1) await wait(150);
    document.querySelectorAll('.pal-row')[2]?.click();
    await wait(200);
    [...document.querySelectorAll('#tool-body button')].find((b) => /Aplicar estos colores/.test(b.textContent))?.click();
    if (!document.querySelector('.pal-row')) throw new Error('no salen los colores');
  });
  undo();
  report.steps.push({ name: 'export-trasera', ok: !!(await exportTray()) });
  await step('07a-trasera', () => setSurface('tray'));
  // Imprimir: librito y trasera en el mismo PDF, dos copias en papel Carta.
  const printView = async (id) => {
    setWorkspace('print');
    document.querySelector(`[data-print="${id}"]`).click();
    return printPages();
  };
  // Sólo las páginas ya puestas: mientras se monta otra vista hay una copia en `.print-work`.
  const printPages = async () => {
    await wait(600);
    for (let i = 0; i < 80 && (document.querySelector('#print-stage .print-work') || !document.querySelector('#print-stage .print-fig')); i += 1) await wait(100);
    return document.querySelectorAll('#print-stage .print-fig .print-page').length;
  };
  await step('07a2-imprimir-librito', async () => {
    const first = await printView('booklet');
    if (first !== 1) throw new Error(`portada y trasera juntas: se esperaba 1 página y hay ${first}`);
    document.querySelector('[data-layout]:not([data-layout="pair"])').click();
    const n = await printPages();
    if (n !== 2) throw new Error(`librito y trasera por separado: se esperaban 2 páginas y hay ${n}`);
  });
  report.steps.push({ name: 'export-pdf-conjunto', ok: !!(await exportPdf({ parts: ['booklet', 'tray'], suggestedName: 'conjunto' })) });
  report.steps.push({ name: 'export-pdf-carta-2', ok: !!(await window.api.exportPdf({ state: { ...store.state, booklet: { ...store.state.booklet, enabled: false } }, assets: usedAssets(), suggestedName: 'carta-2', fitScale, fitCols, print: { paper: 'letter', copies: 2, marks: true } })) });
  // Portada (o interior) y trasera juntas en un folio de pie.
  await step('07a2b-imprimir-juntas', async () => {
    await printView('booklet');
    document.querySelector('[data-layout="pair"]').click();
    await printPages();
    const pages = document.querySelectorAll('#print-stage .print-fig .print-page');
    if (pages.length !== 1 || !pages[0].querySelector('.cdb-spine')) throw new Error('la portada y la trasera no salen en el mismo folio');
  });
  report.steps.push({ name: 'export-pdf-juntas', ok: !!(await exportPdf({ parts: ['pair'], suggestedName: 'juntas' })) });
  document.querySelector('[data-layout]').click();
  await step('07a3-imprimir-calibracion', () => printView('calibration'));
  // Pegatina: hoja de 3 nueva, eligiendo la 2 y la 3 sobre la hoja a escala.
  const { sheetConfig, chooseSheet, setSheet, printer, setPrinter, markPrinted, labelPayload } = await import('./printing.js');
  chooseSheet('a4-3');
  const tap = async (i) => { document.querySelectorAll('#print-stage .label-map .slot')[i].dispatchEvent(new MouseEvent('click', { bubbles: true })); await wait(500); };
  await step('07b-pegatina', async () => {
    await printView('label');
    await tap(0); // la 1 viene elegida: se quita
    await tap(1);
    await tap(2);
  });
  report.labelSlots = sheetConfig().selected;
  // Asistente: la prueba de las X con una impresora que imprime la cara de abajo y saca
  // la página al revés (la roja falla por el borde; la azul acierta).
  setPrinter({ feed: '', face: '', arrow: '' });
  const inWizard = () => document.querySelector('dialog.sticker-assistant');
  const press = async (text) => {
    const b = [...inWizard().querySelectorAll('button')].find((x) => x.textContent.includes(text) && !x.disabled && x.offsetParent);
    if (!b) throw new Error(`asistente: no está «${text}»`);
    b.click();
    await wait(300);
  };
  const pick = async (v) => { inWizard().querySelector(`[data-value="${v}"]`).click(); await wait(300); };
  const waitFor = async (sel) => { for (let i = 0; i < 80; i += 1) { if (inWizard().querySelector(sel)) return; await wait(150); } throw new Error(`asistente: no llega a ${sel}`); };
  await step('07b1-asistente-pegatinas', async () => {
    const { openAssistant } = await import('./spaces/sticker-assistant.js');
    openAssistant();
    await press('Siguiente');
    await pick('front');
    await press('Imprimir la X roja');
    await waitFor('[data-value="end"]');
    await window.api.smokeCapture('07b1-donde-la-x');
    await pick('end');
    await press('Imprimir la X azul');
    await waitFor('[data-value="ok"]');
    await pick('ok');
    // Cómo se mete la hoja: los seis pasos, con las pegatinas pintadas encima.
    const seen = new Set();
    for (let i = 0; i < 6; i += 1) {
      seen.add(inWizard().querySelector('.mo-text').textContent);
      inWizard().querySelector('.mo-next').click();
      await wait(1100);
    }
    if (seen.size !== 6 || !inWizard().querySelector('.mo-frames .design-disc')) throw new Error(`faltan pasos o pegatinas: ${[...seen].join(' | ')}`);
  });
  inWizard()?.close();
  report.trial = { ...printer(), rotated: sheetConfig().rotated, pageRotated: labelPayload().sheet.rotated, code: labelPayload().sheet.code };
  setSheet({ rotated: false });
  setPrinter({ feed: '', face: '', arrow: '' });
  report.steps.push({ name: 'export-pegatinas-pdf', ok: !!(await exportLabelsPdf(false)) });
  report.steps.push({ name: 'export-pegatinas-prueba', ok: !!(await exportLabelsPdf(true)) });
  report.steps.push({ name: 'export-pegatina-png', ok: !!(await exportLabelPng()) });
  // Hoja empezada: 2 y 3 usadas, imprimir en la 1 con la hoja girada 180°.
  markPrinted();
  setSheet({ rotated: true, selected: [0] });
  report.sheetRotated = { ...sheetConfig(), slots: undefined, page: undefined };
  report.steps.push({ name: 'export-pegatinas-girada', ok: !!(await window.api.exportLabels({ ...labelPayload(), suggestedName: 'girada' })) });
  report.steps.push({ name: 'export-pegatinas-coleccion', ok: !!(await window.api.exportLabels({ ...labelPayload(), others: [{ slot: sheetConfig().selected[0], state: { ...store.state, templateId: 'jazz', label: { ...store.state.label, background: 'design' } }, assets: {} }], suggestedName: 'coleccion' })) });
  report.steps.push({ name: 'export-pegatinas-girada-prueba', ok: !!(await window.api.exportLabels({ ...labelPayload(), suggestedName: 'girada' }, { test: true })) });
  await step('07b2-hoja-usada', () => wait(600));
  setWorkspace('design');
  setSurface('cd');
  // Estilos rápidos de la pegatina: un PNG de cada uno.
  const { LABEL_PRESETS, applyLabelPreset, normalizeLabel } = await import('../shared/disc-label.js');
  const sheetCfg = () => sheetConfig();
  for (const p of LABEL_PRESETS) {
    const { withCustomFont, loadCustomFonts, isBundled } = await import('../shared/fonts.js');
    const extra = p.make().texts.map((t) => t.font).filter((f) => f && !isBundled(f));
    if (extra.length) await loadCustomFonts(extra);
    commit((s) => { s.label = applyLabelPreset(normalizeLabel(s.label), p.id); for (const f of extra) s.customFonts = withCustomFont(s.customFonts, f); }, { rebuild: 'label' });
    await wait(300);
    report.steps.push({ name: `export-pegatina-${p.id}`, ok: !!(await window.api.exportLabelPng({ state: store.state, assets: usedAssets(), suggestedName: `estilo-${p.id}`, sheet: sheetCfg() })) });
  }
  // Lista a los lados y debajo, y un texto seleccionado (arrastrado) en el editor.
  for (const place of ['sides', 'below']) {
    commit((s) => { s.label = applyLabelPreset(normalizeLabel(s.label), 'portada'); s.label.dim = 0.4; s.label.list = { ...s.label.list, show: true, place }; }, { rebuild: 'label' });
    await wait(300);
    report.steps.push({ name: `export-pegatina-lista-${place}`, ok: !!(await window.api.exportLabelPng({ state: store.state, assets: usedAssets(), suggestedName: `lista-${place}`, sheet: sheetCfg() })) });
  }
  await step('07c-pegatina-editar', async () => {
    commit((s) => { s.label = applyLabelPreset(normalizeLabel(s.label), 'cdr'); }, { rebuild: 'label' });
    await wait(400);
    const stage = document.getElementById('label-stage');
    const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
    const drag = async (el, dx, dy) => {
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      fire(el, 'pointerdown', x, y);
      fire(stage, 'pointermove', x + dx / 2, y + dy / 2);
      fire(stage, 'pointermove', x + dx, y + dy);
      fire(stage, 'pointerup', x + dx, y + dy);
      await wait(300);
    };
    // Texto recto: moverlo y agrandarlo con su tirador.
    await drag(document.querySelector('#label-host [data-ltext]'), 30, 12);
    await drag(document.querySelector('#label-host .lt-size'), 25, 15);
    // Texto curvo: tirar hacia el centro lo separa del borde.
    commit((s) => { s.label = applyLabelPreset(normalizeLabel(s.label), 'portada'); }, { rebuild: 'label' });
    await wait(400);
    const arc = document.querySelector('#label-host text[data-ltext]');
    report.arcBefore = normalizeLabel(store.state.label).texts[0].offset;
    await drag(arc, 0, 40);
    report.arcAfter = normalizeLabel(store.state.label).texts[0];
    commit((s) => { s.label = applyLabelPreset(normalizeLabel(s.label), 'cdr'); }, { rebuild: 'label' });
    await wait(300);
    await drag(document.querySelector('#label-host [data-ltext]'), 30, 12);
  });
  report.labelDrag = normalizeLabel(store.state.label).texts[0];
  // Selector de tipografías: filtro «Góticas».
  await step('07d-selector-fuentes', async () => {
    selectText(normalizeLabel(store.state.label).texts[0].id);
    await wait(400);
    document.querySelector('#inspector .font-button').click();
    await wait(400);
    [...document.querySelectorAll('.font-picker .chip')].find((c) => /Góticas/.test(c.textContent))?.click();
    await wait(1500);
  });
  report.fontPickerCards = document.querySelectorAll('.font-picker .fp-card').length;
  document.querySelector('.font-picker')?.close();
  // Tipografías de otros orígenes: Fontshare (Clash Display) y Fontsource (Redaction 35).
  {
    const { loadCustomFonts } = await import('../shared/fonts.js');
    const ok = await loadCustomFonts(['Clash Display', 'Redaction 35']);
    report.otherFonts = { ok, clash: document.fonts.check("700 20px 'Clash Display'"), redaction: document.fonts.check("400 20px 'Redaction 35'") };
    commit((s) => {
      s.customFonts = [...new Set([...(s.customFonts || []), 'Clash Display', 'Redaction 35'])];
      s.label = applyLabelPreset(normalizeLabel(s.label), 'degradado');
      s.label.texts[0].font = 'Clash Display';
      s.label.texts[1].font = 'Redaction 35';
    }, { rebuild: 'label' });
    await wait(500);
    report.steps.push({ name: 'export-pegatina-otras-fuentes', ok: !!(await window.api.exportLabelPng({ state: store.state, assets: usedAssets(), suggestedName: 'otras-fuentes', sheet: sheetCfg() })) });
  }
  setSurface('list');
  await step('08-grupos', () => {
    commit((s) => {
      s.tracks.forEach((t, i) => { t.group = i < 9 ? 'Cara A' : i < 18 ? 'Cara B' : 'Extras'; });
      s.colorByGroup = true;
      syncGroups(s);
    }, { rebuild: 'tracks' });
    showTab('tracks');
  });
  // Plantillas nuevas: captura y PNG de cada una, con un estilo incluido.
  commit((s) => { s.booklet.enabled = false; s.images.stickers = []; s.colorByGroup = false; }, { rebuild: true });
  const only = (await window.api.smokeOnly?.()) || null;
  const ids = (await import('../shared/templates/index.js')).TEMPLATES.map((t) => t.id);
  for (const id of only || ids) {
    await step(`09-${id}`, () => { switchTemplate(id); showTab('design'); });
    report[`overflow-${id}`] = lastAnalysis;
    await exp('png', `plantilla-${id}`);
    const tpl = (await import('../shared/templates/index.js')).getTemplate(id);
    const preset = tpl.presets[1];
    commit((s) => { s.styles[id] = { ...tpl.defaults, ...preset.style }; }, { rebuild: 'design' });
    await wait(500);
    report[`overflow-${id}-preset`] = lastAnalysis;
    await exp('png', `plantilla-${id}-${preset.name}`);
    // Uno de los estilos de la biblioteca (paletas y parejas de letras).
    const extra = tpl.presets.filter((p) => p.library);
    if (extra.length) {
      const pick = extra[extra.length - 1];
      commit((s) => { s.styles[id] = { ...tpl.defaults, ...pick.style }; }, { rebuild: 'design' });
      await wait(400);
      report[`overflow-${id}-biblioteca`] = lastAnalysis;
      await exp('png', `plantilla-${id}-estilo-${pick.name.replace(/[^a-z0-9áéíóúñ]+/gi, '-')}`);
    }
    // Librito completo: la portada que diseña la plantilla (o la genérica).
    if (tpl.renderCover || ['header-list-2', 'jazz-2'].includes(id)) { // eslint-disable-line
      commit((s) => { s.booklet = { ...s.booklet, enabled: true, coverMode: 'design' }; }, { rebuild: true });
      await wait(400);
      await exp('png', `librito-${id}`);
      commit((s) => { s.booklet = { ...s.booklet, enabled: false }; }, { rebuild: true });
    }
  }
  // Audios: dos WAV de silencio (2 s y 3,5 s) → canciones con su duración.
  {
    const wav = (seconds) => {
      const rate = 8000;
      const n = Math.round(rate * seconds);
      const buf = new ArrayBuffer(44 + n);
      const v = new DataView(buf);
      const str = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
      v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
      for (let i = 0; i < n; i += 1) v.setUint8(44 + i, 128);
      return buf;
    };
    const { importAudioFiles } = await import('./panels/tracks.js');
    await importAudioFiles([new File([wav(3.5)], '02 - Segunda Canción.wav', { type: 'audio/wav' }), new File([wav(2)], '01 Primera.wav', { type: 'audio/wav' })]);
    report.audioImport = store.state.tracks.map((t) => `${t.title} ${t.duration}`).slice(0, 4);
  }
  await step('10-galeria', async () => { showTab('gallery'); await wait(1500); });
  // Arrastrar y soltar: un .cue (sustituye la lista) y una imagen (sticker).
  const drop = (files) => {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  };
  await step('11-soltar-cue', async () => {
    drop([new File(['PERFORMER "Prueba"\nTITLE "Cue"\nFILE "x.wav" WAVE\n  TRACK 01 AUDIO\n    TITLE "Uno"\n    INDEX 01 00:00:00\n  TRACK 02 AUDIO\n    TITLE "Dos"\n    INDEX 01 03:00:00\n'], 'disco.cue')]);
    await wait(800);
  });
  report.dropCue = store.state.tracks.map((t) => `${t.title} ${t.duration}`);
  const stickersBefore = store.state.images.stickers.length;
  await step('12-soltar-imagen', async () => {
    const [, b64] = drawCover().split(',');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'image/jpeg' });
    drop([new File([blob], 'foto.jpg', { type: 'image/jpeg' })]);
    await wait(1200);
  });
  report.dropImage = store.state.images.stickers.length - stickersBefore;
  // Adornos modulares: ocultar el ✕ del Fanzine pinchándolo y la estrella desde Diseño.
  await step('13-adornos', async () => {
    switchTemplate('fanzine');
    showTab('design');
    await wait(500);
    const x = document.querySelector('#sheet-host [data-deco="decoX"]');
    const r = x.getBoundingClientRect();
    x.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
    await wait(200);
    [...document.querySelectorAll('#deco-menu button')].find((b) => /ocultar/i.test(b.textContent)).click();
    setTool('elements');
    await wait(300);
    const starToggle = [...document.querySelectorAll('#tool-body .switch')].find((l) => /Estrella/.test(l.textContent));
    starToggle.querySelector('input').click();
    await wait(500);
  });
  report.adornos = {
    x: !!document.querySelector('#sheet-host [data-deco="decoX"]'),
    star: !!document.querySelector('#sheet-host [data-deco="decoStar"]'),
    tape: !!document.querySelector('#sheet-host [data-deco="decoTapeTop"]'),
  };
  await exp('png', 'fanzine-sin-adornos');
  // Grabar CD: audios de prueba en subcarpetas, cambio de varias a la vez,
  // reparto en CDs y conversión a WAV (smoke-out/grabar).
  const { addBurnFiles, burnDebug } = await import('./panels/burn.js');
  const burn = burnDebug.state;
  await step('14-grabar-lista', async () => {
    showTab('burn');
    const fx = await window.api.smokeFixtures();
    const files = fx.map((f, i) => ({ file: new File([f.data], f.name), rel: `Descargas/${i % 2 ? 'Grupo A' : 'Varios'}/${f.name}` }));
    files.push({ file: new File([fx.find((f) => f.name === 'tono.wav').data], 'Grupo Inventado - Canción Nueva (Official Video).wav'), rel: 'Descargas/Grupo Inventado - Canción Nueva (Official Video).wav' });
    files.push({ file: new File(['no soy audio'], 'portada.jpg'), rel: 'Descargas/portada.jpg' });
    await addBurnFiles(files);
  });
  // Reproductor: suena de verdad, con su onda y sus medidores.
  await step('14a-reproductor', async () => {
    const pl = await import('./player.js');
    document.querySelector('.burn-row button.n').click();
    let top = -60;
    for (let i = 0; i < 30 && !(top > -60 && pl.peaksOf(pl.currentSong())); i += 1) { await wait(100); top = Math.max(top, ...pl.levels().map((l) => l.peak)); }
    report.player = { song: pl.currentSong()?.name, peak: Math.round(top), wave: !!pl.peaksOf(pl.currentSong()) };
    pl.pause();
    if (!report.player.wave) throw new Error('no hay forma de onda');
  });
  report.burn = { songs: burn.songs.map((x) => ({ name: x.name, title: x.tags.title, artist: x.tags.artist, duration: x.duration })) };
  await step('14b-grabar-varias', async () => {
    // La lista se redibuja con cada clic: se buscan las filas cada vez.
    const click = (i, mods = {}) => document.querySelectorAll('.burn-row')[i].dispatchEvent(new MouseEvent('click', { bubbles: true, ...mods }));
    click(0);
    click(2, { ctrlKey: true });
    click(4, { ctrlKey: true, shiftKey: true });
    await wait(200);
    const input = document.querySelector('.burn-detail input[data-field="artist"]');
    input.value = 'Artista de Ejemplo';
    input.dispatchEvent(new Event('input'));
    await wait(400);
  });
  report.burn.selected = burn.sel.size;
  report.burn.bulk = burn.songs.filter((x) => x.tags.artist === 'Artista de Ejemplo').length;
  await step('14c-grabar-cds', async () => {
    // Duraciones de mentira para ver el reparto en dos CDs.
    burn.songs.forEach((x, i) => { x.duration = 600 + i * 60; });
    burn.sel.clear();
    burnDebug.refresh();
    burnDebug.renderOptions();
  });
  report.burn.discs = burnDebug.computeDiscs().map((d) => d.items.length);
  // Grabar directamente: un botón por CD; fuera de Windows, desactivados.
  {
    const btns = [...document.querySelectorAll('#tab-burn .burn-native-btns button')];
    const support = window.api.canBurnDisc();
    report.burn.native = { buttons: btns.length, disabled: btns.every((b) => b.disabled), available: support.available };
    const want = burnDebug.computeDiscs().length;
    report.steps.push({ name: 'grabar-directo', ok: btns.length === want && (support.available || btns.every((b) => b.disabled)) });
  }
  await step('14d-grabar-a-mano', async () => {
    burnDebug.prefs.auto = false;
    burn.breaks = new Set([burn.songs[2].id]);
    burnDebug.refresh();
    burnDebug.renderOptions();
  });
  report.burn.manual = { discs: burnDebug.computeDiscs().map((d) => d.items.length), over: document.querySelectorAll('.burn-row.over').length };
  burnDebug.prefs.auto = true;
  burnDebug.refresh();
  burnDebug.renderOptions();
  await step('14e-grabar-wav', async () => {
    [...document.querySelectorAll('#tab-burn button')].find((b) => /Convertir y guardar/.test(b.textContent)).click();
    await wait(300);
    for (let i = 0; i < 200 && burn.busy; i += 1) await wait(200);
  });
  await step('14f-grabar-librito', async () => {
    [...document.querySelectorAll('#tab-burn button')].find((b) => /Copiar el CD 1/.test(b.textContent)).click();
    await wait(400);
  });
  report.burn.booklet = store.state.tracks.map((t) => t.title);
  // Plantillas propias: guardar, listar y borrar.
  const ut = await import('./user-templates.js');
  const packs = await import('../shared/template-pack.js');
  const name = `Prueba ${Date.now()}`;
  const text = packs.writePack({ name, designs: [packs.makeDesign(store.state, usedAssets(), { name })] });
  await ut.installPack(new File([text], 'prueba.cdtemplate'));
  document.querySelector('dialog.small-dialog .primary').click();
  await wait(500);
  const listed = ut.userTemplates().some((t) => t.name === name);
  report.steps.push({ name: 'plantillas-propias', ok: listed });
  report.undoWorks = undo();
  report.state = { tracks: store.state.tracks.length, template: store.state.templateId };
  await window.api.smokeDone(report);
}
