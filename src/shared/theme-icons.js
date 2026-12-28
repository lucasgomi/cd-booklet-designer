// El icono de la app con los colores de cada tema. Lo usan la pestaña del navegador, la
// ventana de Windows y `scripts/make-icons.js`, que saca los PNG de cada uno.
const SYMBOL = 'M138.8 10.24L170.58 10.24L170.58 111.41C154.6 119.95 145.16 129.2 140.7 147.53C139.2 153.71 138.71 159.24 135.98 165.2C128.32 182.01 110.5 193.11 91.85 189.43C79.32 186.96 68.12 177.75 61.92 166.74C37.57 123.53 93.08 67.04 138.8 108.92zM133.88 59.42L133.88 90.6C81.74 63.13 29.2 118.61 51.12 166.78C59.31 184.79 77.18 201.39 97.99 200.65C118.33 199.94 136.12 184.8 143.16 166.23C145.64 159.69 146.19 152.75 148.3 145.99C154.28 126.82 171.14 114.82 190.46 111.61C207.61 108.75 224.45 113.05 238.55 122.94L224.78 146.69C207.53 135.85 184.85 135.46 175.74 156.5C174.02 160.46 173.22 164.84 172.02 169.01C169.21 178.7 165.45 186.58 159.21 194.56C131.45 230.07 83.77 240.72 48.08 209.26C-27.38 142.75 50.14 27.19 133.88 59.42zM86.62 143.43a17.06 17.06 0 1 0 34.12 0a17.06 17.06 0 1 0 -34.12 0zM131.04 235.41L154.86 212.45C197.16 233.98 219.26 176.01 180.73 174.36C183.81 151.3 205.15 143.64 222.48 158.02C233.82 167.44 237.55 183.64 234.77 197.7C228.51 229.4 192.03 247.93 161.77 245.51C150.42 244.61 140.67 241.34 131.04 235.41z';

/** tema: [fondo, símbolo arriba, símbolo abajo] */
export const THEME_ICONS = {
  graphite: ['#141518', '#CFA6FF', '#9A5CF5'],
  analog: ['#2A2620', '#F7C68C', '#D98636'],
  acid: ['#101010', '#E2FF6B', '#B2E000'],
  titanium: ['#16212C', '#A6DAFF', '#3E93E0'],
  swiss: ['#E63B32', '#FFFFFF', '#FFFFFF'],
  pearl: ['#F7F8FA', '#8492F7', '#3F4FC4'],
  tide: ['#04090D', '#EFFFFB', '#2FA591'],
  aurora: ['#0A1024', '#66F2AE', '#A04FD6'],
  sakura: ['#1A0B13', '#FFD3E1', '#E3638F'],
  moonlight: ['#101216', '#FFFFFF', '#8E97A5'],
  fireworks: ['#120C08', '#FFE3A3', '#E8693F'],
  phosphor: ['#060B07', '#B8FFD0', '#1FD463'],
  riso: ['#F6F0E4', '#E8503A', '#2B3FBF'],
};

/** bleed: sin esquinas y con ese aire alrededor (los que recorta el sistema); big: símbolo grande, para 16 px. */
export function themeIconSvg(theme, { bleed = null, big = false } = {}) {
  const [bg, a, b] = THEME_ICONS[theme] || THEME_ICONS.graphite;
  const pad = bleed ?? 0;
  const side = 64 + 2 * pad;
  const place = big ? 'translate(3.58 3.58) scale(.222)' : 'translate(9.22 9.22) scale(.178)';
  const edge = ['pearl', 'swiss', 'riso'].includes(theme) ? '#000' : '#fff';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${side} ${side}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
    + `<rect x="${-pad}" y="${-pad}" width="${side}" height="${side}" rx="${bleed === null ? (big ? 11 : 14) : 0}" fill="${bg}"/>`
    + (bleed === null && !big ? `<rect x=".5" y=".5" width="63" height="63" rx="13.5" fill="none" stroke="${edge}" stroke-opacity=".12"/>` : '')
    + `<path transform="${place}" fill="url(#g)" fill-rule="evenodd" d="${SYMBOL}"/></svg>`;
}
