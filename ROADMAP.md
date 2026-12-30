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
`npm run smoke` (recorre la aplicación de escritorio con xvfb, exporta PDF y PNG en
todas las plantillas) y las pruebas de la web con Playwright en escritorio y
en un iPhone emulado (sin errores de consola, sin scroll horizontal).

---

## Desde la 4.0: mantenimiento

El desarrollo principal de Disc Studio ha terminado. Los cambios previstos, sin calendario, son:

- errores corregidos y actualizaciones de seguridad;
- compatibilidad con sistemas, navegadores e impresoras nuevos;
- mejoras pequeñas de uso;
- rendimiento, si las mediciones lo justifican;
- documentación.

La [auditoría de plantillas](TEMPLATE-ART-AUDIT.md) y la revisión definitiva posterior están aplicadas:
quedan 35 plantillas, 22 rehechas y 13 conservadas. Las retiradas siguen en el código para que los proyectos
guardados se vean igual. Con 30 canciones de título muy largo, algunos títulos todavía terminan en «…».

Los elementos ⬜ son ideas sin compromiso. La aplicación es gratuita, local, sin publicidad,
telemetría ni cuentas. Comprobaciones de la 4.0: [AUDIT-4.0.md](AUDIT-4.0.md). Revisión de
textos: [LINGUISTIC-AUDIT.md](LINGUISTIC-AUDIT.md) y [LANGUAGE-GUIDE.md](LANGUAGE-GUIDE.md).

---

## Rediseño integral

Antes y después, y dónde ha ido cada función:
[docs/rediseno/auditoria.md](docs/rediseno/auditoria.md). Arte encargado fuera:
[ART_REQUESTS.md](ART_REQUESTS.md).

| Parte | Estado | Notas |
|---|---|---|
| Sistema de temas (Graphite Studio, Analog, Acid Disc, Titanium, Swiss Edition, Pearl) | ✅ | `styles/tokens.css` y `themes.css`; contraste comprobado en `test/themes.test.js`. Todos menos Graphite llevan ondas animadas (`waves.js`). |
| Cuatro espacios: Inicio, Diseñar, Imprimir y Grabar | ✅ | `workspace.js` y `spaces/`. |
| Inicio y asistente de proyecto | ✅ | `spaces/home.js`, `wizard.js`. |
| Editor: raíl, panel, partes del disco, reglas, guías, propiedades y barra inferior | ✅ | `tools.js`, `inspector.js`, `surfaces.js`, `strip.js`, `canvas-tools.js`. |
| Interfaz del móvil: diseño a pantalla completa, herramientas abajo, hojas, visor de plantillas y estilos con el dedo, acciones de lo elegido y zoom con dos dedos | ✅ | `workspace.js`, `design-viewer.js`, `selection-bar.js`. Probada con Chromium emulando 390 × 664 y 320 × 568; falta en un iPhone real. |
| Espacio Imprimir con vista a escala y comprobaciones | ✅ | `spaces/print.js`; la vista y el PDF salen del mismo código (`src/print/pages.js`). |
| Asistente de pegatinas y perfiles de impresora | ✅ | `spaces/sticker-assistant.js`: modos «Guiado» y «Directo», prueba de orientación (`src/shared/print-trial.js`), código de hoja (`src/shared/sheet-code.js`) y fotos con las pegatinas reales encima (`feed-photo.js`). **Falta probarlo en impresoras reales.** |
| Espacio Grabar: reproductor, onda, medidores y registro | ✅ | `player.js`, `panels/burn.js`. |
| Bienvenida y ayuda por herramienta | ✅ | `help.js`, con enlace al manual. |
| Manuales (uso, imprimir y calibrar, problemas, desarrollo) | ✅ | En `docs/`. Solo en español. |
| Revisión lingüística en los tres idiomas | ✅ | `LANGUAGE-GUIDE.md` (criterios y glosario) y `LINGUISTIC-AUDIT.md`. Falta la revisión de una persona especialista en valenciano y en inglés. |
| Marca | ✅ | Símbolo «ds», nombre, icono y favicon (BRD-001 a BRD-004). |
| Ilustraciones, texturas y fotogramas | 🟡 | Hechas las de la bienvenida, Inicio y Grabar vacíos, las dos fotos de la impresora y las ocho de voltear la hoja y meterla en el cajón. **Falta**: comparar al trasluz (PRT-003) y los gestos de doblar el libreto y montar la caja (ANI-003 y ANI-004), en `ART_REQUESTS.md`. Mientras, provisionales con su identificador. |
| Colecciones de plantillas con arte pintado | ⬜ | Solicitud 6 de `ART_REQUESTS.md`. |
| Sangrado (margen de corte) en libreto y contraportada | ✅ | 3 mm por defecto (0, 2 o 3 en *Imprimir → Papel*): `addBleed()` en `src/print/pages.js` refleja el borde del diseño. Solo con marcas de corte. |
| Textos de los paneles en inglés y valenciano | ✅ | Todos, también las hojas impresas y los menús de escritorio; un test avisa si falta alguno. |

---

## Auditoría inicial (versión 1.17.1)

Qué había antes de empezar Disc Studio:

| Área | Estado | Dónde |
|---|---|---|
| Electron (Windows, NSIS y portable) con actualización automática | ✅ | `src/main`, `build.yml` |
| Versión web en GitHub Pages, carpeta por versión | ✅ | `scripts/build-web.js` |
| Diseño para móvil | ✅ | bloque `@media (max-width: 820px)` de `app.css` |
| 35 plantillas editables (HTML/CSS, medidas en mm) con estilos de un clic | ✅ | `src/shared/templates`. 200 estilos: los hechos a mano y los de la biblioteca que se han elegido uno a uno (`src/shared/style-library.js`: 78 paletas con nombre y 16 parejas de letras, repartidas por plantilla con el contraste comprobado). |
| Galería con buscador, categorías y favoritas | ✅ | `panels/gallery.js` |
| Explorador de estilos | ✅ | `src/renderer/style-explorer.js` (Ctrl+E): una tarjeta por plantilla y sus estilos en las muestras de color, filtros por ambiente y color con recuento, buscador, favoritos, vista previa grande al pasar el ratón, comparar con el actual, aplicar todo / solo colores / solo letras, teclado y versión móvil. |
| Guardar ajustes como plantilla propia (archivo) | ✅ | `panels/design.js` |
| Libreto de 2 caras (portada + lista, 240 × 120 mm) | ✅ | `panels/booklet.js` |
| Contraportada de caja normal con lomos (151 × 118 mm) | ✅ | `src/shared/tray.js` |
| Pegatina del CD, hojas de etiquetas, calibración, hoja de prueba | ✅ | `disc-label.js`, `panels/label.js` |
| Stickers PNG (mover, girar, escalar, sombra, volteo) | ✅ | `preview.js` |
| Textos de la pegatina movibles y en arco | ✅ | `panels/label.js` |
| Código QR y Code 128 reales | ✅ | `src/shared/codes.js` |
| PDF directo en escritorio (`printToPDF`), diálogo de imprimir en web | ✅ | `src/print`, `src/web/print-bridge.js` |
| PNG a 300 ppp con pHYs | ✅ | `src/main/png.js`, `src/web/api.js` |
| Deshacer/rehacer | ✅ | `store.js` |
| Autoguardado y recuperación (IndexedDB) | ✅ | `autosave.js` |
| Tema claro/oscuro/automático | ✅ | `theme.js` (ahora, trece temas) |
| Tipografías: incluidas sin conexión + catálogo de Google, Fontshare y Fontsource | ✅ | `fonts.js`, `fontpicker.js` |
| Canciones: pegar lista, `.cue`, audios con etiquetas, herramientas | ✅ | `panels/tracks.js` |
| Listas de Spotify, Deezer, Tidal y YouTube; exportar M3U8/CSV/TXT | ✅ | `src/shared/playlist.js` |
| Grabar: WAV de CD 44,1 kHz/16 bits con etiquetas, reparto en CD 74/80 min, `.m3u8`, ZIP | ✅ | `panels/burn.js`, `audio-cd.js` |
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
| Editor libre con capas (texto, formas, imágenes, QR…) | ✅ | `src/shared/layers.js` (modelo y dibujo, tests en `test/layers.test.js`) y `panels/layers.js`: texto con campos (`{artista}`…), rectángulo, círculo, línea, imagen y QR; mover, escalar, cambiar ancho y alto y girar con ratón o dedo; ocultar, bloquear, duplicar, ordenar y atajos de teclado. Van en cualquier página del libreto y salen en PDF, PNG y SVG. |
| Inspector contextual | ✅ | El de la capa elegida (o de varias). |
| Alineación, distribución, guías magnéticas | ✅ | Imanes con el centro, los bordes, el margen de seguridad y las demás capas (Alt los quita); giro a 90° (Mayús, 15°). |
| Convertir una plantilla en objetos editables | ✅ | «Piezas de la plantilla» (`src/renderer/detach.js`), página a página y con vuelta atrás. |
| Gráficos generativos | ✅ | 43 generadores (`src/shared/generators`), como capa editable, con número de semilla. |
| Importar fuentes TTF/OTF/WOFF/WOFF2 | ✅ | «Tus tipografías» en el selector (`src/shared/user-fonts.js`): lee el nombre, el grosor y la licencia (avisa si no deja incrustarla) y la guarda en el proyecto. |
| Unir formas, marcos de foto a medida e importar siluetas (PNG, SVG) | ✅ | `src/shared/trace.js` (tests en `test/trace.test.js`) y `src/renderer/shape-tools.js`. |
| Biblioteca de recursos (formas, iconos, texturas) | ✅ | `src/shared/shapes.js` y `src/renderer/panels/library.js`; los recursos propios se guardan en el equipo. |
| Identidad visual automática: colores de la portada | ✅ | `src/shared/palette.js` (k-medias local, sin servicios externos) y sección «Colores de la portada» en *Diseño*. |
| Paletas complementaria, análoga y monocroma | ✅ | |
| Detección de contraste insuficiente (WCAG) | ✅ | |
| Aplicar la paleta al libreto y a la pegatina a la vez | ✅ | Asigna fondo, texto y acentos según los controles de color de cada plantilla. |
| Bloquear elementos frente a cambios globales | ⬜ | Necesita el editor libre. |

## Fase 3: diseño físico

| Tarea | Estado | Notas |
|---|---|---|
| Retoque de fotos sin tocar la original | ✅ | `src/shared/photo-look.js`, `test/photo-look.test.js`: exposición, brillo, contraste, saturación, temperatura, desenfoque, opacidad y filtros. |
| Tipografías propias guardadas en el equipo | ✅ | Se suben una vez y sirven en todos los proyectos, con sus grosores y si están en uso (`src/renderer/my-fonts.js`). |
| Plantillas propias y paquetes | ✅ | `.cdtemplate` con varios diseños, imágenes, tipografías, miniatura, autor y licencia (`src/shared/template-pack.js`, `test/template-pack.test.js`). |
| Vista previa 3D | ✅ | «Ver en 3D» (`src/renderer/preview3d.js`): caja negra con la lista por dentro, transparente con su contraportada, o fina; cerrada, abierta, disco, libreto y todo junto. Imagen de 3000 px con fondo transparente, blanco u oscuro. Three.js se carga solo al abrirla. |
| Libretos de varias páginas con imposición | ✅ | 4, 8, 12 o 16 páginas (`src/shared/pages.js`, tests en `test/pages.test.js`): la lista en la página que se elija, páginas libres con capas y PDF ya montado a caballete para imprimir a doble cara. |
| Formatos: jewel, slim, digipak, OBI, DVD… | 🟡 | Hay libreto slim/jewel (120 × 120) y contraportada de jewel. |
| Plantillas nuevas | ✅ | 35 plantillas y 200 estilos, tras retirar las que no daban el nivel. |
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
| Inspector de calidad | ✅ | Títulos o lista que no caben, más de 80 min, fotos con poca resolución, letra pequeña, contraste, textos junto al corte y hojas imposibles (`preflight.js`, `print-parts.js`). |
| PDF/X, CMYK, perfiles ICC | 🚫 | Ni Chromium ni el navegador generan PDF/X ni CMYK. No se simula. |

## Fase 5: música

| Tarea | Estado | Notas |
|---|---|---|
| Metadatos básicos (título, artista, álbum, año, género, pista, carátula) | ✅ | |
| Metadatos avanzados (compositor, ISRC, sello…) | ⬜ | |
| MusicBrainz / Cover Art Archive / Discogs | 🟡 | MusicBrainz y Cover Art Archive hechos («Buscar en MusicBrainz» en *Canciones*, `src/shared/musicbrainz.js` y `src/renderer/musicbrainz-dialog.js`): busca ediciones, trae pistas con duración (elige disco si hay varios), artista, título, año y portada; escritorio y web (CORS), una petición por segundo y User-Agent propio en escritorio. Falta Discogs: pide un token del usuario. |
| Reproductor | ✅ | Forma de onda real, medidores de nivel por canal, anterior y siguiente. Sigue sonando al cambiar de espacio. |
| Medir: LUFS, pico real, rango de sonoridad, clipping y silencios | ✅ | `src/shared/audio/measure.js`; comparado con ffmpeg (`scripts/check-audio.mjs`). |
| Procesar: normalización por canción o álbum, ecualizador, compresor, limitador, fundidos y recorte | ✅ | «Sonido» (`sound-dialog.js`), con comparación al mismo volumen. Ver `docs/audio.md`. |
| Pausas y mezclas entre canciones | ✅ | `discTracks` en `disc-audio.js`. |
| WAV de CD 44,1 kHz/16 bits | ✅ | Exacto si el archivo ya es de CD. |
| BIN/CUE y WAV/CUE | ✅ | `src/shared/disc-image.js`. El `.cue` lleva los títulos (CD-Text). |

## Fase 6: distribución

| Tarea | Estado | Notas |
|---|---|---|
| PWA (manifest, instalación) | ✅ | `manifest.webmanifest` generado por `build-web.js`. |
| Funcionamiento sin conexión (Service Worker) | ✅ | `sw.js`: guarda la aplicación de la versión actual al instalarse; las tipografías se guardan al usarse. Las listas de música y las fuentes del catálogo en línea necesitan conexión. |
| Canal de pruebas (beta) | 🟡 | `beta.yml` y la opción de *Ajustes*. Hecho, pero todavía no se ha publicado ninguna versión de prueba. |
| Escritorio en Linux y macOS | ⬜ | Electron ya lo permite; falta configurarlo en `build.yml` y probarlo. |
| Grabación nativa en escritorio | 🟡 | App de Windows, con IMAPI2 (`src/main/burn.js`, `burn/imapi-burn.ps1`, `burn-dialog.js`): Disc-At-Once sin pausas o Track-At-Once, y verificación del índice. El montaje de la imagen se prueba en Windows sin grabadora (`windows-check.yml`) y el diálogo, con una simulada; el orden de las llamadas, con una IMAPI2 de mentira (`test/fixtures/fake-imapi.ps1`). En la 4.2.0 falló con una grabadora real (0xC0AA0502, corregido); **falta confirmar una grabación completa**. Pendiente: borrar CD-RW; Linux/macOS. |
| Grabación en la web | 🚫 | El navegador no tiene acceso a la grabadora: la web guarda los WAV y la lista (carpeta o ZIP). |
| Intercambio de plantillas | ✅ | Paquetes `.cdtemplate` con autor, licencia y miniatura. |

---

## Limitaciones técnicas conocidas

- **La web no puede grabar discos** ni leer la grabadora. Exporta los WAV y
  la lista para un programa de grabación.
- **Grabación directa (Windows)**: en Track-At-Once, IMAPI2 añade siempre 2 s
  entre pistas; sin pausas se necesita una grabadora compatible con
  Disc-At-Once. IMAPI2 no escribe CD-Text: para eso está la imagen BIN + CUE.
- **Listas de música en la web**: solo Deezer (JSONP). Spotify, Tidal y
  YouTube no envían cabeceras CORS: hay que usar el escritorio o pegar la
  lista.
- **PDF/X y CMYK**: Chromium solo genera PDF en RGB. No se ofrece la opción
  hasta tener un motor que lo haga de verdad.

---

## Otras áreas del encargo

| Área | Estado | Notas |
|---|---|---|
| Pantalla de inicio con proyectos recientes y miniaturas | ✅ | `spaces/home.js` y `library.js` (IndexedDB, `idb.js`): nuevo, abrir, ejemplo; recientes con miniatura, buscar, renombrar, duplicar y borrar. |
| Recuperación tras cierres inesperados | ✅ | `autosave.js`. |
| Historial de versiones y copias de seguridad | ✅ | Una versión cada 10 minutos de trabajo y otra al guardar (hasta 15 por proyecto), y se restaura desde la pantalla de inicio. Se quedan en el navegador o en el equipo, nunca se suben. |
| Importar fuentes TTF/OTF/WOFF/WOFF2 propias | ✅ | `src/shared/user-fonts.js`. |
| Ajustes de imagen no destructivos (brillo, contraste…) | ✅ | «Retocar», en cualquier foto. |
| Accesibilidad: foco visible, etiquetas, teclado | ✅ | Recorrido con el tabulador y comprobación automática de nombres, foco y botones anidados en todos los espacios y diálogos; contraste alto de Windows; móvil tumbado. Falta oírla con un lector de pantalla real (NVDA, VoiceOver). |
| Reducir animaciones | ✅ | Sigue al sistema y se puede forzar en Ajustes. |
| Privacidad: sin cuentas, sin telemetría, todo local | ✅ | Explicado en Ajustes y en el README. Conexiones externas: tipografías del catálogo, listas de música y MusicBrainz / Cover Art Archive, solo cuando se piden. |
| Formatos de proyecto portables | ✅ | `.cdbook` es JSON con las imágenes dentro. |

El historial de versiones está en [CHANGELOG.md](CHANGELOG.md).
