# Disc Studio: notas para trabajar en el proyecto

Aplicación para diseñar, imprimir y grabar CD (libretos, pegatinas y discos de
audio). Antes se llamaba CD Booklet Designer: el repositorio, la dirección
web, el `appId` de Electron, la extensión `.cdbook` y las claves `cdb-` de
`localStorage` conservan el nombre antiguo a propósito (compatibilidad). El
estado de cada parte del plan grande está en `ROADMAP.md`: actualízalo al
terminar algo. Lo que cambia en cada versión, en `CHANGELOG.md`. Desde la 4.0 el proyecto está
en mantenimiento: nada de funciones nuevas grandes si no las pide quien lo usa. Los manuales de usuario están en `docs/` (`manual.md`, `imprimir.md`,
`problemas.md`, `plantillas.md`) y el `README.md` es corto: si cambia algo que se ve,
cámbialo ahí. Hay **dos versiones de la misma app**, y las dos son igual de
importantes:

- **Escritorio (Windows)**: Electron. Su código está en `src/main` (proceso
  principal) y `src/main/preload.cjs` (puente `window.api`).
- **Web**: GitHub Pages, https://lucasgomi.github.io/cd-booklet-designer/.
  Usa los mismos archivos de `src/renderer`, `src/shared` y `src/print`. El
  puente `window.api` lo implementa `src/web/api.js` con lo que ofrece el
  navegador.

## Reglas

1. **Todo lo nuevo tiene que funcionar en las dos versiones.**
   - Si añades un método a `window.api` (`preload.cjs` + `ipcMain` en
     `main.js`), añade también su versión en `src/web/api.js`.
   - Guardar y abrir van por descarga o por la API de archivos, el PDF por
     el diálogo de imprimir y el PNG por html-to-image.
2. **La web tiene que ir bien en el móvil.**
   - Las reglas de pantalla estrecha están en los bloques
     `@media (max-width: 820px), (max-height: 500px) and (pointer: coarse)` de
     `styles/shell.css`, `styles/spaces.css` y `app.css` (lo segundo es un móvil
     tumbado). En JavaScript, la misma condición es `narrow` (`narrow.js`).
   - En el móvil la maqueta es otra:
     - Barra compacta arriba (deshacer y menú «⋯»; las acciones llevan
       `data-cmd`) y las partes del disco como fichas.
     - El diseño ocupa la pantalla. Abajo, la fila de herramientas (orden:
       `mo` en `TOOLS`) y los cuatro espacios. Nada fijo entre el diseño y ellos.
     - El panel de la herramienta sólo sale al pedirlo (`setTool`,
       `closePanel`, `isPanelOpen` en `workspace.js`): hoja desde abajo que se
       estira y se baja con el dedo (`.mp-open`) o, si es de elegir o de
       rellenar (`full: true`), a pantalla completa con botón de salir (`.mp-full`).
     - Elegir entre muchos (plantillas, estilos): a pantalla completa y, al tocar
       uno, `design-viewer.js`, que los pasa con el dedo.
     - Con algo elegido en el lienzo, `selection-bar.js` ocupa el sitio de las
       herramientas. Dos dedos acercan (`setupPinch` en `preview.js`).
     - `toast` cambia «Ctrl+Z…» por un botón «Deshacer».
   - Los elementos `.desk-only` y `.mobile-only` separan las dos maquetas.
   - Nada puede desbordar a lo ancho, los controles deben ser cómodos para
     el dedo y los arrastres usan eventos `pointer`.
   - Pruébalo con Playwright en un móvil emulado (`devices['iPhone 13']`), de
     pie y tumbado (844 × 390).
3. **Escritorio y web salen juntos.**
   - Una release se lanza con el workflow `build.yml` (workflow_dispatch
     sobre `main`, con el input `release`, por ejemplo `v1.8.0`). En una
     sola ejecución:
     1. Compila los `.exe` y crea la release con `latest.yml` (la usa la
        actualización automática).
     2. Publica la web con la misma versión.
   - No publiques la web sola salvo para arreglar un despliegue (`pages.yml`,
     manual).
   - Cada versión de la web va en su propia carpeta (`/v1.8.0/…`), así el
     navegador no mezcla archivos en caché de versiones distintas.
   - La raíz (`index.html`) es la propia app, con sus archivos apuntando a
     esa carpeta: la dirección que ve el usuario no cambia nunca.
   - `boot.js` recarga la página si la copia en caché pide una versión que
     ya no existe.
   - `404.html` manda los enlaces viejos a la raíz.
   - Todo esto lo genera `scripts/build-web.js`.
   - Las rutas de la app que no sean módulos tienen que ser absolutas o
     relativas a `import.meta.url`, nunca a la página.
   - Desde Claude Code: `gh api -X POST repos/lucasgomi/cd-booklet-designer/actions/workflows/build.yml/dispatches -f ref=main -f 'inputs[release]=vX.Y.Z'`.
4. **Textos de ejemplo genéricos.** El proyecto de ejemplo
   (`src/renderer/example.js`) y los textos de muestra usan nombres
   inventados («Artista de Ejemplo», «Grandes Éxitos»), nunca artistas
   reales.
5. **Interfaz, comentarios y commits en español.** Antes de escribir o cambiar un texto visible,
   lee `LANGUAGE-GUIDE.md`: tono, glosario en los tres idiomas y convenciones.
   `test/translator.test.js` comprueba el vocabulario, las claves y los huecos. Un error se
   enseña con `errorText(err)` (`src/shared/error-text.js`), nunca con `err.message`.
6. **Inspirarse, no copiar.** Las plantillas pueden inspirarse en el estilo
   de portadas reales (como la serie «Rock transgresivo»), pero sin
   reproducir portadas, logos ni nombres de grupos.

## Comprobar antes de subir

- `npm test`: tests unitarios de `src/shared`.
- `npm run smoke`: recorre la app de escritorio con xvfb, hace capturas y
  exporta PDF y PNG. Salida en `smoke-out/` y `report.json`.
  - `CDBOOK_SMOKE_ONLY=id1,id2` prueba solo esas plantillas.
  - `CDBOOK_SMOKE_LONG=45` prueba un disco largo en todas.
  - `CDBOOK_SMOKE_OUT=carpeta` cambia la salida y el perfil: sirve para lanzar
    a la vez varias tandas de `CDBOOK_SMOKE_ONLY` (entera tarda unos 20 min).
- `npm run check:screens` (con la web compilada): 12 tamaños, 3 idiomas y 13 temas; avisa de lo
  que se sale, se corta o es pequeño para el dedo. `--sizes`, `--langs` y `--themes` acotan.
- Al cambiar `src/main` o las dependencias, `windows-check.yml` instala, actualiza, recorre y
  desinstala la app en un Windows de verdad: mira que pase.
- Prueba también Firefox y WebKit: la 4.0 encontró ahí fallos que Chromium no enseñaba.
- Web: ejecuta `npm run build:web` y sirve `dist-web/`
  (`python3 -m http.server`). Ábrela con Playwright en escritorio y en
  móvil: sin errores de consola, que exporte el PNG y que no haya scroll
  horizontal.

## Armazón de la interfaz

- **Cuatro espacios** (`src/renderer/workspace.js`): Inicio, Diseñar, Imprimir y
  Grabar. `setWorkspace(id)`, `setTool(id)` y `setSurface(id)`. Cada espacio se
  monta en `spaces/*.js`; el mapa de funciones, en
  `docs/rediseno/auditoria.md`.
- **Partes del disco** (`surfaces.js`): portada, interior, páginas, `cd`, `tray`
  y `spine`. La tira de miniaturas es `strip.js`. El panel (`tools.js`) y las
  propiedades (`inspector.js`) dependen de la herramienta, la parte y lo
  elegido; montan piezas de `panels/*.js`.
- **Estilos**: `styles/tokens.css` (todos los valores; Graphite Studio es
  `:root`), `styles/themes.css` (los otros doce temas), `styles/shell.css`,
  `styles/spaces.css` y `app.css` (componentes). Un componente nuevo sólo usa
  variables. Un tema nuevo: ficha en `THEMES` de `theme.js` y bloque en
  `themes.css`; `test/themes.test.js` comprueba el contraste.
- **Arte externo**: `assets/manifest.js` + `art.js` (`artSlot(use)`). Si un
  recurso no ha llegado se ve un provisional con su identificador. Cada uno
  tiene su encargo en `ART_REQUESTS.md`: actualiza el estado al integrarlo. No
  dibujes con código ilustraciones complejas; pídelas ahí. Las ondas de los temas
  sí son código, por decisión del usuario.
- **Movimiento** (`motion.js`): `frameSequence` pasa los pasos de un gesto (fotos o
  nodos, cada uno con su texto), con pausa, flechas y versión quieta.
- **Ondas de los temas** (`waves.js`): una fórmula por tema en WebGL2 (`WAVES`; las de `LETTERS`, escritas con letras; las de `SCENE`, paisajes de noche: cada celda decide carácter, color y luz), con
  un solo lienzo que `refreshWaves()` lleva a la cabecera de Inicio o, en los demás espacios
  y en el móvil, a la barra de arriba (las escenas tienen una franja propia en el Inicio del móvil). Nunca detrás de un texto ni en el lienzo de diseño. Se
  mueven en toda la app y paran con un diálogo delante, fuera de la vista o con movimiento
  reducido; sin tarjeta gráfica se quedan quietas (en las pruebas pasa siempre).
- **Imprimir**: `src/print/pages.js` monta las páginas en mm y lo usan la vista
  previa (`print-parts.js`) y el PDF (`print.js`), así que son iguales. El
  sangrado del libreto y la contraportada es el propio diseño reflejado (`addBleed`).
  `printing.js` guarda la hoja de pegatinas y los perfiles de impresora
  (`src/shared/printers.js`). Antes de tocar la orientación lee
  `docs/rediseno/orientacion-papel.md`: girar no es voltear.
  El reparto en folios (`layouts()` en `spaces/print.js`, parte `pair` en
  `pages.js`): `pair` (carátula y contraportada en un A4 de pie, lo normal), `fold` o
  `single`.
- **Inspector antes de imprimir**: lo que se deduce de los datos, en
  `src/shared/preflight.js`; lo que hay que medir ya pintado (fotos, letra pequeña), en
  `checksFor` de `print-parts.js`. Sólo el nivel `stop` impide imprimir. La corrección de
  escala (`scaleX/Y` de la impresora) va en `payload.scale`, la aplica `applyScale` de
  `pages.js` y no se enseña en la vista previa. Los formatos de hoja propios están en
  `localStorage` `cdb-sheet-formats`; no tienen código impreso.
- **Preferencias del PDF** (`src/shared/pdf-prefs.js`): todos los PDF piden tamaño real y papel del
  tamaño de la página; sin eso, Acrobat usa el de la impresora (a menudo Carta).
- **Imprimir desde la web**: abre el diálogo de la impresora, sin pasar por un archivo.
  `browserKind` (`src/web/browser.js`) distingue tres casos:
  - `ios` (iPhone y iPad, con cualquier navegador): Safari deja unos 14 mm en blanco por
    lado y 18 abajo, con la dirección de la web, y no se puede evitar: corta las
    pegatinas y las marcas. Por eso el PDF exacto (`pdfBlob`, `image-pdf.js`) va al menú
    del sistema con `navigator.share` (`src/web/share-print.js`), donde se toca
    «Imprimir». El menú sólo se abre con un toque: de ahí el diálogo. Nunca
    `window.print()`.
  - `webkit` (Safari del Mac): `webkitPrint` monta las hojas, como imágenes a 300 ppp, en
    la propia app (`.webkit-print`), con una corrección de escala, porque allí todo sale
    un 6,7 % más grande. El PDF exacto, en un botón aparte (`separatePdf`). Se prueba con
    WebKitGTK, no con Chromium.
  - Los demás imprimen `print.html` desde un marco oculto.
- **El diseño en los dibujos** (`design-pics.js`): `designLayer` pone las pegatinas
  reales sobre la foto, el mapa de la hoja o la animación y
  `pieceThumb`, las carátulas en pequeño. Boca abajo van al trasluz.
- **Asistente de pegatinas** (`spaces/sticker-assistant.js`): modos guiado y libre
  (`stickerMode` en `prefs.js`). `print-trial.js` es la prueba de orientación (modo
  `labels-x`), siempre en esquinas sin CDs; `sheet-code.js`, el código de la hoja;
  `feed-photo.js` pinta las pegatinas sobre las fotos (`feedPicture`, una; `feedGuide`,
  el gesto entero) con las esquinas medidas en `src/shared/feed-scenes.js`. Las hojas
  empezadas están en `localStorage` `cdb-sheets`.
- **Avisos** (`renderWarnings` en `preview.js`): niveles `bad`, `warn` e `info`. En
  el ordenador, lista bajo el lienzo; en el móvil, icono y diálogo (`warnings.js`).
- **Reproductor** (`player.js`): uno para toda la app. La onda sale del audio
  decodificado y los medidores, de `AnalyserNode`; nada se simula.
- **Ayuda, bienvenida y asistente de proyecto**: `help.js` y `wizard.js`.

## Piezas principales

- **Plantillas del libreto**: `src/shared/templates/*.js`, registradas en
  `index.js` y en la lista `ids` de `src/renderer/smoke.js`.
  - Medidas en mm.
  - Títulos con `fitTitle` y listas con `fitList`/`rowSizing`, para el
    ajuste automático.
  - Adornos con `deco()` y declarados en `decorations`.
  - Portada: una plantilla puede tener `renderCover(ctx)` (la usa el modo
    libreto). Las que no la tienen usan `genericCover` de `kit.js`, que
    deduce los colores con `palette()`.
  - Las plantillas de «Carátula + lista» usan las piezas de
    `templates/kit.js`: `trackColumns`, `text`, `grain`, `standardControls`
    y `COMMON_DEFAULTS`. Una plantilla nueva de ese tipo sale corta.
  - Las portadas no usan `fitTitle`/`fitList`: los avisos de «no cabe»
    son sólo para la lista.
- **Plantillas con fábrica**: `templates/factory.js` (`template()`) crea
  defaults, controles, columnas automáticas y estilos a partir de
  `colors`/`fonts`. Las usan `basicas.js`, `foto.js`, `collage.js` (con
  `collageRects()` y las fotos de `state.images.photos`),
  `experimentales.js` (dibujos en SVG en línea; los atributos SVG no
  admiten `var()`) y `generativas.js` (el dibujo sale de una fórmula, con el
  título de semilla). En la prueba automática entran solas (ids `b-`, `f-`,
  `c-`, `x-`, `g-`).
- **Rock transgresivo**: `templates/transgresivo.js` crea las 7 plantillas
  con `make()`. Las escenas (carretera, luna, hongo, naíf, alambrada y
  árbol) están en `templates/transgresivo-kit.js` como SVG. La pegatina las
  reutiliza con el fondo `scene`.
- **Catálogo** (`templates/index.js`): `TEMPLATES` son las que se ofrecen y `ALL_TEMPLATES`, todas.
  `RETIRED` son las purgadas y las antiguas de las rehechas (`REMADE`, id viejo → `<id>-2`):
  `getTemplate` las sigue encontrando para que los proyectos guardados salgan igual. No borres ni
  cambies una retirada. `CATEGORIES` son los seis grupos de la galería; `FEATURED`, las que se enseñan
  primero (la primera es la de un proyecto nuevo; las doce primeras, también Inicio y el asistente).
  `family` junta varias en una tarjeta (`familyOf`, `onePerFamily`).
- **Rehechas** (`revision-foto.js`, `-dibujo.js`, `-objetos.js`, `rehechas-tipo.js`, `-foto.js`, `-lista.js`): cada una trae sus cuatro piezas:
  `render`, `renderCover`, `renderDisc`, `discText` (color del texto curvo y del aro) y `spine` (con `font` si quiere otra letra), más sus
  `textOn`. Una plantilla nueva se hace así. Las fotos en trama y a dos tintas se calculan en un
  `canvas`: para copiar un diseño pintado, `cloneDesign` (`dom.js`), nunca `cloneNode`.
- **Texto del CD a juego**: `auto` en cada texto de la pegatina (`matchingText` en `disc-label.js`). Los
  proyectos de antes no lo llevan y se quedan igual.
- **Editor libre (capas)**: modelo y dibujo en `src/shared/layers.js`
  (`state.layers`; centro x, y en mm respecto a su página `panel`: `list`,
  `cover` o `pN` en el libreto de varias páginas). Herramienta e inspector en
  `src/renderer/panels/layers.js`; arrastres, imanes y teclado en
  `preview.js`. Se pintan en `renderSheet` encima de la plantilla. Las cuentas con
  varias (grupos `l.group`, alinear por piezas, repartir huecos, imanes `snapBox`,
  escalar y girar juntas) están en `src/shared/layer-ops.js`. En el lienzo un clic elige
  el grupo entero y dos, una sola capa.
- **Gráficos generativos** (`src/shared/generators/`): `GENERATORS` por grupos, cada uno con `params` y su
  dibujo en SVG o `canvas`. Son una capa más (`gen`), con semilla fija (`SEED`): el mismo número, el mismo
  dibujo. Un control que en ese caso no hace nada lleva `when`. Los de foto se reparten en `image.js` y
  `photo.js`; los `raster` devuelven píxeles, y el color (uno, foto o paleta) sale siempre de `colours.js`. Los de audio sólo pintan datos analizados
  de verdad (`cleanAudio`); nada se inventa. Las plantillas los usan con `generatorEl`.
- **Formas a medida y marcos** (`src/shared/trace.js`, puro; `src/renderer/shape-tools.js`): unir, importar una
  silueta y usar una forma de marco pasan por lo mismo: se pinta en un lienzo y se sigue el borde. Sale un
  trazado de rectas en 100 × 100 (`shape: 'custom'` con `d`; en fotos y gráficos, `mask`), que siempre pasa
  por `cleanPath`. El recorte es `clip-path: polygon()` (`clipOf`). `l.view` es el encuadre propio de una capa.
- **Biblioteca** (`shapes.js`, `panels/library.js`): formas, iconos, texturas y recursos propios. Los
  colores que llegan a `innerHTML` pasan por `safe()`.
- **Piezas de la plantilla** (`src/renderer/detach.js`): `state.detached[panel]` y capas con `tpl: true`.
  Las capas valen también para `tray` y `cd`.
- **Libreto de varias páginas**: `src/shared/pages.js` (4/8/12/16 páginas,
  `booklet.pages` = 0 es la hoja de siempre). `renderSheet(…, { spread })`
  pinta cualquier pliego; la vista previa elige pliego en `#spread-nav` y
  el PDF lo monta a caballete con `imposition()` (`imposedPages` en
  `print.js`). El ajuste de la lista se mide siempre en su página.
- **Vista 3D**: `src/renderer/preview3d.js` (Three.js en `src/vendor`,
  cargado sólo al abrirla; texturas con html-to-image en `makeTextures`).
  `jewelCase` es la caja (`black` por defecto, `clear` o `slim`; `localStorage`
  `cdb-3d-case`), `discMesh` el disco (la cara de datos lleva su propio
  sombreador) y `leaf`/`bookletOpen`, el libreto.
- **Colecciones** (`src/shared/collection.js`, puro; `src/renderer/collection.js`): cada
  disco es un proyecto aparte, unido por `state.collection` = `{ id, name, discs }`. La
  ficha de la biblioteca lleva `set`, `disc` y `unsaved` (el archivo va por detrás). Los
  demás se cambian con `updateProject`, que guarda versión; antes de abrir otro,
  `flushLibrary`. En la hoja de pegatinas, `payload.others` son los otros discos.
- **Diseños de portada**: `templates/covers.js` (`COVER_DESIGNS`, `BY_TEMPLATE`
  y `drawCover`). `booklet.coverDesign`: '' es el de la plantilla y `legacy`, la
  portada de los proyectos de antes.
- **Ajuste de textos**: `renderFitted` reduce la lista o la agranda (`autoFit`,
  `autoGrow`; `style._baseSize` es el tamaño elegido). Lo que vaya al lado de la
  lista y no sea título tiene que medir en `em`, no en mm fijos. Los títulos largos
  los ajusta `fit-headings.js` (`data-fit="líneas:mm"`, `data-bleed` si se sale
  a propósito).
- **Reglas de maqueta** (`state.layout`, `LAYOUT` en `model.js`): un proyecto guardado sin ese dato se
  queda en la 1 y tiene que salir píxel a píxel como antes; los nuevos, y al cambiar de plantilla
  (siempre con `setTemplate`), van con la 2. Con la 2, `ctx.panel` da la medida real (120 × 120 o
  138 × 118 en la contraportada; en las plantillas, `panelOf(ctx)`: nada de 120 fijo), la letra de la
  contraportada se mide en ella (`fitTray` de `tray.js`) y `wrapTitles` (`fit-headings.js`) pasa a dos
  líneas los títulos que no caben.
- **Textos legibles** (`src/shared/text-on.js`): `TEXT_ON` dice sobre qué color va cada texto cuando no
  se deduce del nombre del control, y `settleText` lo arregla al repartir una paleta (biblioteca y
  *Colores de la portada*). Una plantilla con bandas, escenas o texto sobre foto necesita su línea ahí.
- **Elegir archivos**: siempre con `pickFiles` (`src/shared/pick-files.js`), nunca con un `<input>` suelto: Safari
  lo borra mientras se elige y el archivo no llega. Chromium no lo enseña; se reproduce con WebKitGTK.
- **Guardar en la web**: el archivo abierto (API de archivos) va unido al id del
  proyecto (`projectHandles` en `src/web/api.js`): nunca uno global.
- **Pantalla de inicio y versiones**: `spaces/home.js`, `library.js` e `idb.js`
  (IndexedDB `cdbook`: autosave, projects, cards, versions, designs, fonts).
  `listProjects` da sólo las fichas (`cards`); el contenido, con `getProject`. Se escriben
  siempre juntas (`putProject`). Medidas en `docs/rendimiento.md`: mide antes de optimizar.
- **Tipografías propias**: `src/shared/user-fonts.js` (`state.userFonts`,
  lee la tabla `name` y `OS/2`) y `src/renderer/my-fonts.js` (van en el proyecto y,
  además, en IndexedDB `fonts` para otros proyectos). `font-embed.js` incrusta las fuentes en
  PNG/SVG de la web; `export-svg.js` exporta el SVG.
- **Estilos**: los `presets` de cada plantilla más los de la biblioteca
  (`src/shared/style-library.js`: `PALETTES`, `FONT_PAIRS`; los reparte
  `addLibraryPresets` en `templates/index.js`). Con control de fondo usa
  `styleFromRoles`; sin él, `tonalStyle` (mismo orden de claro a oscuro) y
  la prueba `legible`. `describeStyle` da muestras y etiquetas. El
  explorador es `src/renderer/style-explorer.js` (Ctrl+E, `data-cmd="styles"`): en «Todas», una tarjeta por
  plantilla, nunca una por estilo; en el móvil, `tpl-styles` abre el visor. De los estilos que salen solos
  sólo se ofrecen los de `PICKED` (`style-library.js`);
  las miniaturas, `src/renderer/thumbs.js` (también las usa la galería).
  Favoritos en `localStorage` `cdb-style-favs`. El buscador
  (`searchText`, `searchHit`, `colorNames`) lo comparten galería y explorador. Tests en
  `test/style-library.test.js`.
- **Contraportada de caja estándar**: `src/shared/tray.js` (151 × 118 mm, lomos de
  6,5 mm). Pinta la plantilla a ese tamaño; se exporta con el modo `tray`
  de `src/print/print.js`.
- **Pegatina del CD**:
  - Modelo: `src/shared/label-model.js`.
  - Sin foto de portada, el fondo es `design`: uno redondo a juego con la plantilla
    (`templates/disc-faces.js`). Cada diseño de portada nuevo necesita el suyo en
    `DISC_FACES`. `template` (la hoja de la lista vacía) sólo si se elige.
  - Dibujo y hojas de etiquetas: `src/shared/disc-label.js`.
  - Controles: `src/renderer/panels/label.js` (parte «CD»). La hoja y la
    impresora, en el espacio Imprimir.
  - Marco (`label.frame`): borde macizo desde el filo, línea fina y aro del
    agujero; se pinta en `renderLabel` justo encima del fondo.
  - «Coloca la hoja en esta posición»: `src/renderer/feed-diagram.js` dibuja cómo se
    coloca, según el perfil de la impresora.
- **Listas de Spotify, Deezer, Tidal y YouTube**: `src/shared/playlist.js`
  (enlaces, lectura de cada servicio, lista pegada, parecido y exportar a
  M3U8/CSV/texto; tests en `test/playlist.test.js`). El diálogo es
  `src/renderer/playlist-dialog.js` (lo usan «Canciones» y «Grabar»).
  - Escritorio: `window.api.fetchPlaylist` → `playlist:fetch` en `main.js`
    (sólo pide a los dominios de esos servicios).
  - Web: ningún servicio tiene CORS; sólo Deezer funciona, por JSONP
    (`api.deezer.com` está en `script-src` de la CSP). Los demás piden
    pegar la lista o usar el escritorio.
  - Spotify: página `embed` con `__NEXT_DATA__`. Tidal: `embed.tidal.com`
    (HTML con `<list-item>`). YouTube: `ytInitialData` (las 100 primeras).
    Apple Music no deja (403).
- **MusicBrainz y Cover Art Archive** («Buscar en MusicBrainz» en
  «Canciones»): `src/shared/musicbrainz.js` (puro: URL de búsqueda con
  Lucene escapado y de detalle, conversión de los JSON, portadas
  `front-500`/`-1200` con alternativa del release-group, cola de una
  petición por segundo y reintento si responde 503; tests en
  `test/musicbrainz.test.js` con JSON inventados en `test/fixtures/mb-*.json`).
  El diálogo es `src/renderer/musicbrainz-dialog.js`; aplica en
  `searchMusicBrainz()` de `panels/tracks.js` con un solo `commit` y la
  portada va como asset (data URL).
  - Peticiones: `window.api.mbFetch(url, 'json' | 'dataUrl')`. Escritorio:
    `mb:fetch` en `main.js` con `net.request` y el User-Agent
    `DiscStudio/<versión> ( https://github.com/lucasgomi/cd-booklet-designer )`
    (sin correos ni datos personales); sólo deja `isAllowedMbUrl` (también en
    cada redirección). Web: `fetch` directo (las dos tienen CORS); la CSP
    de `index.html` incluye `musicbrainz.org`, `coverartarchive.org`,
    `archive.org` y `*.archive.org` (las portadas redirigen allí).
  - Sólo se conecta al pulsar «Buscar». Atribución visible en el diálogo.
- **Pictogramas** de instrucciones: `src/renderer/pictograms.js`. Sólo queda el de
  comparar al trasluz, hasta que llegue su foto (PRT-003).
- **Grabar CD** (espacio «Grabar»): `src/renderer/panels/burn.js`.
  - La lista vive sólo en memoria (son archivos del equipo, no del proyecto).
    Va en `#burn-stage`, con el reproductor encima y los datos y el registro al
    lado; en el móvil los datos van con las opciones.
  - Duración por cabeceras en `src/shared/audio-duration.js` y etiquetas en
    `audio-tags.js`. Reparto en CDs, WAV con etiquetas (LIST/INFO e ID3),
    la lista `.m3u8` (UTF-8, la que importa CDBurnerXP), AIFF y limpieza de
    títulos en `audio-cd.js`.
  - **Un solo camino para el audio**: `disc-audio.js` (`decodeSong`, `renderSong`,
    `discTracks`) descodifica, masteriza y une las pistas para escuchar, guardar y
    grabar. No conviertas audio por otro lado. Los cálculos, puros, están en
    `src/shared/audio/` y van en `audio-worker.js`; los sectores, `.cue` y reparto, en
    `src/shared/disc-image.js`. El diálogo es `sound-dialog.js`. Lee `docs/audio.md`.
  - Guarda con `window.api.pickOutputFolder` / `writeOutput` (con
    `append`, por trozos) / `dropOutput` / `finishOutput`. En la web usa la API de carpetas o, si no la hay, un ZIP (`src/shared/zip.js`).
  - Los audios de prueba están en `test/fixtures` (los usan los tests y la
    prueba automática).
  - Grabación directa (sólo Windows): `src/renderer/burn-dialog.js` (diálogo
    «Grabar CD…», un botón por CD; en la web no aparece y fuera de Windows
    sale desactivado). `window.api.burnDrives`/`burnPrepare`/
    `burnWriteTrack`/`burnDisc`/`burnCancel`/`burnDiscard`/`onBurnProgress`
    van a `src/main/burn.js`, que lanza `src/main/burn/imapi-burn.ps1`
    (IMAPI2, `mode` `dao` o `tao`) con `powershell.exe -STA -File`, sin shell. El
    trabajo va en un JSON aparte; el script responde con una línea JSON por
    mensaje. Las pistas son PCM crudo rellenado a 2352 bytes en archivos
    temporales (`src/shared/disc-burn.js`, tests en `test/disc-burn.test.js`).
    El `.ps1` va en UTF-8 **con BOM** (PowerShell 5.1) y fuera del asar
    (`asarUnpack`). Sin CD-Text. `-Action check`
    monta la imagen sin grabadora: lo prueba `windows-check.yml` al subir cambios.
    La velocidad y el tipo de sector se piden después de `PrepareMedia` (antes, Windows da
    0xC0AA0502): `test/fixtures/fake-imapi.ps1`, una IMAPI2 de mentira, exige ese orden.
- **Traducciones**: `src/renderer/i18n.js` (es, en, ca). En JS `t('clave',
  { var })`; en el HTML `data-i18n`, `data-i18n-title`, `data-i18n-aria` y
  `data-i18n-placeholder`. Un texto nuevo de la barra, los menús o los avisos
  generales va con clave en los tres idiomas.
  - **Paneles**: se escriben en español, sin clave. `translate.js` los traduce al
    aparecer, buscando el propio texto en `src/shared/i18n/en.js` y `ca.js` (`{0}`,
    los huecos; `[canción|canciones]`, singular y plural; reglas en `translator.js`).
    Un texto nuevo hay que añadirlo a los dos: `node scripts/ui-texts.js` dice cuáles
    faltan y `npm test` falla si queda alguno. Lo que no se traduce (nombres,
    unidades), en `SAME` de ese guion.
  - Lo que es del usuario (títulos, nombres de archivos…) lleva `data-raw`, o va entre
    «» dentro de la frase. Los diseños no se tocan nunca. Un texto que no pasa por la
    pantalla (SVG a mano, hojas impresas, búsquedas) usa `tr('…')`; el escritorio,
    `say('…')`. Fechas, con `locale()`.
- **Ajustes y preferencias**: `settings.js` (diálogo) y `prefs.js`
  (`localStorage` `cdb-prefs`: `dpi`, `jpgQuality`, `reduceMotion`). Idioma en
  `cdb-lang`.
- **Icono según el tema** (`theme-icons.js`): cambian el favicon y el de la ventana; el del acceso directo
  y el `.exe`, no.
- **Canal de pruebas**: `beta.yml` publica `vX.Y.Z-beta.N` en `/beta/` y como *prerelease*. Nunca sin permiso.
- **Barra de estado** (`statusbar.js`): escucha los eventos `cdb-zoom` y
  `cdb-warnings` que lanza `preview.js`.
- **Colores de la portada**: `src/shared/palette.js` (k-medias, armonías,
  contraste WCAG, `styleFromRoles` reparte una paleta según el nombre de cada
  control de color; tests en `test/palette.test.js`) y
  `src/renderer/panels/identity.js` (sección en *Diseño*).
- **Exportar imagen**: `exportPng` recibe `dpi`, `format` (`png`/`jpg`) y
  `quality`. La resolución va dentro del archivo (pHYs en PNG,
  `src/shared/image-dpi.js` en JPEG). Hoja de calibración: modo
  `calibration` de `src/print/print.js` (`window.api.exportCalibration`).
- **PWA**: `scripts/build-web.js` genera `manifest.webmanifest` y `sw.js` (a
  partir de `src/web/sw.js`, con la versión y la lista de archivos).
  `src/renderer/pwa.js` lo registra sólo en la web. Las tipografías no se
  guardan al instalar (14 MB): se guardan al usarse.
- **Marca**: el símbolo «ds» (`assets/brand/symbol.svg`) y el nombre
  (`wordmark.svg`) son siluetas que `art.js` tiñe con los colores del tema; el
  nombre es igual en todos y se escribe «Disc Studio». El icono es
  `brand/logo.svg` y el favicon, `brand/favicon.svg`; `node scripts/make-icons.js`
  genera `build/icon.png` y los iconos de la PWA.
- **Interfaz**:
  - Iconos SVG en `src/renderer/icons.js` (`icon('nombre')` o
    `<i data-icon="nombre">` en el HTML; en botones, `button(texto, fn,
    { icon: 'nombre' })`). Los iconos nuevos, en SVG, no emojis.
  - Galería: buscador, categorías y favoritas (`localStorage` `cdb-favs`).
  - El lienzo es neutro, con reglas, guías y cuadrícula en mm reales
    (`canvas-tools.js`; `--mm` lo pone `preview.js`).
  - Bocetos de otras direcciones en `docs/bocetos/`.
- **Tipografías**:
  - Las incluidas sin conexión se copian a `src/vendor` con
    `scripts/prepare-vendor.js`, que se ejecuta en `postinstall`.
  - El catálogo (Google Fonts, Fontshare y Fontsource) se regenera con
    `node scripts/build-font-catalog.js`. Cada origen se carga con
    `fetchFontCss` en `src/shared/fonts.js`. Si añades un origen, añade
    también sus dominios a la CSP de `src/renderer/index.html` y de
    `src/print/print.html`.
  - Fuentes de color: Chrome sólo pinta las COLR, no las que traen el
    color en SVG. Algunas de Fontsource vienen así (Nabla, Bungee Spice), y
    esas no se incluyen: se descargan de Google, que las da en COLRv1.
- **Encuadre de las fotos** (`src/shared/photo-view.js`): `state.images.views`
  guarda, por id de asset, qué parte se ve (`x`, `y` en % como `object-position`)
  y el zoom (`z`). `applyPhotoViews` lo aplica a la hoja ya pintada (`<img>` con
  `objectFit: 'cover'` o fondo CSS `cover`), así que una plantilla nueva con foto
  sólo tiene que pintarla de una de esas dos formas y recortar el hueco
  (`overflow: hidden`). El editor es `src/renderer/panels/cropper.js`.
- **Plantillas propias y paquetes** (`src/shared/template-pack.js`, puro;
  `src/renderer/user-templates.js`): un diseño es un proyecto sin canciones ni datos
  (`makeDesign`), y se pone con `applyDesign`. Lo que viene de fuera pasa siempre por
  `readPack`, que usa la limpieza de `readProjectFile`: sólo datos, nunca código.
- **Retoque de fotos**: `src/shared/photo-look.js` (puro: ajustes por id de asset en
  `state.images.looks` y los píxeles, `applyLook`) y `src/renderer/photo-looks.js` (los
  calcula en `look-worker.js` y abre «Retocar»). `store.assets` lleva lo que se ve;
  `store.originals`, la foto de verdad. Para pintar o exportar, `usedAssets`; para guardar,
  **`savedAssets`**. Antes de exportar, `await looksReady()`. Nada de `filter` de CSS: no
  sale igual en el PDF ni en Safari.
- **Seguridad del escritorio**: todas las ventanas van con `sandbox`. La oculta de
  exportación usa su propio puente (`preload-print.cjs`, dos métodos). Los canales se
  registran con `handle()` de `main.js`, que sólo atiende a la página de la app en su
  ventana; nunca `ipcMain.handle` suelto. Lo que llega se comprueba en `guards.js` y las
  rutas, en `files.js` (`createGrants`: sólo las que ha elegido el usuario). Se escribe
  siempre con `writeAtomic`. Las exportaciones pasan por `withRender`, que cierra la
  ventana pase lo que pase. Tests en `test/main-files.test.js`.
- **Abrir proyectos** (`src/shared/project-file.js`): `readProjectFile` limpia lo que
  viene en el archivo, repara el que está cortado y dice qué falta. Nada de
  `JSON.parse` + `normalizeState` a pelo. Si se adapta o repara, el original queda como
  versión (`keepOriginal`). Un campo nuevo del proyecto que sea lista u objeto hay que
  añadirlo a `cleanState`; una imagen nueva, a `assetIds`.
- **Hoja de pegatinas**: la de 3 CD (`a4-3` en `disc-label.js`) está medida
  sobre una hoja real escaneada; `normalizeSheetConfig` corrige la que
  quedó guardada con las medidas antiguas. La configuración (`used`, `rotated`, `marks`…)
  vive en `localStorage` del equipo, no en el proyecto. En `print.js`,
  `toPage()` pasa de coordenadas de la hoja a la página cuando está girada
  180°.
- **Guardado automático**: `src/renderer/autosave.js` guarda en IndexedDB
  cada sesión con cambios (a los 1,5 s sin tocar, o cada 10 s si no se para) y ofrece
  recuperarla al arrancar, salvo que siga abierta en otra pestaña. Está desactivado
  en la prueba automática.
- **Licencias**: el código propio es MIT (`LICENSE`). `prepare-vendor.js` genera
  `THIRD-PARTY-NOTICES.md` (raíz) y `THIRD-PARTY-LICENSES.txt` y la
  lista que muestra el diálogo ⓘ (`src/renderer/about.js`). Si incluyes una
  fuente o una biblioteca nueva dentro de la app, tiene que aparecer ahí
  con su licencia.
  - El selector está en `src/renderer/fontpicker.js`.
