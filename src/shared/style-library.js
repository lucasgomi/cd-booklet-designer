// Biblioteca de estilos: paletas con nombre y parejas de tipografías que se
// reparten entre las plantillas. Cada plantilla recibe unos cuantos estilos
// nuevos hechos con sus propios controles de color (styleFromRoles, con el
// contraste de los textos comprobado) y, en algunos, otra pareja de letras.
// También da las etiquetas (claro, oscuro, vivo…) y las muestras de color
// que usa el explorador de estilos para cualquier estilo, nuevo o de antes.
import { styleFromRoles, roleForKey, contrastRatio, luminance, hexToRgb, rgbToHex, rgbToHsl, hslToRgb, ensureContrast } from './palette.js';
import { settleText } from './text-on.js';

// ------------------------------------------------------------- paletas
// bg: fondo · bg2: fondo secundario · text: texto · accent/accent2: acentos · muted: datos.

const P = (id, name, tags, bg, bg2, text, accent, accent2, muted, fonts = []) => ({ id, name, tags, roles: { bg, bg2, text, accent, accent2, muted }, fonts });

export const PALETTES = [
  // Claros
  P('papel-tinta', 'Papel y tinta', ['claro', 'mono', 'sobrio'], '#F6F3EC', '#E9E4D8', '#1C1B19', '#1C1B19', '#8A8476', '#6F6A60', ['editorial', 'suiza']),
  P('algodon', 'Algodón', ['claro', 'pastel', 'suave'], '#FBF7F4', '#F1E6E1', '#3B2F33', '#D98BA0', '#9DB8D9', '#8E7F84', ['redonda', 'manuscrita']),
  P('limonada', 'Limonada', ['claro', 'vivo', 'calido'], '#FFFBE6', '#FFF1A8', '#2A2410', '#F2B705', '#3BA55C', '#7B735A', ['pop', 'redonda']),
  P('menta', 'Menta fresca', ['claro', 'pastel', 'frio'], '#F1FAF6', '#D6F0E4', '#16352A', '#2FAF7E', '#F28F79', '#5E7D71', ['redonda', 'geometrica']),
  P('lavanda', 'Lavanda', ['claro', 'pastel', 'suave'], '#F6F3FB', '#E6DDF5', '#2B2340', '#7B61C9', '#E58FB5', '#7A7192', ['elegante', 'redonda']),
  P('melocoton', 'Melocotón', ['claro', 'pastel', 'calido'], '#FFF3EC', '#FFDCC8', '#3A2218', '#F07A4A', '#5B8E7D', '#8C6E62', ['redonda', 'editorial']),
  P('cielo-claro', 'Cielo claro', ['claro', 'frio', 'suave'], '#F2F8FD', '#D9EBF8', '#12324D', '#2F80C8', '#F2A541', '#5F7B92', ['geometrica', 'suiza']),
  P('porcelana', 'Porcelana', ['claro', 'frio', 'sobrio'], '#F7F9FA', '#E3EAEE', '#14283A', '#1F5FA8', '#B8C7D3', '#647789', ['elegante', 'suiza']),
  P('salvia', 'Salvia', ['claro', 'tierra', 'suave'], '#F1F2EA', '#DDE2D0', '#27301F', '#6F8A5C', '#C98B5E', '#6E7564', ['editorial', 'elegante']),
  P('arena', 'Arena', ['claro', 'tierra', 'calido'], '#F4EADB', '#E6D4BA', '#33261A', '#B8733A', '#4F6D6A', '#7D6A55', ['editorial', 'serif-display']),
  P('crema-cereza', 'Crema y cereza', ['claro', 'retro', 'calido'], '#FBF2E4', '#F2DFC2', '#3A1414', '#C8102E', '#1F4E79', '#86715C', ['retro', 'serif-display']),
  P('periodico', 'Periódico', ['claro', 'mono', 'retro'], '#EFEBE2', '#DCD6C8', '#121212', '#121212', '#B3261E', '#5F5B52', ['editorial', 'maquina']),
  P('cuaderno', 'Cuaderno', ['claro', 'suave'], '#FDFCF7', '#ECEADF', '#1F2A44', '#2B59C3', '#E0533D', '#7C8293', ['manuscrita', 'maquina']),
  P('bauhaus-claro', 'Bauhaus', ['claro', 'vivo'], '#F3EEE3', '#E2DACB', '#111111', '#D7262E', '#1F4FA3', '#6E675B', ['geometrica', 'suiza']),
  P('pistacho', 'Pistacho', ['claro', 'pastel', 'calido'], '#F7F9EC', '#E4EDC4', '#2A3013', '#8DAA2B', '#D96C4A', '#71775B', ['redonda', 'pop']),
  P('rosa-chicle', 'Rosa chicle', ['claro', 'vivo', 'pop'], '#FFF0F6', '#FFD1E5', '#3A0F26', '#FF2E88', '#2EC4B6', '#8D5F75', ['pop', 'redonda']),
  P('nieve', 'Nieve', ['claro', 'frio', 'mono'], '#FFFFFF', '#EEF1F4', '#0E1116', '#0E1116', '#7C8796', '#6A7380', ['suiza', 'geometrica']),
  P('acuarela', 'Acuarela', ['claro', 'pastel', 'suave'], '#F8F5F0', '#E7EEF0', '#28333A', '#5B9AA8', '#D99E7C', '#7A8389', ['manuscrita', 'elegante']),
  P('terracota-claro', 'Barro', ['claro', 'tierra', 'calido'], '#F5ECE4', '#EBD3C2', '#3B1F14', '#C0532D', '#7A8B4F', '#86685A', ['editorial', 'serif-display']),
  P('mostaza', 'Mostaza', ['claro', 'retro', 'calido'], '#F8EFD6', '#EED9A1', '#2E2411', '#D29A16', '#2D5D56', '#7A6A45', ['retro', 'geometrica']),

  // Oscuros
  P('medianoche', 'Medianoche', ['oscuro', 'frio', 'sobrio'], '#0F1420', '#1A2233', '#E9ECF2', '#7FA7FF', '#F2C46D', '#8B93A6', ['geometrica', 'suiza']),
  P('carbon', 'Carbón', ['oscuro', 'mono', 'sobrio'], '#141414', '#222222', '#F1F0EC', '#F1F0EC', '#8A8A86', '#8A8A86', ['suiza', 'condensada']),
  P('vino', 'Vino', ['oscuro', 'calido', 'elegante'], '#2A0D16', '#3C1421', '#F6E7DC', '#E3A86B', '#B8475E', '#B79A92', ['elegante', 'serif-display']),
  P('bosque-noche', 'Bosque de noche', ['oscuro', 'tierra', 'frio'], '#0F1D17', '#18291F', '#E6EFE5', '#8CC084', '#E3B04B', '#8FA391', ['editorial', 'elegante']),
  P('petroleo', 'Petróleo', ['oscuro', 'frio'], '#0C2A33', '#123844', '#E7F3F4', '#3FC1C9', '#F5A65B', '#86A8AE', ['geometrica', 'redonda']),
  P('chocolate', 'Chocolate', ['oscuro', 'tierra', 'calido'], '#24170F', '#352318', '#F3E6D6', '#D9A066', '#9EB37A', '#A88F78', ['serif-display', 'editorial']),
  P('tinta-china', 'Tinta china', ['oscuro', 'mono', 'elegante'], '#0B0B0C', '#19191B', '#EDE9E1', '#C9A86A', '#6F6A62', '#8C877E', ['elegante', 'serif-display']),
  P('pizarra', 'Pizarra', ['oscuro', 'frio', 'sobrio'], '#1E252B', '#2A333B', '#EEF2F4', '#F2D16B', '#7DB9C9', '#8F9BA5', ['maquina', 'manuscrita']),
  P('ciruela', 'Ciruela', ['oscuro', 'calido'], '#24122E', '#34193F', '#F3E8F6', '#F2A0C4', '#9BD0C5', '#A794AD', ['elegante', 'redonda']),
  P('oceano', 'Océano profundo', ['oscuro', 'frio'], '#061A33', '#0B2849', '#E3EEFA', '#45B6FE', '#FFD166', '#7E95B0', ['geometrica', 'condensada']),
  P('humo', 'Humo', ['oscuro', 'mono', 'suave'], '#2B2B2E', '#38383C', '#ECEBE8', '#B9B4AA', '#E07A5F', '#97958F', ['suiza', 'editorial']),
  P('oro-negro', 'Oro negro', ['oscuro', 'metal', 'elegante'], '#111010', '#1E1C1A', '#F2E8D5', '#D4AF37', '#8C6D2E', '#9D9381', ['elegante', 'deco']),
  P('cobre', 'Cobre', ['oscuro', 'metal', 'calido'], '#1A1513', '#2A201B', '#F4E5D8', '#C8794A', '#6FA39A', '#A08C7E', ['deco', 'condensada']),
  P('cromo', 'Cromo', ['oscuro', 'metal', 'frio'], '#15181C', '#23282E', '#E8ECF0', '#B8C4CF', '#5FA8D3', '#8A949E', ['tecno', 'geometrica']),
  P('volcan', 'Volcán', ['oscuro', 'vivo', 'calido'], '#160B08', '#2A140D', '#FBE9DF', '#FF5A1F', '#FFC43D', '#A88B7E', ['condensada', 'rock']),
  P('noche-roja', 'Noche roja', ['oscuro', 'vivo', 'rock'], '#0E0A0A', '#1E1212', '#F2ECEA', '#E01E37', '#F2F2F2', '#8E8282', ['rock', 'condensada']),

  // Vivos y pop
  P('primarios', 'Primarios', ['vivo', 'pop', 'claro'], '#FFFFFF', '#FFE45C', '#111111', '#E4002B', '#0057B8', '#555555', ['pop', 'geometrica']),
  P('tutti-frutti', 'Tutti frutti', ['vivo', 'pop', 'claro'], '#FFF7E8', '#FFD7A8', '#2A1235', '#FF4F79', '#16BAC5', '#7E6577', ['pop', 'redonda']),
  P('verano', 'Verano', ['vivo', 'calido', 'claro'], '#FFF4DE', '#FFD08A', '#3A1A0E', '#FF6B35', '#00A6A6', '#8C6B53', ['redonda', 'manuscrita']),
  P('naranja-butano', 'Naranja butano', ['vivo', 'calido'], '#FF6A13', '#FF8A3D', '#1A0D05', '#1A0D05', '#FFF1E0', '#4A2A15', ['condensada', 'pop']),
  P('azul-klein', 'Azul Klein', ['vivo', 'frio'], '#002FA7', '#1340B8', '#F2F5FF', '#FFD23F', '#F2F5FF', '#AEBBE6', ['suiza', 'geometrica']),
  P('verde-acido', 'Verde ácido', ['vivo', 'neon'], '#D7FF3A', '#C2EB1E', '#101405', '#101405', '#5A2DFF', '#4B5420', ['tecno', 'condensada']),
  P('fucsia', 'Fucsia', ['vivo', 'pop'], '#E6007E', '#C4006B', '#FFF0F7', '#FFE600', '#FFF0F7', '#FFB3D8', ['pop', 'condensada']),
  P('turquesa', 'Turquesa', ['vivo', 'frio'], '#00B3A7', '#00968C', '#F0FFFD', '#FFE66D', '#0B2E2B', '#C9F1EC', ['redonda', 'geometrica']),
  P('rojo-cine', 'Rojo cine', ['vivo', 'rock'], '#B0121B', '#8E0E15', '#FFF4E8', '#FFD27A', '#111111', '#F0B9A8', ['condensada', 'serif-display']),
  P('amarillo-taxi', 'Amarillo taxi', ['vivo', 'calido'], '#FFC400', '#F2B200', '#151515', '#151515', '#E63946', '#5B4A10', ['condensada', 'pop']),
  P('memphis', 'Memphis', ['vivo', 'pop', 'retro'], '#FDF6EC', '#FFD3E1', '#1B1B3A', '#FF5D8F', '#2EC4B6', '#6B6880', ['pop', 'geometrica']),
  P('tropical', 'Tropical', ['vivo', 'calido'], '#0B4F4A', '#0E6159', '#FFF6E5', '#FF8C42', '#F9D56E', '#9FC3BC', ['redonda', 'manuscrita']),

  // Neón y noche
  P('neon-rosa', 'Neón rosa', ['neon', 'oscuro', 'vivo'], '#0D0716', '#1A0E2B', '#FDEBFF', '#FF2BD6', '#2BF0FF', '#A08CB8', ['tecno', 'retro-futuro']),
  P('synthwave', 'Synthwave', ['neon', 'oscuro', 'retro'], '#1A0B2E', '#2B1250', '#FFE9F7', '#FF3EA5', '#FFB000', '#A58FC7', ['retro-futuro', 'tecno']),
  P('matrix', 'Terminal', ['neon', 'oscuro', 'tecno'], '#050A05', '#0B160B', '#C9FFC9', '#39FF14', '#B0FFB0', '#5F9F5F', ['pixel', 'maquina']),
  P('ciber', 'Ciberpunk', ['neon', 'oscuro', 'vivo'], '#0A0F1F', '#121A33', '#EAF2FF', '#00F0FF', '#FFE600', '#7F8DB3', ['tecno', 'condensada']),
  P('laser', 'Láser', ['neon', 'oscuro'], '#0B0B12', '#16162A', '#F2F0FF', '#8C52FF', '#FF4D6D', '#8D8AA8', ['retro-futuro', 'geometrica']),
  P('club', 'Club', ['neon', 'oscuro', 'pop'], '#101010', '#1E1E1E', '#FFFFFF', '#C6FF00', '#FF2E63', '#9A9A9A', ['condensada', 'tecno']),
  P('acido', 'Ácido', ['neon', 'vivo'], '#1F1F1F', '#2C2C2C', '#F7FFE0', '#B6FF00', '#FF6AD5', '#A3A88F', ['tecno', 'rock']),
  P('aurora', 'Aurora boreal', ['neon', 'oscuro', 'frio'], '#071B26', '#0C2A3A', '#E6FFF8', '#3DF5B0', '#B48CFF', '#7FA7A0', ['geometrica', 'elegante']),

  // Retro y tierra
  P('setentas', 'Años setenta', ['retro', 'calido', 'tierra'], '#F3E3C3', '#E8C58E', '#3B2414', '#D9622B', '#7A8C3A', '#8A6E4F', ['retro', 'redonda']),
  P('ochentas', 'Años ochenta', ['retro', 'vivo', 'pop'], '#1E1A3C', '#2C2657', '#FFF4FB', '#FF71CE', '#05FFA1', '#A49FC8', ['retro-futuro', 'pop']),
  P('vinilo', 'Vinilo gastado', ['retro', 'tierra', 'sobrio'], '#E8DFCF', '#D6C7AE', '#2A231B', '#A3472D', '#356169', '#7B6C59', ['editorial', 'maquina']),
  P('polaroid', 'Polaroid', ['retro', 'claro', 'suave'], '#F4F1EA', '#E4DCCB', '#2D2A26', '#E07A5F', '#3D85C6', '#827A6E', ['manuscrita', 'maquina']),
  P('western', 'Western', ['retro', 'tierra', 'calido'], '#EAD7B7', '#D9BB8A', '#2E1C10', '#8F2D1A', '#2E5E4E', '#7E6448', ['serif-display', 'condensada']),
  P('cafe', 'Café con leche', ['tierra', 'calido', 'suave'], '#EFE4D6', '#DCC7AE', '#2F2118', '#8B5A3C', '#C9A27E', '#7A6555', ['editorial', 'elegante']),
  P('oliva', 'Oliva', ['tierra', 'sobrio'], '#3C4223', '#4A512C', '#F2F0E1', '#D8C46A', '#E8875B', '#B5B396', ['editorial', 'condensada']),
  P('teja', 'Teja', ['tierra', 'calido'], '#A6452B', '#8E3A24', '#FFF1E6', '#FFD08A', '#2C1810', '#F0BFA6', ['serif-display', 'condensada']),
  P('desierto', 'Desierto', ['tierra', 'calido', 'claro'], '#F2D9B8', '#E5BE8C', '#3A2412', '#C1440E', '#4D7EA8', '#8A6A4C', ['condensada', 'serif-display']),
  P('musgo', 'Musgo', ['tierra', 'oscuro'], '#1F2A1C', '#2B3826', '#EEF0E4', '#A3B86C', '#D9A441', '#97A08B', ['editorial', 'elegante']),
  P('kraft', 'Papel kraft', ['tierra', 'retro'], '#C7A57A', '#B38F63', '#231709', '#231709', '#8A1C1C', '#4F3A22', ['maquina', 'condensada']),
  P('jazz', 'Club de jazz', ['retro', 'oscuro', 'elegante'], '#14213D', '#1C2D52', '#F5EBDD', '#E09F3E', '#9E2A2B', '#9AA3B8', ['serif-display', 'deco']),
  P('swiss', 'Cartel suizo', ['retro', 'claro', 'sobrio'], '#EDEBE6', '#DBD7CE', '#111111', '#E3120B', '#111111', '#66625B', ['suiza', 'geometrica']),
  P('art-deco', 'Art déco', ['retro', 'metal', 'elegante'], '#0F2B2A', '#163B39', '#F3EAD3', '#CFA54B', '#E9D7AE', '#9BB0A8', ['deco', 'elegante']),

  // Mono y duotonos
  P('blanco-negro', 'Blanco y negro', ['mono', 'claro', 'sobrio'], '#FFFFFF', '#F0F0F0', '#000000', '#000000', '#000000', '#555555', ['suiza', 'condensada']),
  P('negro-blanco', 'Negro y blanco', ['mono', 'oscuro', 'sobrio'], '#000000', '#111111', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#9A9A9A', ['suiza', 'condensada']),
  P('cianotipo', 'Cianotipo', ['mono', 'frio'], '#0E3B6E', '#134A86', '#EAF2FB', '#EAF2FB', '#9CC3EA', '#9DB6D2', ['maquina', 'editorial']),
  P('sepia', 'Sepia', ['mono', 'retro', 'calido'], '#EADBC2', '#D9C4A2', '#3B2A17', '#6B4A2A', '#3B2A17', '#7C6650', ['editorial', 'serif-display']),
  P('risografia', 'Risografía', ['mono', 'vivo', 'pop'], '#F5F1E8', '#E9E1D1', '#1F3FBF', '#FF4A6E', '#1F3FBF', '#6D6C80', ['geometrica', 'pop']),
  P('verde-militar', 'Verde militar', ['mono', 'oscuro', 'rock'], '#2C3324', '#3A4230', '#E5E3CF', '#E5E3CF', '#C2A04E', '#A1A38C', ['condensada', 'maquina']),
  P('rojo-negro', 'Rojo y negro', ['mono', 'rock', 'vivo'], '#C1121F', '#A30F1A', '#0B0B0B', '#0B0B0B', '#FFFFFF', '#3D0A0E', ['rock', 'condensada']),
  P('niebla', 'Niebla', ['mono', 'claro', 'suave'], '#E4E6E8', '#D2D6DA', '#23272B', '#4F5B66', '#9AA5B1', '#6C757D', ['elegante', 'suiza']),
];

// ----------------------------------------------------- parejas de letras
// display: títulos · text: el resto. Todas vienen incluidas (sin conexión).

const F = (id, name, tags, display, text) => ({ id, name, tags, display, text });

export const FONT_PAIRS = [
  F('editorial', 'Editorial', ['serif'], 'Fraunces', 'Inter'),
  F('suiza', 'Suiza', ['sans'], 'Archivo Black', 'Inter'),
  F('geometrica', 'Geométrica', ['sans'], 'Montserrat', 'DM Sans'),
  F('redonda', 'Redonda', ['sans'], 'Fredoka', 'Quicksand'),
  F('manuscrita', 'Manuscrita', ['manuscrita'], 'Caveat', 'DM Sans'),
  F('elegante', 'Elegante', ['serif'], 'Cormorant Garamond', 'Lora'),
  F('serif-display', 'Serif de cartel', ['serif'], 'DM Serif Display', 'Libre Baskerville'),
  F('condensada', 'Condensada', ['sans'], 'Bebas Neue', 'Barlow Condensed'),
  F('pop', 'Pop', ['display'], 'Bagel Fat One', 'Poppins'),
  F('retro', 'Retro', ['display'], 'Shrikhand', 'Josefin Sans'),
  F('retro-futuro', 'Retrofuturo', ['display'], 'Audiowide', 'Space Grotesk'),
  F('tecno', 'Tecno', ['mono'], 'Orbitron', 'JetBrains Mono'),
  F('maquina', 'Máquina de escribir', ['mono'], 'Special Elite', 'Courier Prime'),
  F('pixel', 'Píxel', ['mono'], 'Press Start 2P', 'VT323'),
  F('deco', 'Déco', ['display'], 'Poiret One', 'Josefin Sans'),
  F('rock', 'Rock', ['display'], 'Anton', 'Oswald'),
];

const pairById = new Map(FONT_PAIRS.map((f) => [f.id, f]));

// ------------------------------------------------------------- utilidades

function hash(str) {
  let x = 2166136261;
  for (let i = 0; i < str.length; i += 1) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

const colorKeys = (tpl) => (tpl.controls || []).flatMap((s) => (s.items || []).filter((c) => c.type === 'color').map((c) => c.key));
const fontControls = (tpl) => (tpl.controls || []).flatMap((s) => (s.items || []).filter((c) => c.type === 'font'));

/** Grosor más parecido que tenga la familia (las incluidas traen su lista). */
function nearestWeight(family, weight, fonts) {
  const f = fonts.get(family);
  if (!f?.weights?.length) return weight;
  return f.weights.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), f.weights[0]);
}

/** Valores de las tipografías de una plantilla para una pareja. */
export function fontStyle(tpl, pair, fonts = new Map()) {
  const out = {};
  fontControls(tpl).forEach((c, i) => {
    const family = i === 0 ? pair.display : pair.text;
    out[c.family] = family;
    if (c.weight) {
      const current = Number(tpl.defaults[c.weight]) || (i === 0 ? 700 : 400);
      out[c.weight] = nearestWeight(family, current, fonts);
    }
  });
  return out;
}

const hsl = (hex) => rgbToHsl(hexToRgb(hex));
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

// Familias de color para filtrar («rojo», «azul»…).
export const HUES = [
  { id: 'rojo', name: 'Rojo', hex: '#D7263D' },
  { id: 'naranja', name: 'Naranja', hex: '#F2762E' },
  { id: 'amarillo', name: 'Amarillo', hex: '#F2C230' },
  { id: 'verde', name: 'Verde', hex: '#3BA55C' },
  { id: 'turquesa', name: 'Turquesa', hex: '#16B3A8' },
  { id: 'azul', name: 'Azul', hex: '#2F6FD6' },
  { id: 'morado', name: 'Morado', hex: '#7B4FD0' },
  { id: 'rosa', name: 'Rosa', hex: '#E64C9A' },
  { id: 'neutro', name: 'Neutro', hex: '#8C8C8C' },
];

export function hueFamily(hex) {
  if (!isHex(hex)) return 'neutro';
  const { h, s, l } = hsl(hex);
  if (s < 0.18 || l < 0.08 || l > 0.96) return 'neutro';
  const deg = h; // rgbToHsl da el tono en grados
  if (deg < 15 || deg >= 345) return 'rojo';
  if (deg < 40) return 'naranja';
  if (deg < 66) return 'amarillo';
  if (deg < 160) return 'verde';
  if (deg < 195) return 'turquesa';
  if (deg < 250) return 'azul';
  if (deg < 290) return 'morado';
  return 'rosa';
}

// Ambientes que se ofrecen como filtro.
export const MOODS = [
  { id: 'claro', name: 'Claros' },
  { id: 'oscuro', name: 'Oscuros' },
  { id: 'vivo', name: 'Vivos' },
  { id: 'pastel', name: 'Pastel' },
  { id: 'neon', name: 'Neón' },
  { id: 'retro', name: 'Retro' },
  { id: 'tierra', name: 'Tierra' },
  { id: 'mono', name: 'Blanco y negro' },
  { id: 'metal', name: 'Metálicos' },
  { id: 'elegante', name: 'Elegantes' },
];

/** Texto preparado para buscar: sin acentos ni signos, con las palabras separadas. */
export const searchText = (t) => ` ${String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ')} `;

/**
 * ¿Están todas las palabras de `query` en `text` (de searchText)? Se busca por el
 * principio de cada palabra y da igual «oscuras» que «oscuro».
 */
export function searchHit(text, query) {
  const stem = (w) => (w.length > 3 ? w.replace(/(es|[aeo]s?|s)$/, '') : w);
  return searchText(query).split(' ').filter(Boolean).every((w) => text.includes(` ${stem(w)}`));
}

/** Nombres de color con los que alguien buscaría un estilo («negro», «rosa»…). */
export function colorNames({ bg, hues }) {
  const names = new Set([...hues].filter((x) => x !== 'neutro'));
  if (isHex(bg)) {
    const { s, l } = hsl(bg);
    if (l < 0.14) names.add('negro');
    else if (l > 0.93) names.add('blanco');
    else if (l > 0.82 && s < 0.6) names.add('crema');
    else if (s < 0.14) names.add('gris');
    if (l < 0.42 && l > 0.14 && names.has('naranja')) names.add('marron');
  }
  return [...names];
}

/**
 * Muestras y etiquetas de un estilo ya completo (defaults + preset):
 * { swatches: [fondo, texto, acentos…], bg, tags: Set, hues: Set }.
 */
export function describeStyle(tpl, style, preset = null) {
  const keys = colorKeys(tpl);
  const vals = keys.map((k) => [k, style[k]]).filter(([, v]) => isHex(v));
  const byRole = (role) => vals.filter(([k], i) => roleForKey(k, i) === role).map(([, v]) => v.toUpperCase());
  const bg = byRole('bg')[0] || vals[0]?.[1]?.toUpperCase() || '#FFFFFF';
  const text = byRole('text')[0] || '#111111';
  const accents = [...byRole('accent'), ...byRole('accent2')];
  const swatches = [...new Set([bg, ...accents, text, ...byRole('bg2'), ...byRole('muted')])].slice(0, 5);
  const tags = new Set();
  const lum = luminance(bg);
  tags.add(lum > 0.45 ? 'claro' : 'oscuro');
  const sats = vals.map(([, v]) => hsl(v));
  const bgH0 = hsl(bg);
  const maxS = Math.max(0, ...sats.map((x) => (x.l > 0.12 && x.l < 0.9 ? x.s : 0)));
  const vivid = sats.filter((x) => x.s > 0.75 && x.l > 0.3 && x.l < 0.72).length;
  if (maxS < 0.16) tags.add('mono');
  else if ((bgH0.s > 0.6 && bgH0.l > 0.25 && bgH0.l < 0.75) || vivid >= 3) tags.add('vivo');
  const bgH = hsl(bg);
  if (bgH.l > 0.82 && bgH.s > 0.25 && bgH.s < 0.95) tags.add('pastel');
  if (lum < 0.06 && sats.filter((x) => x.s > 0.9 && x.l > 0.48 && x.l < 0.68).length >= 2) tags.add('neon');
  // Los de la biblioteca traen además las etiquetas de su paleta.
  const pal = preset?.palette && PALETTES.find((p) => p.id === preset.palette);
  if (pal) for (const t of pal.tags) if (MOODS.some((m) => m.id === t) && t !== 'claro' && t !== 'oscuro') tags.add(t);
  const hues = new Set([hueFamily(bg), ...accents.slice(0, 2).map(hueFamily)]);
  return { swatches, bg, text, tags, hues };
}

// ------------------------------------------------ reparto y control de calidad

const saturated = (hex) => { const x = hsl(hex); return x.s > 0.45 && x.l > 0.18 && x.l < 0.85; };

/**
 * Reparto por tonos: cada color de la plantilla se cambia por el de la paleta
 * que ocupa el mismo puesto de claro a oscuro (los vivos, por los acentos).
 * Mantiene qué va claro sobre oscuro aunque los controles no se llamen «fondo».
 */
export function tonalStyle(tpl, roles) {
  const keys = colorKeys(tpl).filter((k) => isHex(tpl.defaults[k]));
  if (!keys.length) return {};
  const neutrals = [...new Set([roles.bg, roles.bg2, roles.muted, roles.text].map((c) => c.toUpperCase()))].sort((a, b) => luminance(a) - luminance(b));
  const accents = [roles.accent, roles.accent2];
  const lums = keys.map((k) => luminance(tpl.defaults[k]));
  const sorted = [...lums].sort((a, b) => a - b);
  const out = {};
  const accentOf = new Map(); // mismo color de antes -> mismo acento
  keys.forEach((k, i) => {
    const d = tpl.defaults[k].toUpperCase();
    if (saturated(d)) {
      // El tono del acento con la claridad del color de antes: así lo que
      // iba claro sigue claro y lo que iba oscuro, oscuro.
      if (!accentOf.has(d)) {
        const a = hsl(accents[accentOf.size % 2]);
        const o = hsl(d);
        accentOf.set(d, rgbToHex(hslToRgb({ h: a.h, s: Math.max(0.35, (a.s + o.s) / 2), l: o.l })));
      }
      out[k] = accentOf.get(d);
      return;
    }
    const rank = sorted.length > 1 ? sorted.indexOf(lums[i]) / (sorted.length - 1) : 0;
    out[k] = neutrals[Math.round(rank * (neutrals.length - 1))];
  });
  return out;
}

/**
 * ¿Se sigue leyendo? Los pares de colores que en el diseño original
 * contrastaban (texto sobre fondo, sobre todo) tienen que seguir haciéndolo,
 * y el estilo no puede quedarse en un solo color si antes tenía varios.
 */
export function legible(tpl, style) {
  const keys = colorKeys(tpl).filter((k) => isHex(tpl.defaults[k]) && isHex(style[k] ?? tpl.defaults[k]));
  const now = (k) => style[k] ?? tpl.defaults[k];
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) {
      const before = contrastRatio(tpl.defaults[keys[i]], tpl.defaults[keys[j]]);
      if (before < 4.5) continue;
      if (contrastRatio(now(keys[i]), now(keys[j])) < Math.min(3, before * 0.6)) return false;
    }
  }
  const distinctBefore = new Set(keys.map((k) => tpl.defaults[k].toUpperCase())).size;
  const distinctNow = new Set(keys.map((k) => now(k).toUpperCase())).size;
  return distinctNow >= Math.min(3, distinctBefore);
}

/** Los colores repartidos, con los textos legibles sobre lo que tienen debajo. */
export function readable(tpl, style) {
  const done = settleText(tpl.id, { ...tpl.defaults, ...style });
  return Object.fromEntries(Object.entries(done).filter(([k, v]) => k in style || v !== tpl.defaults[k]));
}

// --------------------------------------------------- estilos por plantilla

const PER_TEMPLATE = 5;
// Cada plantilla recibe uno de cada grupo, para que haya variedad.
const BUCKETS = [
  (p) => p.tags.includes('claro') && !p.tags.includes('vivo'),
  (p) => p.tags.includes('oscuro') && !p.tags.includes('neon'),
  (p) => p.tags.includes('vivo') || p.tags.includes('pop'),
  (p) => p.tags.includes('neon') || p.tags.includes('metal') || p.tags.includes('mono'),
  (p) => p.tags.includes('retro') || p.tags.includes('tierra') || p.tags.includes('pastel'),
];

/**
 * Estilos de la biblioteca para una plantilla: { name, style, library: true,
 * palette, fonts }. Deterministas (siempre los mismos para la misma plantilla).
 */
export function libraryPresets(tpl, fonts = new Map()) {
  const keys = colorKeys(tpl);
  if (!keys.length) return [];
  const taken = new Set((tpl.presets || []).map((p) => p.name.toLowerCase()));
  const used = new Set();
  const out = [];
  const seed = hash(tpl.id);
  const hasFonts = fontControls(tpl).length > 0;
  const hasBg = keys.some((k) => roleForKey(k) === 'bg');
  BUCKETS.slice(0, PER_TEMPLATE).forEach((fits, b) => {
    const pool = PALETTES.filter((p) => fits(p) && !used.has(p.id) && !taken.has(p.name.toLowerCase()));
    // Se prueba desde una paleta al azar (fija por plantilla) hasta dar con una que se lea bien.
    for (let tries = 0; tries < pool.length; tries += 1) {
      const pal = pool[(seed + b * 7919 + tries) % pool.length];
      // Con un control de fondo, el reparto por nombres (ajusta cada texto a su
      // fondo); sin él, el reparto por tonos y la prueba de legibilidad.
      let style;
      if (hasBg) {
        style = styleFromRoles(tpl.controls, pal.roles);
        for (const k of Object.keys(style)) {
          if (roleForKey(k) === 'muted' && contrastRatio(style[k], pal.roles.bg) < 2.6) style[k] = ensureContrast(style[k], pal.roles.bg, 2.6);
          // Los acentos (a menudo títulos grandes), que se distingan del fondo.
          if (roleForKey(k) === 'accent' && /title|accent|number|neon|glow|headline|stamp/i.test(k) && contrastRatio(style[k], pal.roles.bg) < 2.2) style[k] = ensureContrast(style[k], pal.roles.bg, 2.2);
        }
        if (new Set(Object.values(style)).size < Math.min(3, keys.length)) style = null;
      } else {
        style = tonalStyle(tpl, pal.roles);
        if (!legible(tpl, style)) style = null;
      }
      if (!style) continue;
      style = readable(tpl, style);
      used.add(pal.id);
      let name = pal.name;
      let pair = null;
      // En dos de cada cinco cambia también la letra (la que pega con la paleta).
      if (hasFonts && (b === 1 || b === 3) && pal.fonts.length) {
        pair = pairById.get(pal.fonts[(seed >> 3) % pal.fonts.length]);
        if (pair) { Object.assign(style, fontStyle(tpl, pair, fonts)); name = `${pal.name} · ${pair.name}`; }
      }
      out.push({ name, style, library: true, palette: pal.id, fonts: pair?.id || null });
      break;
    }
  });
  return out;
}

// De los que salen solos, los que se ofrecen (id de la paleta), elegidos a ojo. En las
// que no traen ninguno (escenas, recibo, periódico…), una paleta repartida a ciegas rompe el
// dibujo y se quedan con los suyos. Las retiradas no están en la lista y no cambian.
const PICKED = {
  'b-suiza': 'oceano tropical neon-rosa',
  'x-gigante-2': 'rojo-negro cianotipo cafe',
  'b-numeros-2': 'azul-klein matrix',
  'brutalist-2': 'verde-acido matrix chocolate',
  'b-ficha-2': 'azul-klein aurora',
  'header-list-2': 'rosa-chicle',
  'f-sangre-2': 'volcan pistacho',
  'f-trama-2': 'bosque-noche memphis cobre',
  'f-duotono-2': 'rojo-negro tinta-china',
  'f-mitad-2': 'oro-negro setentas',
  'b-editorial-2': 'noche-roja jazz',
  'c-contactos-2': 'noche-roja jazz',
  'ticket-2': '',
  'vinyl-2': '',
  'newspaper-2': '',
  'setlist-2': '',
  'x-salidas-2': 'amarillo-taxi',
  'x-metro-2': 'amarillo-taxi art-deco',
  'g-trama-2': 'neon-rosa cianotipo art-deco',
  'g-relieve': 'lavanda volcan menta',
  'g-moare-2': 'lavanda tropical melocoton',
  'g-corrientes': 'salvia jazz bauhaus-claro',
  'g-vidriera-2': 'oceano turquesa ochentas',
  'g-azulejo': 'verano art-deco arena',
  'g-ciudad-2': 'menta naranja-butano',
  'b-duraciones-2': 'amarillo-taxi kraft',
  'jazz-2': 'vino ochentas art-deco',
  'bolero-2': '',
  'rock-duro-2': 'desierto bosque-noche',
  'western-2': 'oceano ochentas',
  'bauhaus-2': 'neon-rosa melocoton',
  'arbol-rojo-2': '',
  'carretera-2': '',
  'luna-llena-2': '',
  'ley-latina-2': '',
};
const isPicked = (tpl, p) => !(tpl.id in PICKED) || PICKED[tpl.id].split(' ').includes(p.palette);

/** Añade a cada plantilla sus estilos de la biblioteca (una vez). */
export function addLibraryPresets(templates, fonts = new Map()) {
  let n = 0;
  for (const t of templates) {
    if (t.libraryAdded) continue;
    const extra = libraryPresets(t, fonts).filter((p) => isPicked(t, p));
    t.presets = [...(t.presets?.length ? t.presets : [{ name: 'Por defecto', style: {} }]), ...extra];
    t.libraryAdded = true;
    n += extra.length;
  }
  return n;
}
