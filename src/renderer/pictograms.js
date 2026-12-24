// Pictogramas de instrucciones: personas blancas con contorno negro
// haciendo cada paso (como los manuales de las consolas, pero en serio).
// Las extremidades son trazos dobles: uno negro grueso y uno blanco encima,
// así salen con contorno sin dibujar cada silueta a mano.
const K = '#141414';
const W = '#FFFFFF';
const ACC = 'var(--picto-accent, #1592D0)';
const RED = 'var(--picto-red, #E0301E)';

const limb = (d, w = 7) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w + 4.4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${W}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const torso = (d) => limb(d, 15);
const head = (x, y, r = 8.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${W}" stroke="${K}" stroke-width="2.2"/>`;
const shape = (d, fill = W, extra = '') => `<path d="${d}" fill="${fill}" stroke="${K}" stroke-width="2.2" stroke-linejoin="round" ${extra}/>`;
const ground = (y = 112) => `<path d="M6 ${y}h148" stroke="${K}" stroke-width="1.6" stroke-linecap="round" opacity=".35"/>`;
const arrow = (d, color = ACC) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#pa)"/>`;
const pencil = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${K}" stroke-width="5.6" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#F2C230" stroke-width="2.6" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="1.2" fill="${K}"/>`;
const cross = (x, y, s = 4) => `<path d="M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>`;

/** Persona de pie mirando a la derecha. arms: [[codo, mano], [codo, mano]] (trasero y delantero). */
function person(x, { lean = 0, arms, legs = 'stand' } = {}) {
  const neck = [x + lean, 42];
  const hip = [x, 74];
  const sh = [x + lean * 0.9 + 2, 48];
  const [back, front] = arms;
  const legD = legs === 'step'
    ? [`M${hip[0]} ${hip[1]}L${x - 8} 92L${x - 12} 110`, `M${hip[0]} ${hip[1]}L${x + 8} 92L${x + 10} 110`]
    : [`M${hip[0]} ${hip[1]}L${x - 4} 92L${x - 6} 110`, `M${hip[0]} ${hip[1]}L${x + 4} 92L${x + 6} 110`];
  return [
    limb(`M${sh[0] - 2} ${sh[1]}L${back[0][0]} ${back[0][1]}L${back[1][0]} ${back[1][1]}`),
    limb(legD[0], 8), limb(legD[1], 8),
    torso(`M${neck[0]} ${neck[1]}L${hip[0]} ${hip[1] - 4}`),
    head(neck[0] + lean * 0.4 + 1, 28),
    limb(`M${sh[0]} ${sh[1]}L${front[0][0]} ${front[0][1]}L${front[1][0]} ${front[1][1]}`),
  ].join('');
}

/** Impresora vista de lado, con la ranura a la izquierda. */
const printer = (x, y, w = 56, hgt = 40, button = 'right') => [
  shape(`M${x} ${y + 8}q0-8 8-8h${w - 16}q8 0 8 8v${hgt - 8}h-${w}z`),
  shape(`M${x - 4} ${y + hgt}h${w + 8}v6h-${w + 8}z`),
  `<path d="M${x + 4} ${y + 18}h${w * 0.45}" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`,
  `<circle cx="${button === 'left' ? x + 12 : x + w - 10}" cy="${y + 9}" r="2.6" fill="${ACC}" stroke="${K}" stroke-width="1.4"/>`,
].join('');

/** Hoja en perspectiva (casi plana). */
const flatSheet = (pts, extra = '') => shape(`M${pts.map((p) => p.join(' ')).join('L')}Z`, W, extra);

const SCENES = {
  // Hacer una cruz a lápiz en un folio.
  marcar: () => [
    shape('M68 74h86v6H68z'), shape('M74 80h6v30h-6zM142 80h6v30h-6z'),
    shape('M64 74L80 60H148L156 74Z'),
    flatSheet([[90, 72], [138, 72], [134, 62], [96, 62]]),
    cross(126, 67, 3.4),
    person(44, { lean: 10, arms: [[[66, 64], [88, 72]], [[72, 58], [116, 64]]] }),
    pencil(116, 64, 125, 52),
    ground(),
  ].join(''),

  // Meter la hoja en la impresora.
  meter: () => [
    printer(96, 56),
    flatSheet([[60, 72], [100, 72], [104, 76], [64, 77]]),
    person(34, { lean: 6, arms: [[[52, 62], [64, 74]], [[56, 58], [70, 72]]], legs: 'step' }),
    arrow('M66 60H96'),
    `<text x="62" y="88" font-family="Inter, sans-serif" font-size="7" font-weight="700" fill="${ACC}">ARRIBA</text>`,
    ground(),
  ].join(''),

  // Pulsar imprimir: la hoja sale por delante.
  imprimir: () => [
    printer(72, 56, 62, 40, 'left'),
    flatSheet([[132, 80], [156, 84], [152, 88], [128, 84]]),
    `<circle cx="143" cy="84" r="2.2" fill="none" stroke="${ACC}" stroke-width="1.4"/>`,
    person(40, { lean: 8, arms: [[[54, 64], [60, 78]], [[64, 52], [83, 61]]] }),
    `<path d="M86 50l3-6M92 54l6-3M80 47l-2-6" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>`,
    arrow('M138 94h14', ACC),
    ground(),
  ].join(''),

  // Comprobar a contraluz contra una ventana.
  contraluz: () => [
    `<rect x="92" y="8" width="62" height="92" fill="#DCEFFA" stroke="${K}" stroke-width="2.2"/>`,
    `<circle cx="140" cy="22" r="7" fill="#FFD866" stroke="${K}" stroke-width="1.8"/>`,
    `<path d="M123 8v92M92 54h62" stroke="${K}" stroke-width="2.2"/>`,
    shape('M98 22h34v46H98z', W, 'opacity=".92"'),
    `<rect x="102" y="18" width="34" height="46" fill="none" stroke="${K}" stroke-width="1.6" stroke-dasharray="3 2.2"/>`,
    `<circle cx="115" cy="34" r="7.5" fill="none" stroke="${ACC}" stroke-width="2"/><circle cx="116.5" cy="34" r="7.5" fill="none" stroke="${K}" stroke-width="1.2" stroke-dasharray="2 2"/>`,
    `<circle cx="115" cy="54" r="7.5" fill="none" stroke="${ACC}" stroke-width="2"/><circle cx="116.5" cy="54" r="7.5" fill="none" stroke="${K}" stroke-width="1.2" stroke-dasharray="2 2"/>`,
    person(60, { lean: 4, arms: [[[76, 40], [98, 28]], [[78, 56], [98, 62]]] }),
    ground(),
  ].join(''),

  // Escribir ARRIBA en el margen de la hoja de pegatinas.
  arriba: () => [
    shape('M22 14H118V112H22Z'),
    `<circle cx="88" cy="44" r="21" fill="none" stroke="${K}" stroke-width="1.6" stroke-dasharray="3 2.4"/><circle cx="52" cy="82" r="21" fill="none" stroke="${K}" stroke-width="1.6" stroke-dasharray="3 2.4"/>`,
    `<text x="30" y="28" font-family="Caveat, cursive" font-size="13" font-weight="700" fill="${K}">ARRIBA</text>`,
    `<path d="M30 32h40" stroke="${K}" stroke-width="1.2" opacity=".5"/>`,
    limb('M158 96L118 60L82 34', 10),
    `<circle cx="82" cy="34" r="3.2" fill="${W}" stroke="${K}" stroke-width="1.6"/>`,
    pencil(74, 30, 86, 16),
    arrow('M132 22V6', ACC),
  ].join(''),

  // Ajustar las guías de la bandeja.
  guias: () => [
    shape('M14 36H146V108H14Z', '#EFEDE8'),
    shape('M50 22H110V108H50Z'),
    shape('M38 50h10v34H38zM112 50h10v34h-10z', '#D9D6CF'),
    arrow('M18 67H34'), arrow('M142 67H126'),
    limb('M4 98L20 84L36 70', 8),
    limb('M156 98L140 84L124 70', 8),
  ].join(''),

  // Marcar como usadas en la app.
  usadas: () => [
    shape('M70 74h84v6H70z'), shape('M76 80h6v30h-6zM142 80h6v30h-6z'),
    shape('M98 74l8-28h40l-6 28z'),
    `<path d="M112 60l6 6 12-12" fill="none" stroke="${ACC}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    person(46, { lean: 6, arms: [[[60, 64], [78, 72]], [[66, 60], [100, 70]]] }),
    ground(),
  ].join(''),

  // Elegir en qué pegatinas se imprime.
  pegatinas: () => [
    shape('M30 8H104V112H30Z'),
    `<circle cx="80" cy="34" r="18" fill="none" stroke="${K}" stroke-width="1.8"/><circle cx="54" cy="60" r="18" fill="${ACC}" fill-opacity=".22" stroke="${ACC}" stroke-width="2.4"/><circle cx="80" cy="86" r="18" fill="none" stroke="${K}" stroke-width="1.8"/>`,
    `<path d="M71 25l18 18M89 25l-18 18" stroke="${K}" stroke-width="1.6" opacity=".55"/>`,
    limb('M150 104L112 84L72 66', 10),
    `<circle cx="72" cy="66" r="3" fill="${W}" stroke="${K}" stroke-width="1.6"/>`,
  ].join(''),
};

export const PICTOGRAMS = Object.keys(SCENES);

/** Los atributos con var() no funcionan en SVG: pásalos a style. */
const varsToStyle = (markup) => markup.replace(/<([a-z]+)([^>]*?)(\/?)>/g, (m, tag, attrs, close) => {
  const styles = [];
  const rest = attrs.replace(/\s(fill|stroke)="(var\([^"]+\))"/g, (_, k, v) => { styles.push(`${k}:${v}`); return ''; });
  return styles.length ? `<${tag}${rest} style="${styles.join(';')}"${close}>` : m;
});

/** Pictograma como elemento <svg> (con su título para lectores de pantalla). */
export function pictogram(name, label = '') {
  const wrap = document.createElement('span');
  wrap.className = 'picto';
  wrap.innerHTML = `<svg viewBox="0 0 160 120" role="img"${label ? ` aria-label="${label.replace(/"/g, '&quot;')}"` : ' aria-hidden="true"'}><defs><marker id="pa" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${ACC}"/></marker></defs>${SCENES[name]()}</svg>`.replace(/<svg[\s\S]*<\/svg>/, varsToStyle);
  return wrap;
}
