# Disc Studio: hoja de ruta

Estado real de cada parte del encargo «Disc Studio: evolución integral de CD
Booklet Designer». Se actualiza a medida que se avanza.

Leyenda:
- ✅ **Hecho y probado**: funciona en escritorio y en web, con prueba
  automática o comprobación con Playwright.
- 🟡 **Parcial**: existe una parte; se indica qué falta.
- ⬜ **Pendiente**: no existe todavía.
- 🚫 **Limitado por la plataforma**: se explica por qué y qué alternativa hay.

Las pruebas que existen son `npm test` (unitarias de `src/shared`),
`npm run smoke` (recorre la app de escritorio con xvfb, exporta PDF y PNG en
todas las plantillas) y las pruebas de la web con Playwright en escritorio y
en un iPhone emulado (sin errores de consola, sin scroll horizontal).

---

## Rediseño integral (en curso)

Antes y después, y dónde ha ido cada función:
[docs/rediseno/auditoria.md](docs/rediseno/auditoria.md). Arte encargado fuera:
[ART_REQUESTS.md](ART_REQUESTS.md).

| Parte | Estado | Notas |
|---|---|---|
| Sistema de temas (Graphite Studio, Analog, Acid Disc, Titanium, Swiss Edition, Pearl) | ✅ | `styles/tokens.css` y `themes.css`; contraste comprobado en `test/themes.test.js`. Todos menos Graphite llevan ondas animadas (`waves.js`). |
| Cuatro espacios: Inicio, Diseñar, Imprimir y Grabar | ✅ | `workspace.js` y `spaces/`. |
| Inicio y asistente de proyecto | ✅ | `spaces/home.js`, `wizard.js`. |
| Editor: raíl, panel, partes del disco, reglas, guías, propiedades y barra inferior | ✅ | `tools.js`, `inspector.js`, `surfaces.js`, `strip.js`, `canvas-tools.js`. |
| Interfaz del móvil: diseño a pantalla completa, herramientas abajo, hojas, visor de plantillas y estilos con el dedo, acciones de lo elegido y zoom con dos dedos | ✅ | `workspace.js`, `design-viewer.js`, `selection-bar.js`. Probada con Chromium emulando 390 × 664 y 320 × 568; falta en un iPhone de verdad. |
| Espacio Imprimir con vista a escala y comprobaciones | ✅ | `spaces/print.js`; la vista y el PDF salen del mismo código (`src/print/pages.js`). |
| Asistente de pegatinas y perfiles de impresora | ✅ | `spaces/sticker-assistant.js`: modo guiado o «ya sé lo que hago», prueba de las X (`src/shared/print-trial.js`), código de hoja (`src/shared/sheet-code.js`) y fotos con las pegatinas reales encima (`feed-photo.js`). **Falta probarlo en impresoras reales.** |
| Espacio Grabar: reproductor, onda, medidores y registro | ✅ | `player.js`, `panels/burn.js`. |
| Bienvenida y ayuda por herramienta | ✅ | `help.js`, con enlace al manual. |
| Manuales (uso, imprimir y calibrar, problemas, desarrollo) | ✅ | En `docs/`. Sólo en español. |
| Marca | ✅ | Símbolo «ds», nombre, icono y favicon (BRD-001 a BRD-004). |
| Ilustraciones, texturas y fotogramas | 🟡 | Hechas las de la bienvenida, Inicio y Grabar vacíos, las dos fotos de la impresora y las ocho de voltear la hoja y meterla en el cajón. **Falta**: comparar al trasluz (PRT-003) y los gestos de doblar el librito y montar la caja (ANI-003 y ANI-004), en `ART_REQUESTS.md`. Mientras, provisionales con su identificador. |
| Colecciones de plantillas con arte pintado | ⬜ | Solicitud 6 de `ART_REQUESTS.md`. |
| Sangrado (margen de corte) en librito y trasera | ✅ | 3 mm por defecto (0, 2 o 3 en *Imprimir → Papel*): `addBleed()` en `src/print/pages.js` refleja el borde del diseño. Sólo con marcas de corte. |
| Textos de los paneles en inglés y valenciano | ✅ | Todos, también las hojas impresas y los menús de escritorio; un test avisa si falta alguno. |

---

## Auditoría inicial (versión 1.17.1)

Qué había antes de empezar Disc Studio:

| Área | Estado | Dónde |
|---|---|---|
| Electron (Windows, NSIS y portable) con actualización automática | ✅ | `src/main`, `build.yml` |
| Versión web en GitHub Pages, carpeta por versión | ✅ | `scripts/build-web.js` |
| Diseño para móvil | ✅ | bloque `@media (max-width: 820px)` de `app.css` |
| 103 plantillas editables (HTML/CSS, medidas en mm) con estilos de un clic | ✅ | `src/shared/templates`. 817 estilos: 344 hechos a mano y 473 de la biblioteca (`src/shared/style-library.js`: 78 paletas con nombre y 16 parejas de letras, repartidas por plantilla con el contraste comprobado). |
| Galería con buscador, categorías y favoritas | ✅ | `panels/gallery.js` |
| Explorador de estilos | ✅ | `src/renderer/style-explorer.js` (Ctrl+E): todos los estilos en grande, filtros por ambiente y color con recuento, buscador, favoritos, vista previa grande al pasar el ratón, comparar con el actual, aplicar todo / sólo colores / sólo letras, teclado y versión móvil. |
| Guardar ajustes como plantilla propia (archivo) | ✅ | `panels/design.js` |
| Librito de 2 caras (portada + lista, 240 × 120 mm) | ✅ | `panels/booklet.js` |
| Trasera de caja normal con lomos (151 × 118 mm) | ✅ | `src/shared/tray.js` |
| Pegatina del CD, hojas de etiquetas, calibración, hoja de prueba | ✅ | `disc-label.js`, `panels/label.js` |
| Stickers PNG (mover, girar, escalar, sombra, volteo) | ✅ | `preview.js` |
| Textos de la pegatina movibles y en arco | ✅ | `panels/label.js` |
| Código QR y Code 128 reales | ✅ | `src/shared/codes.js` |
| PDF directo en escritorio (`printToPDF`), diálogo de imprimir en web | ✅ | `src/print`, `src/web/print-bridge.js` |
| PNG a 300 ppp con pHYs | ✅ | `src/main/png.js`, `src/web/api.js` |
| Deshacer/rehacer | ✅ | `store.js` |
| Autoguardado y recuperación (IndexedDB) | ✅ | `autosave.js` |
| Tema claro/oscuro/automático | ✅ | `theme.js` (ahora, seis temas) |
| Tipografías: incluidas sin conexión + catálogo de Google, Fontshare y Fontsource | ✅ | `fonts.js`, `fontpicker.js` |
| Canciones: pegar lista, `.cue`, audios con etiquetas, herramientas | ✅ | `panels/tracks.js` |
| Listas de Spotify, Deezer, Tidal y YouTube; exportar M3U8/CSV/TXT | ✅ | `src/shared/playlist.js` |
| Grabar: WAV de CD 44,1 kHz/16 bits con etiquetas, reparto en CDs 74/80 min, `.m3u8`, ZIP | ✅ | `panels/burn.js`, `audio-cd.js` |
| Licencias de terceros | ✅ | `prepare-vendor.js`, `about.js` |

---

## Fase 1: fundamentos

| Tarea | Estado | Notas |
|---|---|---|
| Auditoría del código | ✅ | Arriba. |
| Cambio de nombre a Disc Studio (título, marca, metadatos, README, escritorio) | ✅ | El repositorio y la dirección web no cambian (`/cd-booklet-designer/`). El `appId` de Electron y la extensión `.cdbook` se mantienen para que se actualicen las instalaciones y se abran los proyectos antiguos. Los datos del escritorio siguen en la carpeta de antes. |
| Logotipo, favicon e icono propios | ✅ | `src/renderer/brand.js` (SVG); `scripts/make-icons.js` genera los PNG. |
| Compatibilidad con proyectos antiguos | ✅ | `normalizeState()` rellena lo que falta; formato `cdbook` versión 1. |
| Sistema de traducciones (es, en, ca) | ✅ | Armazón con claves (`i18n.js`) y paneles por su propio texto (`src/shared/i18n`, `translate.js`). |
| Barra de estado inferior (zoom, medidas, resolución, estado, avisos) | ✅ | Escritorio. En el móvil se oculta. |
| Nombre del proyecto e indicador de guardado en la barra superior | ✅ | |
| Diálogo de ajustes (tema, idioma, resolución de exportación) | ✅ | |
| Rediseño completo como espacio de trabajo con inspector a la derecha | ✅ | Ver «Rediseño integral». |
| Modo básico / avanzado | 🟡 | Interruptor en «Capas» (`prefs.editorMode`): el avanzado enseña más opciones en el inspector. El resto de paneles aún no lo usa. |

## Fase 2: editor profesional

| Tarea | Estado | Notas |
|---|---|---|
| Editor libre con capas (texto, formas, imágenes, QR…) | ✅ | `src/shared/layers.js` (modelo y dibujo, tests en `test/layers.test.js`) y `panels/layers.js`: texto con campos (`{artista}`…), rectángulo, círculo, línea, imagen y QR; mover, escalar, cambiar ancho y alto y girar con ratón o dedo; ocultar, bloquear, duplicar, ordenar y atajos de teclado. Van en cualquier página del librito y salen en PDF, PNG y SVG. |
| Inspector contextual | ✅ | El de la capa elegida (o de varias). |
| Alineación, distribución, guías magnéticas | ✅ | Imanes con el centro, los bordes, el margen de seguridad y las demás capas (Alt los quita); giro a 90° (Mayús, 15°). |
| Convertir una plantilla en objetos editables | ⬜ | Las plantillas son HTML generado; habría que exponer sus bloques como capas. |
| Importar fuentes TTF/OTF/WOFF/WOFF2 | ✅ | «Tus tipografías» en el selector (`src/shared/user-fonts.js`): lee el nombre, el grosor y la licencia (avisa si no deja incrustarla) y la guarda en el proyecto. |
| Biblioteca de recursos (formas, iconos, texturas) | ⬜ | |
| Identidad visual automática: colores de la portada | ✅ | `src/shared/palette.js` (k-medias local, sin servicios externos) y sección «Colores de la portada» en *Diseño*. |
| Paletas complementaria, análoga y monocroma | ✅ | |
| Detección de contraste insuficiente (WCAG) | ✅ | |
| Aplicar la paleta al librito y a la pegatina a la vez | ✅ | Asigna fondo, texto y acentos según los controles de color de cada plantilla. |
| Bloquear elementos frente a cambios globales | ⬜ | Necesita el editor libre. |

## Fase 3: diseño físico

| Tarea | Estado | Notas |
|---|---|---|
| Retoque de fotos sin tocar la original | ✅ | `src/shared/photo-look.js`, `test/photo-look.test.js`: exposición, brillo, contraste, saturación, temperatura, desenfoque, opacidad y filtros. |
| Tipografías propias guardadas en el equipo | ✅ | Se suben una vez y sirven en todos los proyectos, con sus grosores y si están en uso (`src/renderer/my-fonts.js`). |
| Plantillas propias y paquetes | ✅ | `.cdtemplate` con varios diseños, imágenes, tipografías, miniatura, autor y licencia (`src/shared/template-pack.js`, `test/template-pack.test.js`). |
| Vista previa 3D | ✅ | «Ver en 3D» (`src/renderer/preview3d.js`): caja negra con la lista por dentro, transparente con su trasera, o fina; cerrada, abierta, disco, librito y todo junto. Imagen de 3000 px con fondo transparente, blanco u oscuro. Three.js se carga sólo al abrirla. |
| Libretos multipágina con imposición | ✅ | 4, 8, 12 o 16 páginas (`src/shared/pages.js`, tests en `test/pages.test.js`): la lista en la página que se elija, páginas libres con capas y PDF ya montado a caballete para imprimir a doble cara. |
| Formatos: jewel, slim, digipak, OBI, DVD… | 🟡 | Hay librito slim/jewel (120 × 120) y trasera de jewel. |
| Plantillas nuevas | 🟡 | 103 plantillas. Faltan las de la lista nueva (OBI, Frutiger Aero, Ruta del Bakalao…). |
| Colecciones multidisco | ✅ | Herramienta «Proyecto»: añadir discos con el mismo diseño, pasar de uno a otro, llevar el diseño a los demás (con copia de lo anterior) y `{coleccion}`, `{disco}`, `{discos}` en los textos. Pegatinas de varios discos en una hoja. Cada disco es un proyecto (`src/shared/collection.js`, `test/collection.test.js`). |

## Fase 4: impresión

| Tarea | Estado | Notas |
|---|---|---|
| PDF directo | 🟡 | Escritorio: sí (`printToPDF`, vectorial). Web: diálogo de imprimir del navegador (también vectorial). |
| PNG a 150, 300 o 600 ppp | ✅ | Se elige en Ajustes; la resolución va dentro del archivo (pHYs). Probado en escritorio (5669 × 2835 px a 600 ppp) y en web. |
| JPEG | ✅ | Misma resolución que el PNG, con la densidad en el bloque JFIF y calidad ajustable. |
| SVG | ✅ | `export-svg.js`: la hoja a tamaño real en mm, con imágenes y tipografías dentro. Va con `foreignObject`: se ve bien en los navegadores, pero Inkscape e Illustrator no leen bien su texto (para la imprenta, el PDF). |
| Hoja de calibración con reglas | ✅ | «Hoja de calibración (PDF)» (menú *Archivo* y «⋯»): reglas de 150 y 200 mm, cuadrado de 120 mm, círculo de 117 mm con agujero de 15 mm, cuadrado de 50 mm y recuadro a 5 mm del borde. Probada: el PDF sale en A4 a tamaño real. |
| Marcas de corte y plegado | ✅ | Ya existían en el PDF. |
| Inspector de calidad | 🟡 | Avisos de títulos que no caben, lista que no cabe, duración > 80 min, imágenes de baja resolución (nuevo). Faltan textos pequeños y elementos fuera del área. |
| PDF/X, CMYK, perfiles ICC | 🚫 | Ni Chromium ni el navegador generan PDF/X ni CMYK. No se simula. |

## Fase 5: música

| Tarea | Estado | Notas |
|---|---|---|
| Metadatos básicos (título, artista, álbum, año, género, pista, carátula) | ✅ | |
| Metadatos avanzados (compositor, ISRC, sello…) | ⬜ | |
| MusicBrainz / Cover Art Archive / Discogs | 🟡 | MusicBrainz y Cover Art Archive hechos («Buscar en MusicBrainz» en *Canciones*, `src/shared/musicbrainz.js` y `src/renderer/musicbrainz-dialog.js`): busca ediciones, trae pistas con duración (elige disco si hay varios), artista, título, año y portada; escritorio y web (CORS), una petición por segundo y User-Agent propio en escritorio. Falta Discogs: pide un token del usuario. |
| Reproductor | ✅ | Forma de onda real, medidores de nivel por canal, anterior y siguiente. Sigue sonando al cambiar de espacio. |
| Medir: LUFS, pico real, contraste, saturación y silencios | ✅ | `src/shared/audio/measure.js`; comparado con ffmpeg (`scripts/check-audio.mjs`). |
| Masterizar: volumen por canción o álbum, ecualizador, compresor, limitador, fundidos y recorte | ✅ | «Sonido» (`sound-dialog.js`), con comparación al mismo volumen. Ver `docs/audio.md`. |
| Pausas y mezclas entre canciones | ✅ | `discTracks` en `disc-audio.js`. |
| WAV de CD 44,1 kHz/16 bits | ✅ | Exacto si el archivo ya es de CD. |
| BIN/CUE y WAV/CUE | ✅ | `src/shared/disc-image.js`. El `.cue` lleva los títulos (CD-Text). |

## Fase 6: distribución

| Tarea | Estado | Notas |
|---|---|---|
| PWA (manifest, instalación) | ✅ | `manifest.webmanifest` generado por `build-web.js`. |
| Funcionamiento sin conexión (Service Worker) | ✅ | `sw.js`: guarda la app de la versión actual al instalarse; las tipografías se guardan al usarse. Las listas de música y las fuentes del catálogo en línea necesitan conexión. |
| Canal de pruebas (beta) | ⬜ | Para probar los cambios antes de que lleguen a `main` y a la web de todos. Aplazado a petición del autor. |
| Escritorio en Linux y macOS | ⬜ | Electron ya lo permite; falta configurarlo en `build.yml` y probarlo. |
| Grabación nativa en escritorio | 🟡 | App de Windows, con IMAPI2 (`src/main/burn.js`, `burn/imapi-burn.ps1`, `burn-dialog.js`): del tirón sin pausas o canción a canción, y comprobación del índice. El montaje de la imagen se prueba en Windows sin grabadora (`windows-check.yml`) y el diálogo, con una simulada; **falta probarlo con una grabadora de verdad**. Pendiente: borrar CD-RW; Linux/macOS. |
| Grabación en la web | 🚫 | El navegador no tiene acceso a la grabadora: la web guarda los WAV y la lista (carpeta o ZIP). |
| Intercambio de plantillas | 🟡 | Ya se exportan e importan ajustes como archivo. Faltan autor, licencia, miniatura y paquetes. |

---

## Limitaciones técnicas conocidas

- **La web no puede grabar discos** ni leer la grabadora. Exporta los WAV y
  la lista para un programa de grabación.
- **Grabación directa (Windows)**: canción a canción, IMAPI2 pone siempre 2 s
  entre pistas; sin pausas hace falta una grabadora que admita grabar del
  tirón. IMAPI2 no escribe CD-Text: para eso está la imagen BIN + CUE.
- **Listas de música en la web**: sólo Deezer (JSONP). Spotify, Tidal y
  YouTube no envían cabeceras CORS: hay que usar el escritorio o pegar la
  lista.
- **PDF/X y CMYK**: Chromium sólo genera PDF en RGB. No se ofrece la opción
  hasta tener un motor que lo haga de verdad.

---

## Otras áreas del encargo

| Área | Estado | Notas |
|---|---|---|
| Pantalla de inicio con proyectos recientes y miniaturas | ✅ | `spaces/home.js` y `library.js` (IndexedDB, `idb.js`): nuevo, abrir, ejemplo; recientes con miniatura, buscar, renombrar, duplicar y borrar. |
| Recuperación tras cierres inesperados | ✅ | `autosave.js`. |
| Historial de versiones y copias de seguridad | ✅ | Una versión cada 10 minutos de trabajo y otra al guardar (hasta 15 por proyecto), y se restaura desde la pantalla de inicio. Se quedan en el navegador o en el equipo, nunca se suben. |
| Importar fuentes TTF/OTF/WOFF/WOFF2 propias | ✅ | `src/shared/user-fonts.js`. |
| Ajustes de imagen no destructivos (brillo, contraste…) | 🟡 | Las plantillas «Con foto» tienen filtros (B/N, sepia, saturado…). Falta un panel general. |
| Accesibilidad: foco visible, etiquetas, teclado | ✅ | Recorrido con el tabulador y comprobación automática de nombres, foco y botones anidados en todos los espacios y diálogos; contraste alto de Windows; móvil tumbado. Falta oírla con un lector de pantalla de verdad (NVDA, VoiceOver). |
| Reducir animaciones | ✅ | Sigue al sistema y se puede forzar en Ajustes. |
| Privacidad: sin cuentas, sin telemetría, todo local | ✅ | Explicado en Ajustes y en el README. Conexiones externas: tipografías del catálogo, listas de música y MusicBrainz / Cover Art Archive, sólo cuando se piden. |
| Formatos de proyecto portables | ✅ | `.cdbook` es JSON con las imágenes dentro. |

## Registro

- **Sin publicar**: en el iPhone y el iPad se imprime con el PDF exacto desde el menú del
  sistema, porque Safari pone sus márgenes y corta las pegatinas (visto en una captura
  real; **falta probarlo en un iPhone con papel**). La pegatina sin foto de portada
  estrena fondos redondos a juego con cada plantilla; antes enseñaba la hoja de la lista
  vacía, con recuadros y rótulos sueltos.
  Impresión: corrección de escala por impresora midiendo la hoja de calibración, formatos
  de hoja propios (hasta 8 pegatinas), lista de hojas empezadas, empezar de cero la
  calibración e inspector antes de imprimir (fotos, letra pequeña, contraste, textos
  junto al corte, hojas imposibles), que separa lo que impide imprimir de los avisos.
  Editor: grupos, recuadro de selección, copiar y pegar entre páginas y proyectos, agrandar
  y girar varias a la vez, imanes que cuentan el giro y buscan el mismo hueco, y datos
  del disco con un botón (con aviso si hay una errata).
  Escritorio: Electron 45, ventanas aisladas, comprobación de todo lo que pide la
  interfaz y una sola ventana. Los proyectos se guardan de golpe (un corte no estropea el
  archivo), los `.cdbook` cortados se reparan, los dañados se recuperan de la copia de
  la app y el original de un proyecto adaptado queda en sus versiones.
- **v3.3.0**: cómo se mete la hoja de pegatinas se ve con fotos de unas manos,
  paso a paso, con las pegatinas del proyecto encima. Cinco temas llevan ondas
  animadas en Inicio (en el móvil, en la barra). Interfaz del móvil rehecha, y las
  ilustraciones de la bienvenida y de las pantallas vacías. En el móvil, el buscador
  de proyectos ya no tapa el título y nada se sale en pantallas de 320 px.
- **v3.2.0**: en el iPhone y Safari, imprimir vuelve a abrir directamente el
  diálogo de la impresora, a tamaño real y sin hoja en blanco (medido con WebKitGTK;
  falta probarlo en un iPhone de verdad); el PDF, en un botón aparte. Las fotos y los
  dibujos de «Imprimir» llevan el diseño del proyecto: pegatinas elegidas, reparto
  en el folio y caja montada. Arreglada la animación «Ver cómo se coloca».
  En «Imágenes», las fotos (fondo, portada y collages) se encuadran como en un
  editor: la foto entera, apagada donde queda fuera, para moverla y ampliarla.
  El aviso de poca resolución ya no confunde la portada con la foto de fondo.
  15 diseños de portada, vista 3D rehecha, y buscador de plantillas y estilos por
  color y ambiente. Revisión completa de la app: los títulos largos se ajustan
  solos, la lista crece con pocas canciones, el selector de tipografías se usa bien
  en el móvil y no se pisa nada en ventanas estrechas. **En Chrome y Edge, guardar un
  proyecto nuevo ya no escribe encima del archivo del anterior.**
- **v3.1.0**: Imprimir junta dos carátulas en un folio (portada o interior
  con la trasera) y deja elegir el reparto. Móvil: los avisos son un icono que
  abre la lista, y las plantillas van a tres columnas con una sola fila de
  controles. Grabar: una lista de Tidal, Spotify… da también títulos y artistas.
  Pegatinas: asistente nuevo (guiado o «ya sé lo que hago»), prueba de las X sin
  gastar pegatinas, fotos de la bandeja y código en las hojas empezadas. iPhone y
  Safari: se imprime un PDF exacto, sin hoja en blanco ni cambios de escala.
- **v3.0.0**: logotipo nuevo.
- **v3.0.0**: sangrado en el librito y la trasera; la cuadrícula de
  «Synthwave» y «Rave» vuelve a verse y la barra lateral de «Cabecera + lista»
  sale en el PDF igual que en pantalla con listas cortas.
- **v3.0.0**: rediseño integral de la interfaz (temas, cuatro espacios,
  partes del disco, Imprimir con asistente de pegatinas, Grabar con reproductor
  y medidores). Web: imprimir ya no estropea el uso sin conexión, y
  funciona también sin ella; las letras de la interfaz se guardan al instalar.
- **v2.2.0**: 473 estilos nuevos y explorador de estilos; arreglos de
  la barra superior y de la de la vista previa entre 821 y 1720 px de ancho.
- **v2.1.0**: editor libre con capas e inspector,
  pantalla de inicio con proyectos recientes y versiones, tipografías propias,
  exportar SVG, vista previa 3D, librito de 4 a 16 páginas con imposición,
  búsqueda en MusicBrainz con portada de Cover Art Archive, y grabación
  directa en Windows. Pruebas: `npm test` (83), `npm run smoke` y la web con
  Playwright en ordenador e iPhone emulado (capas, inicio, tipografía, 3D,
  librito de 8 páginas con su PDF), sin errores y sin scroll horizontal.
- **Grabación directa** (v2.1.0): pestaña «Grabar» en la app de
  Windows, con IMAPI2 (Track-At-Once). Pruebas: `test/disc-burn.test.js`,
  `npm run smoke` (fuera de Windows los botones salen desactivados) y la
  web con Playwright (no aparece el botón). Sin probar en una grabadora real.
- **v2.0.0** (fase 1 y partes de las fases 2, 4 y 6): nombre e identidad
  Disc Studio, traducciones del armazón (es/en/ca), ajustes, barra de estado,
  nombre del proyecto y estado de guardado, colores de la portada con
  armonías y contraste, PNG/JPEG a 150/300/600 ppp, hoja de calibración,
  aviso de imágenes con poca resolución, PWA instalable y sin conexión.
  Pruebas: `npm test` (unitarias, incluidas paleta, JPEG e idiomas),
  `npm run smoke` completo y la web con Playwright en ordenador y iPhone
  emulado (sin errores, sin scroll horizontal, exportación JPEG, ajustes en
  los tres idiomas, recarga sin conexión).
