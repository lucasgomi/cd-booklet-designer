// Plantillas «Rock transgresivo»: siete escenas inspiradas en las portadas
// del rock urbano de los 90 (carretera del desierto, luna llena, texto en
// latín, hongo atómico, pintura naíf, alambrada y árbol rojo). Todas tienen
// carátula y contracarátula y comparten la misma estructura.
import { h, fontStack, rgba } from '../dom.js';
import { deco } from './common.js';
import { trackColumns, text, coverTitle, coverSize, fill, layer, grain, standardControls, COMMON_DEFAULTS } from './kit.js';
import { road, moonNight, nuke, naif, fence, redTree, brushLogo, LATIN } from './transgresivo-kit.js';

const LOGO = { logoFont: 'Kaushan Script', logoWeight: 400, logoSize: 22, listFont: 'Special Elite', listWeight: 400, listSize: 6.8 };
const FONTS = [['Logo (artista)', 'logo'], ['Lista', 'list']];
const lum = (hex) => { const n = parseInt(String(hex).slice(1), 16) || 0; return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
/** El color del logo o el de su contorno: el que más se vea sobre el panel. */
/** El más claro de los dos colores del logo, para escenas oscuras. */
const pale = (s) => (lum(s.logo) >= lum(s.logoEdge) ? s.logo : s.logoEdge);
const contrast = (s) => (Math.abs(lum(s.logo) - lum(s.panel)) > Math.abs(lum(s.logoEdge) - lum(s.panel)) ? s.logo : s.logoEdge);

/** El logo de la portada, que baja hasta caber en dos líneas. */
function coverLogo(artist, s) {
  const el = brushLogo(artist, s, coverSize(artist, 40, 560, 2));
  el.dataset.fit = '2:36';
  return el;
}

/**
 * Crea una plantilla de la serie. cfg: { id, name, description, defaults,
 * colors, presets, paint(s, cover) → escena, panel (colores del panel de la
 * lista), ink, logoAt ('top' | 'bottom') }
 */
function make(cfg) {
  return {
    id: cfg.id,
    category: 'Rock transgresivo',
    family: 'escena',
    name: cfg.name,
    description: cfg.description,
    defaults: { ...LOGO, ...cfg.defaults, ...COMMON_DEFAULTS },
    decorations: [{ key: 'decoScene', label: 'Escena pintada' }, { key: 'decoGrain', label: 'Grano de papel' }],
    presets: cfg.presets,
    controls: standardControls([...cfg.colors, ['logo', 'Logo'], ['logoEdge', 'Contorno del logo'], ['panel', 'Panel de la lista'], ['ink', 'Texto de la lista']], FONTS),

    render(ctx) {
      const { style: s, tracks, values } = ctx;
      return layer({ background: s.panel, overflow: 'hidden' },
        deco(s, 'decoScene', () => cfg.paint(s, false)),
        deco(s, 'decoGrain', () => grain('#000000', { dots: 120, scratches: 6, opacity: 0.18 })),
        h('div', { style: { position: 'absolute', inset: '6mm 7mm 6mm', display: 'flex', flexDirection: 'column' } },
          brushLogo(fill(s.artistText, values), s, s.logoSize, { flex: 'none', textAlign: 'center' }),
          text(fill(s.titleText, values).toUpperCase(), [s.listFont, 400, s.listSize * 1.2], { color: s.logo, textAlign: 'center', letterSpacing: '0.2em', margin: '1.8mm 0 3mm', flex: 'none', textShadow: `0.3mm 0.3mm 0 ${s.logoEdge}` }),
          h('div', { style: { flex: '1 1 auto', minHeight: 0, background: rgba(s.panel, 0.86), border: `0.3mm solid ${rgba(s.ink, 0.35)}`, padding: '2.4mm 3mm', display: 'flex', boxShadow: `0 1mm 3mm ${rgba('#000000', 0.35)}` } },
            trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: contrast(s), numberKind: 'dot', align: 'baseline' })),
          text(fill(s.infoText, values), [s.listFont, 400, s.listSize * 0.85], { color: s.logo, textAlign: 'center', marginTop: '2mm', flex: 'none', textShadow: `0.3mm 0.3mm 0 ${s.logoEdge}` })));
    },

    renderCover(ctx) {
      const { style: s, values } = ctx;
      const artist = fill(s.artistText, values);
      const title = fill(s.titleText, values);
      const top = cfg.logoAt !== 'bottom';
      return layer({ background: s.panel, overflow: 'hidden' },
        deco(s, 'decoScene', () => cfg.paint(s, true)),
        deco(s, 'decoGrain', () => grain('#000000', { dots: 160, scratches: 10, opacity: 0.2, seed: 4 })),
        h('div', { style: { position: 'absolute', left: '7mm', right: '7mm', [top ? 'top' : 'bottom']: top ? '7mm' : '9mm', textAlign: 'center' } },
          coverLogo(artist, s)),
        title ? coverTitle(title.toUpperCase(), [s.listFont, 400, 11], {
          position: 'absolute', left: '7mm', right: '7mm', [top ? 'bottom' : 'top']: '8mm', textAlign: 'center', color: cfg.lightTitle ? pale(s) : s.logo, letterSpacing: '0.25em', textShadow: `0.4mm 0.4mm 0 ${cfg.lightTitle && pale(s) === s.logoEdge ? s.logo : s.logoEdge}`,
        }, 2, 11) : null);
    },
  };
}

export const carretera = make({
  id: 'carretera',
  name: 'Carretera del desierto',
  description: 'Atardecer dorado, carretera recta hasta el horizonte y postes de teléfono.',
  defaults: { sky1: '#E98A3C', sky2: '#FFE3A1', sun: '#FFF3C4', ground: '#C99A5B', ground2: '#9E7442', asphalt: '#4A4038', line: '#F2E6C9', pole: '#3A2A1E', logo: '#FFFFFF', logoEdge: '#3A2A1E', panel: '#F3E6CC', ink: '#2E2318' },
  colors: [['sky1', 'Cielo arriba'], ['sky2', 'Cielo en el horizonte'], ['sun', 'Sol'], ['ground', 'Tierra'], ['asphalt', 'Asfalto'], ['pole', 'Postes']],
  presets: [
    { name: 'Atardecer', style: {} },
    { name: 'Mediodía', style: { sky1: '#5FA8E0', sky2: '#D9F0FF', ground: '#D9B77A', sun: '#FFFFFF' } },
    { name: 'Noche', style: { sky1: '#0E1230', sky2: '#4A3A6B', sun: '#F2EBD3', ground: '#2A2230', ground2: '#1A1520', asphalt: '#15121A', pole: '#0A0810', panel: '#1E1A26', ink: '#F0E8D8' } },
    { name: 'Sepia', style: { sky1: '#9C7A52', sky2: '#E8D5B0', ground: '#B89970', asphalt: '#5A4A3A', pole: '#3A2C20', sun: '#F6EAD0' } },
  ],
  paint: (s) => road(s),
});

export const lunaLlena = make({
  id: 'luna-llena',
  name: 'Luna llena',
  description: 'Noche violeta, luna llena enorme, estrellas y colinas.',
  defaults: { sky1: '#0D0A22', sky2: '#4B2A6E', moon: '#F4EFD8', hills: '#1A1033', hills2: '#0D081C', logo: '#FFFFFF', logoEdge: '#1A1033', panel: '#140E2A', ink: '#EDE6F7' },
  colors: [['sky1', 'Cielo arriba'], ['sky2', 'Cielo abajo'], ['moon', 'Luna'], ['hills', 'Colinas'], ['hills2', 'Colinas cercanas']],
  presets: [
    { name: 'Violeta', style: {} },
    { name: 'Azul', style: { sky1: '#050B1F', sky2: '#1F3F6E', hills: '#0B1A33', hills2: '#050C1C', panel: '#0B1428' } },
    { name: 'Roja', style: { sky1: '#1A0505', sky2: '#6E1A1A', moon: '#FFD9B0', hills: '#2A0A0A', hills2: '#120404', panel: '#1E0808' } },
    { name: 'Verde', style: { sky1: '#04140E', sky2: '#1F5A44', hills: '#0A2419', hills2: '#04120C', panel: '#0A1F17' } },
  ],
  paint: (s, cover) => (s._lowMoon ? moonNight(s, 66, 28) : cover ? moonNight(s, 52, 30) : moonNight(s, 20, 13)),
  logoAt: 'top',
});

export const hongo = make({
  id: 'hongo',
  name: 'Hongo atómico',
  description: 'Una explosión en forma de hongo sobre un horizonte en llamas.',
  defaults: { sky1: '#1A0A08', sky2: '#7A2A12', core: '#FFF1A8', fire: '#FF7A1A', smoke: '#5A1E10', land: '#140806', logo: '#FFE9B0', logoEdge: '#2A0A04', panel: '#1E0C08', ink: '#F6E2C8' },
  colors: [['sky1', 'Cielo arriba'], ['sky2', 'Cielo abajo'], ['core', 'Centro de la explosión'], ['fire', 'Fuego'], ['smoke', 'Humo'], ['land', 'Tierra']],
  presets: [
    { name: 'Fuego', style: {} },
    { name: 'Radiactivo', style: { sky1: '#061206', sky2: '#1E4A12', core: '#F2FFB0', fire: '#8CFF3A', smoke: '#1E3A10', logo: '#E6FFB0', logoEdge: '#061206', panel: '#0A1A08' } },
    { name: 'Polvo', style: { sky1: '#5A4A3A', sky2: '#C9A880', core: '#FFFFFF', fire: '#E8D2A8', smoke: '#8A7458', land: '#3A2E22', logo: '#FFFFFF', logoEdge: '#3A2E22', panel: '#EDE0C8', ink: '#2E2418' } },
    { name: 'Blanco y negro', style: { sky1: '#111111', sky2: '#555555', core: '#FFFFFF', fire: '#BBBBBB', smoke: '#444444', land: '#0A0A0A', logo: '#FFFFFF', logoEdge: '#000000', panel: '#161616', ink: '#EEEEEE' } },
  ],
  paint: (s) => nuke(s),
  logoAt: 'bottom',
});

export const naifTpl = make({
  id: 'naif',
  name: 'Pintura naíf',
  description: 'Atardecer psicodélico pintado a mano: sol con rayos, campo a rayas y marco de ladrillo.',
  defaults: { sky1: '#E84A8A', sky2: '#FF9A3C', sky3: '#FFD84A', sun: '#FFF36B', field: '#E8C23A', field2: '#C9962A', brick: '#B5452E', mortar: '#E8D2B8', ink: '#2A1810', logo: '#FFFFFF', logoEdge: '#7A1E3A', panel: '#FFF1D6' },
  colors: [['sky1', 'Cielo 1'], ['sky2', 'Cielo 2'], ['sky3', 'Cielo 3'], ['sun', 'Sol'], ['field', 'Campo'], ['field2', 'Campo (rayas)'], ['brick', 'Ladrillo'], ['mortar', 'Juntas']],
  presets: [
    { name: 'Psicodélico', style: {} },
    { name: 'Mar', style: { sky1: '#2E8BC0', sky2: '#7FD3E8', sky3: '#C9F0F5', field: '#2E6FA8', field2: '#1E4F80', logoEdge: '#0E2A4A' } },
    { name: 'Campo', style: { sky1: '#7FB8E0', sky2: '#B8E0F0', sky3: '#E8F5F0', field: '#6AA84F', field2: '#4E8A3A', logoEdge: '#2A4A1E' } },
    { name: 'Sin ladrillo', style: { brick: '#E8D2B8', mortar: '#E8D2B8' } },
  ],
  paint: (s) => naif(s, true),
});

export const alambrada = make({
  id: 'alambrada',
  lightTitle: true,
  name: 'Alambrada',
  description: 'Foto sepia detrás de una alambrada en diagonal y rotulación roja.',
  defaults: { photo1: '#D9C8A8', photo2: '#5A4A38', wire: '#1A140E', logo: '#C41E1E', logoEdge: '#FFF3DC', panel: '#EFE6D6', ink: '#1A140E' },
  colors: [['photo1', 'Foto (luz)'], ['photo2', 'Foto (sombra)'], ['wire', 'Alambre']],
  presets: [
    { name: 'Sepia', style: {} },
    { name: 'Blanco y negro', style: { photo1: '#DDDDDD', photo2: '#333333', wire: '#000000', panel: '#F2F2F2', ink: '#111111' } },
    { name: 'Noche', style: { photo1: '#4A5A7A', photo2: '#0A0E18', wire: '#000000', logo: '#FFFFFF', logoEdge: '#000000', panel: '#141A26', ink: '#E6EAF2' } },
    { name: 'Óxido', style: { photo1: '#E8A86A', photo2: '#5A2A12', wire: '#2A1206', logo: '#FFF1D6', logoEdge: '#2A1206' } },
  ],
  paint: (s) => fence(s),
});

export const arbolRojo = make({
  id: 'arbol-rojo',
  name: 'Árbol rojo',
  description: 'Un árbol desnudo de ramas abiertas sobre un cielo encendido.',
  defaults: { sky1: '#FF7A3C', sky2: '#B3122E', tree: '#2A0608', ground: '#3A0A0C', logo: '#FFE9C8', logoEdge: '#2A0608', panel: '#2A0A0C', ink: '#FCE8D8' },
  colors: [['sky1', 'Cielo (centro)'], ['sky2', 'Cielo (bordes)'], ['tree', 'Árbol'], ['ground', 'Suelo']],
  presets: [
    { name: 'Hoguera', style: {} },
    { name: 'Invierno', style: { sky1: '#E8EEF5', sky2: '#9AAFC6', tree: '#1A222C', ground: '#C9D4E0', logo: '#1A222C', logoEdge: '#FFFFFF', panel: '#F2F5F8', ink: '#1A222C' } },
    { name: 'Otoño', style: { sky1: '#FFD27A', sky2: '#C9682A', tree: '#3A1E0A', ground: '#5A2E10', panel: '#3A1E0A' } },
    { name: 'Morado', style: { sky1: '#C77DFF', sky2: '#3C096C', tree: '#10002B', ground: '#10002B', panel: '#1A0838' } },
  ],
  paint: (s) => redTree(s),
});

// «Ley latina»: sin escena, la página es el texto en latín.
export const leyLatina = {
  id: 'ley-latina',
  category: 'Rock transgresivo',
  name: 'Ley latina',
  description: 'Papel gris con un bloque de texto en latín (Cicerón) y letra clásica.',
  defaults: {
    paper: '#D8D4CC', ink: '#2A2724', accent: '#7A1E1E',
    titleFont: 'Cormorant Garamond', titleWeight: 700, titleSize: 18,
    listFont: 'Cormorant Garamond', listWeight: 600, listSize: 7.4,
    latinText: LATIN,
    ...COMMON_DEFAULTS,
  },
  decorations: [{ key: 'decoLatin', label: 'Texto en latín' }, { key: 'decoGrain', label: 'Grano de papel' }],
  presets: [
    { name: 'Gris', style: {} },
    { name: 'Pergamino', style: { paper: '#EFE3C6', ink: '#3A2A18', accent: '#8C2F1C' } },
    { name: 'Negro', style: { paper: '#141414', ink: '#E8E2D6', accent: '#C9A55A' } },
    { name: 'Blanco', style: { paper: '#FAFAF7', ink: '#111111', accent: '#111111' } },
  ],
  controls: standardControls([['paper', 'Papel'], ['ink', 'Texto'], ['accent', 'Acento']], [['Título', 'title'], ['Lista', 'list']], undefined, [{ key: 'latinText', label: 'Texto en latín', type: 'textarea' }]),

  render(ctx) {
    const { style: s, tracks, values } = ctx;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain(s.ink, { dots: 140, opacity: 0.15 })),
      h('div', { style: { position: 'absolute', inset: '8mm 10mm 7mm', display: 'flex', flexDirection: 'column' } },
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, s.titleSize], { color: s.ink, textAlign: 'center', letterSpacing: '0.12em', lineHeight: 1.05, flex: 'none', textWrap: 'balance' }),
        text(fill(s.artistText, values), [s.listFont, 500, s.listSize * 1.1], { color: s.accent, textAlign: 'center', fontStyle: 'italic', margin: '0.5mm 0 2.5mm', flex: 'none' }),
        trackColumns(s, tracks, { font: [s.listFont, s.listWeight, s.listSize], color: s.ink, numberColor: s.accent, numberKind: 'roman', align: 'baseline', numberStyle: { minWidth: '2.4em', textAlign: 'right' } }),
        text(fill(s.infoText, values), [s.listFont, 500, s.listSize * 0.9], { color: s.ink, opacity: 0.7, textAlign: 'center', fontStyle: 'italic', marginTop: '2mm', flex: 'none' })));
  },

  renderCover(ctx) {
    const { style: s, values } = ctx;
    const latin = s.latinText || LATIN;
    return layer({ background: s.paper, overflow: 'hidden' },
      deco(s, 'decoGrain', () => grain(s.ink, { dots: 200, opacity: 0.18, seed: 9 })),
      h('div', { style: { position: 'absolute', inset: '12mm', display: 'flex', flexDirection: 'column', justifyContent: 'center' } },
        deco(s, 'decoLatin', () => text(`${latin} ${latin}`, [s.listFont, 500, 9.5], { color: s.ink, textAlign: 'justify', lineHeight: 1.35, hyphens: 'auto', opacity: 0.85 })),
        h('div', { style: { borderTop: `0.3mm solid ${s.ink}`, margin: '5mm 0 3mm' } }),
        text(fill(s.titleText, values).toUpperCase(), [s.titleFont, s.titleWeight, 15], { color: s.ink, letterSpacing: '0.2em', textAlign: 'center' }),
        text(fill(s.artistText, values), [s.listFont, 500, 10], { color: s.accent, fontStyle: 'italic', textAlign: 'center', marginTop: '1mm' })));
  },
};

/** En la galería son una sola plantilla con la escena a elegir; cada escena conserva su id y sus colores. */
export const ESCENA = { id: 'escena', name: 'Escena pintada', option: 'Escena', first: 'arbol-rojo-2', description: 'Un paisaje pintado a toda la página, a elegir entre tres, con el logotipo a brocha.' };

export default [carretera, lunaLlena, leyLatina, hongo, naifTpl, alambrada, arbolRojo];
