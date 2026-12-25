// Manifiesto de recursos gráficos. Cada recurso que se pide fuera (ver
// ART_REQUESTS.md) tiene aquí su ficha. Mientras `ready` sea false, la app
// pinta un provisional señalado con el identificador; al llegar el archivo se
// copia en `file` (dentro de src/renderer/assets) y se pone `ready: true`.
//
// { id, file, use, w, h, theme?, alt, ready, frames?, key?, ms? }
//   use:    dónde se usa (lo buscan art.js y las pantallas)
//   alt:    texto alternativo ('' si es decorativo)
//   frames: animación por fotogramas. `file` lleva «{n}» (1, 2, 3…); `key` es el
//           fotograma que se ve quieto con movimiento reducido; `ms`, lo que
//           dura cada uno. La app pone pausa y repetir (motion.js).
const PRINT = (id, name, alt) => ({ id, file: `printing/${name}.webp`, use: `print.${name}`, w: 1200, h: 900, alt, ready: false });
const ANIM = (id, name, frames, key, alt) => ({ id, file: `animations/${name}-{n}.webp`, use: `print.${name}`, w: 1200, h: 900, frames, key, ms: 1000, alt, ready: false });

export const RESOURCES = [
  // Marca. El símbolo y el nombre son siluetas: la app los pinta con los colores
  // del tema. El icono y el favicon salen del símbolo (scripts/make-icons.js) y
  // están en renderer/brand, que es donde los buscan el instalador y la web.
  { id: 'BRD-001', file: 'brand/symbol.svg', use: 'brand.symbol', w: 256, h: 256, alt: '', ready: true },
  { id: 'BRD-002', file: 'brand/logo-horizontal.svg', use: 'brand.logo', w: 960, h: 256, alt: 'Disc Studio', ready: true },
  { id: 'BRD-002b', file: 'brand/wordmark.svg', use: 'brand.wordmark', w: 310.4, h: 64, alt: '', ready: true },
  { id: 'BRD-003', file: '../brand/icon-512.png', use: 'brand.icon', w: 512, h: 512, alt: 'Disc Studio', ready: true },
  { id: 'BRD-004', file: '../brand/favicon.svg', use: 'brand.favicon', w: 64, h: 64, alt: '', ready: true },
  // Texturas de los temas
  { id: 'THM-001', file: 'themes/acid-topbar.webp', use: 'theme.topbar', theme: 'acid', w: 2400, h: 160, alt: '', ready: false },
  { id: 'THM-002', file: 'themes/analog-surface.webp', use: 'theme.surface', theme: 'analog', w: 512, h: 512, alt: '', ready: false },
  // Impresión: láminas quietas
  { ...PRINT('PRT-001', 'rear-feed', 'Impresora con un folio de pie en la bandeja de atrás'), ready: true },
  { ...PRINT('PRT-002', 'front-cassette', 'Impresora con un folio tumbado en el cajón de delante'), ready: true },
  PRINT('PRT-003', 'against-light', 'Dos hojas superpuestas contra una ventana para comparar su alineación'),
  // Impresión: gestos por fotogramas
  { ...ANIM('ANI-005', 'flip-sheet', 4, 3, 'Unas manos voltean la hoja como la página de un libro'), w: 768, h: 512 },
  { ...ANIM('ANI-002', 'load-cassette', 4, 2, 'Unas manos meten la hoja en el cajón y arriman las guías del papel'), w: 768, h: 512 },
  ANIM('ANI-003', 'fold-booklet', 5, 3, 'Unas manos doblan una hoja apaisada por el centro'),
  ANIM('ANI-004', 'case-assembly', 5, 4, 'El librito entra bajo las pestañas de la tapa de una caja de CD'),
  // Introducción y estados vacíos
  { id: 'ONB-001', file: 'onboarding/welcome.webp', use: 'onb.welcome', w: 1200, h: 800, alt: '', ready: true },
  { id: 'EMP-001', file: 'illustrations/empty-projects.webp', use: 'empty.projects', w: 720, h: 480, alt: '', ready: true },
  { id: 'EMP-002', file: 'illustrations/empty-burn.webp', use: 'empty.burn', w: 720, h: 480, alt: '', ready: true },
];
