// Modelo de la pegatina del CD: fondo, centro, textos libres o en curva y
// lista de canciones. Va dentro del proyecto (state.label).

let textCounter = 0;
const textId = () => `lt${Date.now().toString(36)}${(textCounter += 1).toString(36)}`;

/** Un texto de la pegatina. path: top | bottom (en curva) | free (recto, se mueve). */
export function newLabelText(over = {}) {
  return {
    id: textId(),
    text: '{titulo}',
    path: 'free',
    font: '',            // '' = la del título de la plantilla
    weight: 800,
    italic: false,
    size: 14,            // pt
    color: '#FFFFFF',
    outline: true,
    outlineColor: '#000000',
    outlineWidth: 0.16,  // proporción del tamaño de letra
    spacing: 0.04,       // em
    uppercase: false,
    offset: 4.5,         // en curva: distancia al borde (mm)
    angle: 0,            // giro (grados)
    x: 0,                // recto: desde el centro (mm)
    y: -32,
    align: 'center',
    opacity: 1,
    glow: 0,             // resplandor tipo neón (0 = nada, 1 = mucho)
    glowColor: '#FFFFFF',
    effect: 'none',      // none | 3d | shadow | long | double
    effectColor: '#000000',
    effectDepth: 1.5,    // mm
    effectAngle: 45,     // grados (hacia dónde cae el relieve o la sombra)
    // En curva y con el fondo de la plantilla: true, colores y aro del diseño; 'band', sólo el
    // aro (el color lo ha elegido el usuario). Los proyectos de antes no lo llevan.
    auto: false,
    ...over,
  };
}

export function defaultLabel() {
  return {
    v: 2,
    background: 'cover', // cover (si no hay foto, design) | design | template | image | color | gradient | cdr | vinyl | rays | rings | rainbow | holo | scene
    scene: 'carretera',  // con background 'scene': una de las escenas de «Rock transgresivo»
    color: '#111111',
    color2: '#FF3EA5',
    gradient: 'linear',  // linear | radial | conic
    angle: 135,
    image: null,         // id de asset (imagen propia)
    imageScale: 1,
    imageX: 0,
    imageY: 0,
    dim: 0,
    hub: { show: false, color: '#FFFFFF', size: 46, border: 0, borderColor: '#000000' },
    edge: { show: false, color: '#FFFFFF', width: 0.6, inset: 2.5 },
    // Marco: borde macizo desde el filo hacia dentro (con línea fina opcional
    // entre el marco y la imagen) y aro alrededor del agujero. En mm.
    frame: { show: false, width: 5, color: '#FFFFFF', line: 0, lineColor: '#000000', inner: 0, innerColor: '#FFFFFF' },
    texts: [
      newLabelText({ text: '{titulo}', path: 'top', size: 13, auto: true }),
      newLabelText({ text: '{artista}', path: 'bottom', size: 13, auto: true }),
    ],
    list: { show: false, place: 'sides', font: '', weight: 600, size: 5.5, color: '#FFFFFF', durations: false, outline: true, outlineColor: '#000000' },
  };
}

/** Completa lo que falte y convierte las pegatinas de la versión anterior. */
export function normalizeLabel(l) {
  const base = defaultLabel();
  if (!l) return { ...base, texts: base.texts.map((t) => ({ ...t, auto: false })) };
  if (!l.v) {
    // v1: dos textos fijos (arriba/abajo) y la lista como «distribución».
    const common = {
      font: l.font || '', weight: l.weight ?? 800, size: l.size ?? 13, color: l.textColor || '#FFFFFF',
      outline: l.outline !== false, outlineColor: l.outlineColor || '#000000',
    };
    const texts = l.layout === 'none' ? [] : [
      l.topText ? newLabelText({ ...common, text: l.topText, path: 'top' }) : null,
      l.bottomText ? newLabelText({ ...common, text: l.bottomText, path: 'bottom' }) : null,
    ].filter(Boolean);
    return {
      ...base, background: l.background || base.background, color: l.color || base.color, dim: l.dim || 0, texts,
      list: { ...base.list, show: l.layout === 'list', size: l.listSize || base.list.size, font: l.font || '', color: common.color, outline: common.outline, outlineColor: common.outlineColor },
    };
  }
  return {
    ...base, ...l,
    hub: { ...base.hub, ...(l.hub || {}) },
    edge: { ...base.edge, ...(l.edge || {}) },
    frame: { ...base.frame, ...(l.frame || {}) },
    list: { ...base.list, ...(l.list || {}) },
    texts: (Array.isArray(l.texts) ? l.texts : base.texts).map((t) => newLabelText({ ...t, id: t.id || textId() })),
  };
}

/** Pone los textos que nadie ha retocado (blancos con borde negro) a juego con el diseño. */
export function autoLabelTexts(l) {
  const plain = newLabelText();
  for (const t of l?.texts || []) if (t.path !== 'free' && ['color', 'outline', 'outlineColor', 'outlineWidth', 'glow', 'effect'].every((k) => t[k] === undefined || t[k] === plain[k])) t.auto = true;
}

/** Estilos rápidos: puntos de partida que luego se retocan. */
export const LABEL_PRESETS = [
  {
    id: 'portada', name: 'Portada',
    make: () => ({ background: 'cover', dim: 0.15, texts: [
      newLabelText({ text: '{titulo}', path: 'top', size: 13 }),
      newLabelText({ text: '{artista}', path: 'bottom', size: 12, weight: 600 }),
    ] }),
  },
  {
    id: 'marco-blanco', name: 'Portada con marco',
    make: () => ({ background: 'cover', dim: 0, frame: { show: true, width: 6.5, color: '#FFFFFF', line: 0.35, lineColor: '#111111', inner: 3, innerColor: '#FFFFFF' }, texts: [
      newLabelText({ text: '{titulo}', path: 'top', size: 9, weight: 700, color: '#111111', outline: false, uppercase: true, spacing: 0.18, offset: 3.4 }),
      newLabelText({ text: '{artista}', path: 'bottom', size: 7.5, weight: 500, color: '#111111', outline: false, uppercase: true, spacing: 0.18, offset: 3.4 }),
    ] }),
  },
  {
    id: 'marco-negro', name: 'Marco negro y dorado',
    make: () => ({ background: 'cover', dim: 0, frame: { show: true, width: 7, color: '#111111', line: 0.6, lineColor: '#D4AF37', inner: 4, innerColor: '#111111' }, texts: [
      newLabelText({ text: '{titulo}', path: 'top', size: 9.5, weight: 700, color: '#D4AF37', outline: false, uppercase: true, spacing: 0.2, offset: 3.6 }),
      newLabelText({ text: '{artista}', path: 'bottom', size: 7.5, weight: 500, color: '#F3F0E8', outline: false, uppercase: true, spacing: 0.2, offset: 3.6 }),
    ] }),
  },
  {
    id: 'cdr', name: 'CD-R a rotulador',
    make: () => ({ background: 'cdr', dim: 0, hub: { show: true, color: '#E9ECF1', size: 44, border: 0.5, borderColor: '#B7BEC9' }, texts: [
      newLabelText({ text: '{titulo}', font: 'Permanent Marker', weight: 400, size: 22, color: '#111111', outline: false, x: 0, y: -33, angle: -5 }),
      newLabelText({ text: '{artista}', font: 'Permanent Marker', weight: 400, size: 13, color: '#111111', outline: false, x: 2, y: 33, angle: -3 }),
      newLabelText({ text: '[{fecha}]', font: 'Rock Salt', weight: 400, size: 7, color: '#1F3FB8', outline: false, x: 30, y: 44, angle: -8 }),
    ] }),
  },
  {
    id: 'vinilo', name: 'Vinilo',
    make: () => ({ background: 'vinyl', dim: 0, hub: { show: true, color: '#E63946', size: 62, border: 0, borderColor: '#000000' }, texts: [
      newLabelText({ text: '{titulo}', font: 'Montserrat', weight: 800, size: 9, color: '#FFFFFF', outline: false, uppercase: true, spacing: 0.12, x: 0, y: -25.5 }),
      newLabelText({ text: '{artista}', font: 'Montserrat', weight: 500, size: 6.5, color: '#FFFFFF', outline: false, x: 0, y: 25.5 }),
    ], list: { show: true, place: 'ring', font: 'Montserrat', weight: 500, size: 5.5, color: '#C8C8C8', durations: false, outline: false, outlineColor: '#000000' } }),
  },
  {
    id: 'degradado', name: 'Degradado',
    make: () => ({ background: 'gradient', gradient: 'linear', angle: 135, color: '#FF5E8A', color2: '#5B2BFF', dim: 0, texts: [
      newLabelText({ text: '{titulo}', font: 'Unbounded', weight: 700, size: 24, outline: false, x: 0, y: -33, uppercase: true }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Unbounded', weight: 400, size: 9, outline: false, spacing: 0.2, uppercase: true }),
    ] }),
  },
  {
    id: 'minimal', name: 'Minimal',
    make: () => ({ background: 'color', color: '#F4F1EA', dim: 0, edge: { show: true, color: '#1A1A1A', width: 0.35, inset: 3.5 }, texts: [
      newLabelText({ text: '{titulo}', path: 'top', font: 'Inter', weight: 600, size: 8, color: '#1A1A1A', outline: false, spacing: 0.45, uppercase: true, offset: 7 }),
      newLabelText({ text: '{artista} · {pistas} temas · {total}', path: 'bottom', font: 'Inter', weight: 400, size: 6.5, color: '#1A1A1A', outline: false, spacing: 0.25, uppercase: true, offset: 7 }),
    ] }),
  },
  {
    id: 'anillo', name: 'Lista en anillo',
    make: () => ({ background: 'cover', dim: 0.45, texts: [
      newLabelText({ text: '{titulo}', path: 'top', size: 14 }),
      newLabelText({ text: '{artista}', path: 'bottom', size: 10, weight: 600 }),
    ], list: { show: true, place: 'ring', font: '', weight: 600, size: 6, color: '#FFFFFF', durations: false, outline: true, outlineColor: '#000000' } }),
  },
  {
    id: 'neon', name: 'Neón',
    make: () => ({ background: 'color', color: '#0B0614', dim: 0, edge: { show: true, color: '#3DF2FF', width: 0.45, inset: 3 }, texts: [
      newLabelText({ text: '{titulo}', font: 'Monoton', weight: 400, size: 20, color: '#FFE3FA', outline: false, glow: 0.9, glowColor: '#FF3EC8', x: 0, y: -33, uppercase: true }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Montserrat', weight: 700, size: 9, color: '#E8FDFF', outline: false, glow: 0.7, glowColor: '#3DF2FF', spacing: 0.2, uppercase: true, offset: 7 }),
    ] }),
  },
  {
    id: 'retro70', name: 'Retro 70s',
    make: () => ({ background: 'rays', color: '#F4A300', color2: '#E8551E', angle: 0, dim: 0, hub: { show: true, color: '#F6E7C8', size: 50, border: 0, borderColor: '#000000' }, texts: [
      newLabelText({ text: '{titulo}', path: 'top', font: 'Shrikhand', weight: 400, size: 17, color: '#FFF4DE', outline: true, outlineColor: '#5A2A12', outlineWidth: 0.22, offset: 4 }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Shrikhand', weight: 400, size: 10, color: '#FFF4DE', outline: true, outlineColor: '#5A2A12', outlineWidth: 0.22, offset: 5 }),
    ] }),
  },
  {
    id: 'arcoiris', name: 'Arcoíris',
    make: () => ({ background: 'rainbow', dim: 0, texts: [
      newLabelText({ text: '{titulo}', path: 'top', font: 'Bagel Fat One', weight: 400, size: 15, color: '#FFFFFF', outline: true, outlineColor: '#2B1B3D', outlineWidth: 0.2 }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Bagel Fat One', weight: 400, size: 10, color: '#FFFFFF', outline: true, outlineColor: '#2B1B3D', outlineWidth: 0.2 }),
    ] }),
  },
  {
    id: 'holo', name: 'Holográfico',
    make: () => ({ background: 'holo', dim: 0, texts: [
      newLabelText({ text: '{titulo}', font: 'Unbounded', weight: 700, size: 18, color: '#2B2A5C', outline: false, x: 0, y: -33, uppercase: true }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Poppins', weight: 600, size: 9, color: '#2B2A5C', outline: false, spacing: 0.15, offset: 6 }),
    ] }),
  },
  {
    id: 'gotico', name: 'Gótico',
    make: () => ({ background: 'color', color: '#070707', dim: 0, edge: { show: true, color: '#8A8F98', width: 0.35, inset: 3 }, texts: [
      newLabelText({ text: '{titulo}', path: 'top', font: 'UnifrakturMaguntia', weight: 400, size: 20, color: '#F0F0F0', outline: false, glow: 0.35, glowColor: '#FFFFFF', offset: 6 }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Rubik Mono One', weight: 400, size: 7, color: '#C9CED6', outline: false, spacing: 0.3, uppercase: true, offset: 7 }),
    ] }),
  },
  {
    id: 'brutal', name: 'Brutalista',
    make: () => ({ background: 'color', color: '#FFE600', dim: 0, edge: { show: true, color: '#111111', width: 1.4, inset: 0 }, texts: [
      newLabelText({ text: '{titulo}', font: 'Archivo Black', weight: 400, size: 18, color: '#111111', outline: false, uppercase: true, x: 0, y: -31, angle: -6 }),
      newLabelText({ text: '{artista}', font: 'Space Mono', weight: 700, size: 8, color: '#111111', outline: false, uppercase: true, spacing: 0.1, x: 0, y: 33 }),
      newLabelText({ text: '{pistas} temas · {total}', path: 'bottom', font: 'Space Mono', weight: 400, size: 6, color: '#111111', outline: false, uppercase: true, offset: 5 }),
    ] }),
  },
  {
    id: 'pop3d', name: 'Pop 3D',
    make: () => ({ background: 'rays', color: '#FFD23F', color2: '#FFC21A', angle: 0, dim: 0, texts: [
      newLabelText({ text: '{titulo}', font: 'Bungee', weight: 400, size: 19, color: '#FFFFFF', outline: true, outlineColor: '#111111', outlineWidth: 0.1, effect: '3d', effectColor: '#E4002B', effectDepth: 1.8, effectAngle: 50, x: 0, y: -32, angle: -4, uppercase: true }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Bungee', weight: 400, size: 9, color: '#111111', outline: false, offset: 6 }),
    ] }),
  },
  {
    id: 'comic', name: 'Cómic',
    make: () => ({ background: 'rays', color: '#3DB7FF', color2: '#2AA4EE', angle: 3, dim: 0, edge: { show: true, color: '#111111', width: 1, inset: 0 }, texts: [
      newLabelText({ text: '{titulo}!', font: 'Bangers', weight: 400, size: 26, color: '#FFE45C', outline: true, outlineColor: '#111111', outlineWidth: 0.12, effect: 'double', effectColor: '#FFFFFF', effectDepth: 0.9, x: 0, y: -31, angle: -7, uppercase: true, spacing: 0.04 }),
      newLabelText({ text: '{artista}', font: 'Bangers', weight: 400, size: 12, color: '#FFFFFF', outline: true, outlineColor: '#111111', outlineWidth: 0.14, effect: 'shadow', effectColor: '#111111', effectDepth: 0.8, x: 0, y: 34, angle: -3, uppercase: true }),
    ] }),
  },
  {
    id: 'retro3d', name: 'Retro 3D',
    make: () => ({ background: 'rings', color: '#F6E7C8', color2: '#F2D9A8', dim: 0, texts: [
      newLabelText({ text: '{titulo}', path: 'top', font: 'Rubik Mono One', weight: 400, size: 13, color: '#F25C2A', outline: false, effect: 'long', effectColor: '#5A2A12', effectDepth: 2.5, effectAngle: 60, uppercase: true, offset: 6 }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Rubik Mono One', weight: 400, size: 7, color: '#5A2A12', outline: false, spacing: 0.15, uppercase: true, offset: 7 }),
    ] }),
  },
  {
    id: 'iso', name: 'Isométrico',
    make: () => ({ background: 'color', color: '#14122B', dim: 0, texts: [
      newLabelText({ text: '{titulo}', font: 'Nabla', weight: 400, size: 24, color: '#FFFFFF', outline: false, x: 0, y: -32 }),
      newLabelText({ text: '{artista}', path: 'bottom', font: 'Tilt Neon', weight: 400, size: 10, color: '#FFFFFF', outline: false, glow: 0.6, glowColor: '#7FD3FF', offset: 6 }),
    ] }),
  },
  ...[
    ['carretera', 'Carretera', '#FFFFFF', '#3A2A1E'],
    ['luna-llena', 'Luna llena', '#FFFFFF', '#1A1033'],
    ['hongo', 'Hongo atómico', '#FFE9B0', '#2A0A04'],
    ['naif', 'Pintura naíf', '#FFFFFF', '#7A1E3A'],
    ['arbol-rojo', 'Árbol rojo', '#FFE9C8', '#2A0608'],
  ].map(([scene, name, color, edge]) => ({
    id: `escena-${scene}`, name,
    make: () => ({ background: 'scene', scene, dim: 0, texts: [
      newLabelText({ text: '{artista}', path: 'top', font: 'Kaushan Script', weight: 400, size: 17, color, outline: true, outlineColor: edge, outlineWidth: 0.12, effect: 'shadow', effectColor: edge, effectDepth: 0.6, offset: 5 }),
      newLabelText({ text: '{titulo}', path: 'bottom', font: 'Special Elite', weight: 400, size: 8, color, outline: true, outlineColor: edge, outlineWidth: 0.18, spacing: 0.2, uppercase: true, offset: 6 }),
    ] }),
  })),
  {
    id: 'ley-latina', name: 'Ley latina',
    make: () => ({ background: 'color', color: '#D8D4CC', dim: 0, edge: { show: true, color: '#2A2724', width: 0.3, inset: 3 }, texts: [
      newLabelText({ text: 'Est enim, iudices, haec non scripta, sed nata lex; quam non didicimus, accepimus, legimus', path: 'top', font: 'Cormorant Garamond', weight: 500, size: 7, color: '#2A2724', outline: false, offset: 6, spacing: 0.05 }),
      newLabelText({ text: '{titulo}', font: 'Cormorant Garamond', weight: 700, size: 14, color: '#2A2724', outline: false, uppercase: true, spacing: 0.15, x: 0, y: -30 }),
      newLabelText({ text: '{artista}', font: 'Cormorant Garamond', weight: 500, size: 10, color: '#7A1E1E', outline: false, italic: true, x: 0, y: 30 }),
    ] }),
  },
  {
    id: 'foto', name: 'Disco con foto',
    make: () => ({ background: 'cover', dim: 0, texts: [] }),
  },
  {
    id: 'plantilla', name: 'Estilo de la plantilla',
    make: () => ({ background: 'design', dim: 0, texts: [
      newLabelText({ text: '{titulo}', path: 'top', size: 13, auto: true }),
      newLabelText({ text: '{artista}', path: 'bottom', size: 12, auto: true }),
    ] }),
  },
];

/** Aplica un estilo rápido conservando la imagen propia. */
export function applyLabelPreset(label, id) {
  const p = LABEL_PRESETS.find((x) => x.id === id);
  if (!p) return label;
  const base = defaultLabel();
  const made = p.make();
  return normalizeLabel({
    ...base, image: label.image, imageScale: label.imageScale, imageX: label.imageX, imageY: label.imageY, ...made,
    hub: { ...base.hub, ...(made.hub || {}) }, edge: { ...base.edge, ...(made.edge || {}) }, frame: { ...base.frame, ...(made.frame || {}) },
    list: { ...base.list, ...(made.list || {}) },
  });
}
