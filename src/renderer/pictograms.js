// Pictogramas de instrucciones: una persona blanca con contorno negro haciendo
// el paso. Sólo queda «contraluz», hasta que llegue su foto (ART_REQUESTS.md).
// Las extremidades son trazos dobles: uno negro grueso y uno blanco encima,
// así salen con contorno sin dibujar cada silueta a mano.
const K = '#141414';
const W = '#FFFFFF';
const ACC = 'var(--picto-accent, #1592D0)';

const limb = (d, w = 7) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w + 4.4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${W}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const torso = (d) => limb(d, 15);
const head = (x, y, r = 8.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${W}" stroke="${K}" stroke-width="2.2"/>`;
const shape = (d, fill = W, extra = '') => `<path d="${d}" fill="${fill}" stroke="${K}" stroke-width="2.2" stroke-linejoin="round" ${extra}/>`;
const ground = (y = 112) => `<path d="M6 ${y}h148" stroke="${K}" stroke-width="1.6" stroke-linecap="round" opacity=".35"/>`;

/** Persona de pie mirando a la derecha. arms: [[codo, mano], [codo, mano]] (trasero y delantero). */
function person(x, { lean = 0, arms }) {
  const neck = [x + lean, 42];
  const hip = [x, 74];
  const sh = [x + lean * 0.9 + 2, 48];
  const [back, front] = arms;
  return [
    limb(`M${sh[0] - 2} ${sh[1]}L${back[0][0]} ${back[0][1]}L${back[1][0]} ${back[1][1]}`),
    limb(`M${hip[0]} ${hip[1]}L${x - 4} 92L${x - 6} 110`, 8), limb(`M${hip[0]} ${hip[1]}L${x + 4} 92L${x + 6} 110`, 8),
    torso(`M${neck[0]} ${neck[1]}L${hip[0]} ${hip[1] - 4}`),
    head(neck[0] + lean * 0.4 + 1, 28),
    limb(`M${sh[0]} ${sh[1]}L${front[0][0]} ${front[0][1]}L${front[1][0]} ${front[1][1]}`),
  ].join('');
}

const SCENES = {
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
};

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
  wrap.innerHTML = `<svg viewBox="0 0 160 120" role="img"${label ? ` aria-label="${label.replace(/"/g, '&quot;')}"` : ' aria-hidden="true"'}>${SCENES[name]()}</svg>`.replace(/<svg[\s\S]*<\/svg>/, varsToStyle);
  return wrap;
}
