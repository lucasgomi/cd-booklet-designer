# Manual

Uso de cada parte de Disc Studio. Para empezar, consulta el [README](../README.md). Otras guías:
[imprimir y calibrar](imprimir.md), [plantillas y estilos](plantillas.md),
[procesamiento del audio](audio.md) y [problemas frecuentes](problemas.md).

## Conceptos básicos

### Interfaz

- **Idiomas**: castellano, inglés y valenciano (en *Ajustes*). Los títulos y los diseños del
  usuario no se traducen.
- **Ajustes**: idioma, tema (nueve, o automático según el sistema), resolución de exportación
  (150, 300 o 600 ppp), calidad del JPEG y reducción de animaciones. En Windows, también se buscan
  actualizaciones.
- **Barra de menús** (Windows): está oculta. Se muestra al pulsar Alt.
- **Lienzo** (ordenador): reglas y guías en milímetros, cuadrícula, desplazamiento y zoom.
  Debajo se muestran las medidas, la resolución y los avisos.
- **Partes del disco**: portada, interior, páginas, CD, contraportada y lomos, con su miniatura.
  Las herramientas actúan sobre la parte visible.
- **Asistente de proyecto**: tipo de disco, formato, número de discos, plantilla y canciones. Se
  puede terminar en cualquier paso.
- **Avisos**: títulos o listas que no caben, duración superior a 80 minutos e imágenes con poca
  resolución para el tamaño de impresión.

### Guardar

- Los archivos `.cdbook` contienen los datos, los ajustes y las imágenes del proyecto.
- **Guardado automático**: la aplicación guarda una copia en el equipo o el navegador mientras
  trabajas. Si se cierra sin guardar, ofrece recuperarla al abrirla de nuevo.

### Arrastrar y soltar

| Archivo | Resultado |
|---|---|
| Audio | Se añade como canción, con su duración |
| Imagen | Se añade como sticker |
| `.cue` | Se importan sus canciones |
| `.cdbook` | Se abre el proyecto |

### Atajos

| Teclas | Acción |
|---|---|
| Ctrl+Z / Ctrl+Y | Deshacer y rehacer |
| Ctrl+S | Guardar |
| Ctrl+E | Explorar estilos |
| Flechas (con Mayús, más distancia) | Mover la selección |
| Supr | Borrar la selección |

La ayuda (?) de cada herramienta incluye los demás.

## Diseñar

### Datos del disco

*Diseñar → Proyecto*.

- Artista, título, número de disco y fecha. Cada dato se puede mostrar u ocultar.
- La duración total se calcula a partir de las canciones. Su formato se elige en la lista:
  `1 H 16 MIN`, `76 MIN`, `76:06`, `1:16:06`…

### Canciones

Cada canción tiene número, título, versión abreviada opcional, duración (m:ss) y grupo. Para
cambiar el orden, arrastra las filas por el control `⋮⋮`.

- *Pegar lista…*: una canción por línea. Admite `Título – 3:04`, `1. Título 3:04` y
  `Título (3:04)`, entre otros formatos.
- *Una hoja .cue*: importa títulos, intérpretes, fecha y duraciones. La duración de la última
  pista se calcula con el `.flac` o el `.wav` que acompaña al `.cue`.
- *Archivos de audio* (o arrastrarlos a la ventana): crea la lista con la duración de cada
  archivo.
  - Las etiquetas (MP3, FLAC y WAV) completan los datos vacíos del disco. La carátula se usa como
    portada si no hay otra.
  - Si no hay etiquetas, el título se obtiene del nombre del archivo.
- *Herramientas…*: cambiar mayúsculas y minúsculas; quitar «feat.», paréntesis o números
  iniciales; ordenar, invertir, mezclar o quitar canciones repetidas.
- *Spotify, Tidal, Deezer o YouTube*: pega el enlace de una lista o un álbum público para:
  - **ordenar tus canciones** según la lista. Las que no se encuentran quedan al final; o
  - **importar la lista**, con títulos, duraciones y, de forma opcional, el nombre como título.
  - En la web solo se pueden leer los enlaces de Deezer. Para los demás servicios, usa la
    aplicación de Windows o pega la lista como texto («Artista - Canción 3:45», CSV o `.m3u8`).
- *MusicBrainz*: busca el disco en [MusicBrainz](https://musicbrainz.org/), una base de datos
  musical libre. Muestra las ediciones con su año, país, formato y número de pistas. Puedes
  sustituir las canciones o añadirlas al final, e importar el artista, el título, el año y la
  portada de [Cover Art Archive](https://coverartarchive.org/). La conexión se realiza solo al
  pulsar *Buscar*.
- *Guardar la lista*: copiarla o guardarla en `.m3u8`, `.csv` o `.txt`.
- **Grupos**: activa *Colorear los números según el grupo* y asigna un color a cada uno, por
  ejemplo, según el álbum de origen.

### Portada

- El contenido puede ser *Automático* (tu imagen o, si no hay, el diseño), el diseño de la
  plantilla o tu imagen.
- Cada plantilla incluye una portada a juego. También se puede elegir uno de los 15 diseños de
  portada, con los mismos colores y tipografías.

### Contraportada

- Para cajas estándar (no slim): 151 × 118 mm, con dos lomos.
- Usa la plantilla y la lista del libreto. Los lomos muestran el artista y el título, o los
  textos y colores que elijas.

### Imágenes

- Imagen de fondo para las plantillas con foto e imagen de portada.
- **Encuadre**: se muestra la foto completa, atenuada fuera de la zona visible. Se mueve y se
  amplía con el ratón, el dedo, la rueda o el teclado.
- **Retocar**: exposición, contraste, color, desenfoque y filtros. La foto original no se
  modifica.
- *Fotos para collages*: añade varias y arrástralas para ordenarlas.
- **Stickers** (PNG con transparencia): arrástralos para moverlos, usa la esquina para cambiar el
  tamaño y el control circular para girarlos (con Mayús, cada 15°). Admiten sombra, opacidad y
  volteo.

### Biblioteca, gráficos y capas

En *Elementos* y *Capas*, para el libreto, la contraportada y el CD.

- **Biblioteca**: formas, iconos, texturas y gráficos. *Guardar en la biblioteca* añade los tuyos,
  que se quedan en el equipo.
- **Seleccionar varios objetos**: con Mayús o arrastrando un recuadro. En el móvil, mantén el dedo sobre uno
  y toca los demás; *Listo* termina. También en *Capas → Seleccionar varias*.
- **Agrupar**: los objetos seleccionados se mueven, giran y escalan juntos.
- **Unir formas**: convierte las formas seleccionadas en una sola.
- **Marco de foto**: *Poner una foto dentro…* convierte cualquier forma en el marco de una foto. En una
  imagen, *Forma del marco* lo cambia. El tamaño es libre y la foto se encuadra en las propiedades o con
  doble clic en el lienzo.
- **Importar una forma…**: toma la silueta de un PNG con fondo transparente o de un SVG. También sirve un
  dibujo de un solo color sobre fondo liso.
- **Gráfico generativo**: un dibujo que se ajusta en las propiedades. Algunos parten de una foto, otros
  de la duración de las canciones. *Dibujo* cambia la variante: el mismo número da siempre el mismo resultado.
- **Gráficos con foto**: tramados de píxel, puntos, líneas, letras o señal de vídeo. *Color* elige entre un
  color, los de la foto o una paleta; con *Colores propios* se definen los cinco. En fondos oscuros, activa
  *Letras en las luces* o *Puntos en las luces*. *Tono* ajusta el contraste y el brillo.
- *Forma de onda* y *Espectro* necesitan un archivo de audio: se analiza en el equipo y solo se guarda
  el dibujo.
- **Piezas de la plantilla**: convierte la página en textos, fotos y dibujos sueltos. *Volver a la
  plantilla* recupera el original.

### Colores de la portada

En *Colores*.

- Obtiene los colores dominantes de la portada, la imagen de fondo o una foto. El cálculo se
  realiza en el equipo.
- Propone paletas (de la imagen, complementaria, análoga, monocroma, tríada y oscura) e indica el
  contraste del texto sobre el fondo (WCAG).
- *Aplicar estos colores* los reparte entre el fondo, el texto y los acentos de la plantilla y,
  de forma opcional, de la pegatina.
- *Contraste del diseño actual* identifica los textos con contraste insuficiente.

### Tipografías

- El explorador incluye más de 1.750 familias libres de Google Fonts, Fontshare y Fontsource,
  con vista previa de tu texto. Se abre al hacer clic en el nombre de una tipografía.
- Se filtran por tipo, estilo y origen, y se ordenan por popularidad, nombre o novedad.
- 122 familias están incluidas y funcionan sin conexión. Las demás se descargan al elegirlas.
- También puedes añadir tus propios archivos TTF, OTF, WOFF o WOFF2.

### Ajuste del texto

- El margen de seguridad de 5 mm se muestra en el editor y no se imprime.
- Si un título no cabe, la aplicación avisa y propone una versión abreviada. El tamaño de letra
  no cambia solo en esa fila.
- Si la lista no cabe, la letra de **toda** la lista se reduce por igual, hasta el 55 %. Si sobra
  espacio, aumenta hasta el 165 %. Ambos ajustes se desactivan en *Propiedades → Avanzado*.
- Las plantillas de una columna con *Columnas: automático* pasan a dos cuando la letra tendría
  que reducirse por debajo del 70 %.
- A partir de 60 canciones, las plantillas con un dibujo grande no tienen espacio suficiente: la
  aplicación avisa y propone otras.
- El PDF y el PNG usan el mismo ajuste que la vista previa.

### Pegatina del CD

Se diseña en *Diseñar → CD* y se imprime desde *Imprimir*.

- **Estilos rápidos**: 26 diseños de partida, como Portada, Vinilo, Neón, Holográfico o CD-R a
  rotulador.
- **Fondo**: el diseño a juego con la plantilla, la portada, otra imagen, un color, un degradado,
  un acabado (plateado, vinilo, arcoíris…) o una escena. Se puede oscurecer para mejorar la
  lectura del texto.
- **Textos**: rectos o curvos, con tipografía, tamaño, color, contorno, efectos y giro propios.
  Se arrastran en la vista previa. Admiten campos como `{titulo}` y `{artista}`.
- **Lista de canciones**: en anillos, a los lados o debajo, con o sin duraciones.
- **Centro, borde y marco**: círculo central, aro decorativo y marco con línea fina opcional.

## Imprimir

Instrucciones y calibración: [imprimir.md](imprimir.md).

- Selecciona qué quieres imprimir: carátulas, contraportada, pegatina u hoja de calibración. La
  vista previa muestra la hoja a escala.
- La portada y la contraportada se imprimen **juntas en una hoja**. También puedes imprimir la
  portada y el interior en una hoja que se dobla por la mitad.
- Papel A4 o Carta, marcas de corte y **sangrado** de 3 mm.
- *Antes de imprimir* indica los problemas detectados: títulos cortados, fotos con poca
  resolución o impresora sin calibrar, entre otros.
- **PNG o JPEG** a 150, 300 o 600 ppp (en *Ajustes*). La resolución se guarda en el archivo.

### Hojas adhesivas

- **Formatos**: A4 con 1, 2 o 3 pegatinas, y Carta con 2. También se pueden crear formatos con
  otras medidas. El de 3 pegatinas procede de las medidas de una hoja real.
- **Asistente**: el modo *Guiado* incluye instrucciones para colocar la hoja; el modo *Directo*
  pasa de la selección a la impresión. La **prueba de orientación** determina cómo se coloca la
  hoja en cada impresora sin gastar pegatinas.
- **Hojas empezadas**: selecciona solo las pegatinas libres. El **código de la hoja** (por
  ejemplo, K7-M3) permite recuperar cuáles quedan, también en otro equipo.
- Todos los casos de orientación: [orientacion-papel.md](rediseno/orientacion-papel.md).

## Grabar

### Canciones

- *Carpeta…* o *Archivos…*: MP3, M4A, FLAC, OGG, Opus, WebM, WAV y AIFF, incluidas las
  subcarpetas. También se pueden arrastrar.
- Se leen el título, el artista, el álbum, el año, el género y la carátula. Si el archivo no los
  contiene, se obtienen de su nombre.
- El **reproductor** muestra la forma de onda y el nivel de cada canal. Sigue activo al cambiar
  de espacio.
- Selecciona varias canciones con Ctrl + clic, Mayús + clic o las casillas para modificar sus
  datos a la vez.
- Las canciones se ordenan arrastrándolas, con *Ordenar…* o según una lista de Spotify, Deezer,
  Tidal o YouTube.
- El **registro** indica lo leído, convertido y grabado, y los errores.

### Reparto en discos

- CD de 74 u 80 minutos, con el tiempo de las pausas incluido.
- Reparto automático (completa cada CD), equilibrado (duración similar) o manual. *Para usar
  menos CD* busca el orden que necesita menos discos.
- Pausas de 0 a 5 segundos, o fundido entre canciones.

### Sonido

Opcional. Los archivos originales no se modifican. Detalles técnicos en [audio.md](audio.md).

- Mide la sonoridad (LUFS), el pico real (dBTP), el rango de sonoridad, el clipping y los
  silencios.
- **Ajustes predefinidos**:

| Ajuste | Resultado |
|---|---|
| Sin procesar | Solo conversión a CD-Audio |
| Álbum | Misma ganancia para todas: conserva las diferencias entre canciones |
| Recopilatorio | Todas las canciones con la misma sonoridad |
| Automóvil | Mayor sonoridad y menor rango dinámico |
| Voz | Ecualización y nivel uniforme para la voz |

- Los ajustes se pueden modificar (normalización, ecualizador, compresor, limitador, silencios y
  fundidos) para todas las canciones o solo para una.
- La comparación con el original se realiza con la misma sonoridad.

### Convertir y guardar

- **WAV de CD** (44,1 kHz, 16 bits, estéreo) con etiquetas: una carpeta por CD, con
  `Lista en orden.m3u8` y un `.cue`. En CDBurnerXP, crea un disco de audio y arrastra la lista a
  las pistas.
- **Imagen de disco** (BIN + CUE), para ImgBurn y otros programas compatibles.
- En la web, Chrome y Edge para ordenador guardan en una carpeta; los demás navegadores
  descargan un ZIP.

### Grabar el CD (solo Windows)

- *Grabar CD…* usa el sistema de grabación de Windows (IMAPI2), sin programas adicionales.
- Selecciona la grabadora y la velocidad. La aplicación comprueba si el CD está vacío y si las
  canciones caben.
- **Sin interrupciones (Disc-At-Once)**: permite grabar sin pausas, si la grabadora y el disco lo
  admiten. **Pista a pista (Track-At-Once)**: añade al menos 2 segundos entre canciones.
- Si cancelas entre dos canciones, el CD se finaliza con las ya grabadas. Si cancelas durante
  una, el CD-R queda inutilizable.
- La verificación comprueba en el índice del CD el número y la duración de las pistas.
- No escribe CD-Text: para incluir los títulos, usa la imagen BIN + CUE.
- **No se ha verificado con una grabadora real.** Haz la primera prueba con un CD-R de prueba.
