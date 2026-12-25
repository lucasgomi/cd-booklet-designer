# Manual

Cómo se usa cada parte de Disc Studio. Para empezar basta con el [README](../README.md);
aquí está el detalle. Otras guías: [imprimir y calibrar](imprimir.md),
[plantillas y estilos](plantillas.md), [cómo se trata el audio](audio.md) y
[problemas frecuentes](problemas.md).

## Lo básico

### General

- **Idiomas**: español, inglés y valenciano (en *Ajustes*). Se traduce toda la
  aplicación; tus títulos y tus diseños no se tocan.
- **Ajustes**: idioma, tema (seis, o automático según el sistema), resolución de
  exportación (150, 300 o 600 ppp), calidad del JPEG y reducir animaciones.
- **Lienzo** (ordenador): reglas y guías en milímetros, cuadrícula, mano para
  mover la vista y zoom. Debajo, las medidas, la resolución y los avisos.
- **Partes del disco**: portada, interior, páginas, CD, trasera y lomos, con su
  miniatura en vivo. Las herramientas trabajan sobre la parte que ves.
- **Asistente de proyecto**: tipo de disco, formato, número de discos,
  plantilla y canciones. Se puede terminar en cualquier paso.
- **Hoja de calibración** (*Imprimir*): reglas de 150 y
  200 mm, el cuadrado de 120 mm del librito y el círculo de 117 mm de la
  pegatina, para comprobar que la impresora no escala.
- **Avisos de calidad**: títulos que no caben, lista que no cabe, más de 80
  minutos e imágenes con poca resolución para el tamaño al que se imprimen.

### Guardar

- Los proyectos `.cdbook` guardan los datos, los ajustes y las imágenes en
  un solo archivo.
- Deshacer y rehacer con Ctrl+Z y Ctrl+Y.
- **Guardado automático**: mientras trabajas se guarda una copia en el
  equipo o en el navegador. Si cierras sin guardar, o se recarga la página
  en el móvil, al volver a abrir la app te ofrece recuperarla.

### Arrastrar y soltar

- Archivos de audio: se añaden como canciones con su duración.
- Imágenes sobre la ventana: se añaden como stickers.
- Un `.cue`: importa las canciones.
- Un `.cdbook`: abre el proyecto.

### Atajos

| Teclas | Qué hacen |
|---|---|
| Ctrl+Z / Ctrl+Y | Deshacer y rehacer |
| Ctrl+S | Guardar |
| Ctrl+E | Explorar estilos |
| Flechas (Mayús, más) | Mover lo elegido |
| Supr | Borrar lo elegido |

Los demás salen en la ayuda (?) de cada herramienta.

## Diseñar

### Datos del disco

*Diseñar → Proyecto*.

- Artista, título del recopilatorio, número de disco y fecha. Cada uno tiene
  un interruptor para mostrarlo u ocultarlo.
- Cuenta las pistas y calcula la duración total. El formato del total se
  elige en la lista: `1 H 16 MIN`, `1H 16MIN`, `76 MIN`, `76:06`,
  `1:16:06`…
- Avisa si el total supera los 80 minutos de un CD.

### Canciones

- Cada canción tiene número, título, versión abreviada opcional, duración
  (m:ss) y grupo.
- *Pegar lista…*: una canción por línea. Acepta `Título – 3:04`,
  `1. Título 3:04`, `Título (3:04)`, etc.
- *Importar .cue…*: lee títulos, intérpretes, fecha y duraciones. La
  duración de la última pista se calcula leyendo el `.flac` o el `.wav`
  que acompaña al `.cue`.
- *Añadir audios…* (o arrastrar los archivos a la ventana): con tus `.wav`,
  `.mp3`, `.flac`, `.m4a`, `.ogg`… crea la lista con la duración exacta de
  cada uno.
  - Lee sus etiquetas (MP3, FLAC y WAV): título, número de pista, artista,
    álbum y año. Con ellas rellena los datos del disco que estén vacíos, y
    la carátula pasa a ser la portada si no había.
  - Si no tienen etiquetas, el título sale del nombre del archivo: quita el
    número de pista, la extensión y el «Artista - » si todos lo llevan.
- *Herramientas…*: poner los títulos en «Tipo Título», en mayúsculas o en
  minúsculas; quitar los «feat.», lo que va entre paréntesis o los números
  del principio; ordenar de la A a la Z, invertir o mezclar; quitar
  repetidas; y copiar la lista como texto.
- *Desde Spotify, Tidal…*: pega el enlace de una lista o un álbum público
  de **Spotify, Deezer, Tidal o YouTube** y:
  - **ordena tus canciones como en la lista**: busca cada una por parecido
    del nombre (sin tildes, sin «(Remastered)», «feat.» ni «Official
    Video»), y las que no aparecen se quedan al final; o
  - **usa la lista tal cual**: títulos, duraciones y, si quieres, el nombre
    de la lista como título del disco.
  - En la versión web sólo Deezer se lee directamente (los demás servicios
    no dejan que una página los consulte); para los otros, la app de
    escritorio, o pegar la lista como texto (sirven «Artista - Canción
    3:45», un CSV exportado o un `.m3u8`).
- *Buscar en MusicBrainz*: escribe el artista y el título (salen los del
  disco) y busca en [MusicBrainz](https://musicbrainz.org/), la base de datos
  libre de música. Enseña las ediciones que hay (año, país, formato, número
  de pistas y sello, con la miniatura de la portada si la tiene); al elegir
  una ves sus canciones con la duración y, si tiene varios discos, eliges
  cuál (o todos, cada uno en su grupo). Puedes **reemplazar las canciones**
  o **añadirlas al final**, y usar también el artista, el título y el año, y
  la portada de [Cover Art Archive](https://coverartarchive.org/) para el
  librito. Se deshace con Ctrl+Z. Funciona igual en el escritorio y en la
  web, y sólo se conecta cuando pulsas *Buscar* (los datos de MusicBrainz
  son CC0).
- *Guardar la lista*: copiarla, o guardarla en `.m3u8`, `.csv` (se abre en
  Excel) o `.txt`.
- Para reordenar, arrastra las filas por el asa `⋮⋮`.
- Grupos: activa *Colorear los números según el grupo* y elige un color
  para cada grupo (por ejemplo, el álbum de origen).

### Portada

- En *Proyecto* se elige la portada: *Automática* (tu imagen si la subes; si
  no, la del diseño), *La que diseña la plantilla* o *Tu imagen*.
- Las plantillas de «Carátula + lista» traen su portada diseñada a juego.
  Las demás usan uno de los **15 diseños de portada** (foto entera, etiqueta,
  mosaico, arcos, formas…) con sus colores y su letra, y puedes elegir otro.

### Trasera de la caja

- Para las cajas de CD normales (no slim): la trasera de la bandeja, de
  151 × 118 mm con los dos lomos.
- Usa la plantilla y la lista del librito; los lomos llevan el artista y
  el título con sus colores, o los textos y colores que tú pongas.
- Se exporta en PDF A4 a tamaño real, con marcas de corte y de pliegue de
  los lomos.

### Imágenes

- Imagen de fondo para las plantillas con foto, y la de la portada.
- Encuadre como en un editor: se ve la foto entera, apagada donde queda fuera
  del hueco de la plantilla, y se mueve y amplía con el ratón, el dedo, la rueda
  o el teclado. También para cada foto de un collage, y en grande.
- *Fotos para collages*: sube varias de una vez (sirven las del móvil) y
  ordénalas arrastrando. Las usan las plantillas de «Collage».
- Stickers PNG con transparencia. Se colocan con el ratón: arrastra para
  moverlos, usa la esquina para escalarlos y el círculo superior para
  rotarlos (con Mayús, en saltos de 15°). Cada uno puede llevar sombra,
  opacidad y volteo. Las flechas los mueven y Supr los borra.

### Colores de la portada

En *Colores*.

- Saca los colores dominantes de la portada, la imagen de fondo o una foto,
  en tu equipo y sin servicios externos.
- Propone paletas: la de la imagen, complementaria, análoga, monocroma,
  tríada y oscura, con el contraste del texto sobre el fondo (WCAG).
- «Aplicar estos colores» los reparte entre el fondo, el texto y los acentos
  de la plantilla y, si quieres, de la pegatina. Cada texto se ajusta para
  que se lea sobre el fondo en el que va. Se deshace con Ctrl+Z.
- «Contraste del diseño actual» avisa de los textos que no se leen bien.

### Tipografías

- Explorador con más de 1.750 familias libres de tres orígenes, con vista
  previa con tu propio texto. Se abre pinchando en el nombre de cualquier
  tipografía.
  - **Google Fonts**: todas las que tienen alfabeto latino.
  - **Fontshare** (Indian Type Foundry): Satoshi, Clash Display, General
    Sans, Cabinet Grotesk…
  - **Fontsource**: las libres que no están en Google, como Redaction,
    Metropolis, Geist o Iosevka.
- Filtros por tipo (sin serifa, con serifa, display, manuscritas,
  monoespaciadas), por estilo (3D / relieve, de color, góticas, grafiti,
  retro, píxel, futuristas, terror, caligrafía, elegantes, condensadas,
  máquina de escribir) y por origen. Se ordenan por popularidad, por nombre o por novedad.
- 122 familias vienen incluidas y funcionan sin conexión; las demás se
  descargan al elegirlas.
- El catálogo se regenera con `node scripts/build-font-catalog.js`.

### Ayudas de diseño

- Margen de seguridad de 5 mm visible en el editor. No se imprime.
- Todos los títulos se pintan al mismo tamaño. Si alguno no cabe, la app
  avisa y propone una versión abreviada, por ejemplo «(Live at the BBC's
  Maida Vale)» → «(Maida Vale)». No encoge la letra solo en esa fila.
- Las duraciones usan cifras de ancho fijo para que queden alineadas.
- Avisa si la lista no cabe en la página.

### Discos largos

Ajuste automático, en *Proyecto*.

- Si la lista no cabe, la letra de **toda** la lista se reduce por igual
  (nunca una sola fila) hasta el tamaño más grande que quepa, con un mínimo
  del 55 %. Con pocas canciones hace lo contrario: la agranda (hasta el 165 %)
  mientras quede sitio y no se corte ningún título, y las plantillas de dos
  columnas pasan a una si así se llena mejor la hoja. Las dos cosas se pueden
  desactivar en *Propiedades → Avanzado*.
- Las plantillas de una columna (Cabecera + lista, Ticket, Notas, Coquette,
  Índice, Playlist, Setlist, Terminal, Carta) tienen **columnas en
  «Automático»**: si con una columna la letra tuviera que bajar del 70 %,
  pasan solas a dos.
- Con 45 canciones caben en casi todas. A partir de 60, las que llevan un dibujo grande
  (Vinilo, Casete, Polaroid, Art déco) se quedan cortas: la app avisa y sugiere otras.
- El PDF y el PNG usan exactamente el mismo ajuste que ves en pantalla.

### Pegatina del CD

Parte *CD* en *Diseñar*; la hoja, en *Imprimir*.

- Diseño circular para el propio disco, con el agujero central. Se edita
  sobre una vista previa en la que se pueden arrastrar los textos: los rectos
  se mueven y los curvos giran alrededor del disco.
- **Estilos rápidos** para empezar: Portada, CD-R a rotulador, Vinilo,
  Degradado, Minimal, Lista en anillo, Neón, Retro 70s, Arcoíris,
  Holográfico, Gótico, Brutalista, Pop 3D, Cómic, Retro 3D, Isométrico,
  Carretera, Luna llena, Hongo atómico, Pintura naíf, Árbol rojo, Ley latina,
  Disco con foto y Estilo de la plantilla.
- **Fondo**:
  - Fuentes: la portada, una imagen tuya (con zoom y posición), el estilo
    de la plantilla, un color liso o un degradado (lineal, del centro o
    cónico).
  - Acabados: CD-R plateado, vinilo con surcos, rayos de sol de los 70,
    anillos de dos colores, arcoíris, holográfico o una escena pintada de
    las plantillas «Rock transgresivo».
  - Se puede oscurecer para que los textos se lean bien.
- **Textos**: tantos como quieras, rectos o en curva (arriba o abajo).
  - Cada uno con su tipografía, grosor, tamaño, color, opacidad, mayúsculas,
    cursiva, contorno, resplandor de neón, efecto (3D, sombra larga, sombra o
    doble contorno), espaciado y giro.
  - Admiten los campos `{titulo}`, `{artista}`, etc.
- **Lista de canciones**: en anillos alrededor del agujero, que se reparten
  en varias vueltas si no cabe; a los lados; o debajo. Con o sin duraciones.
- **Centro y borde**: círculo central como la etiqueta de un vinilo, y aro
  decorativo.
- **Hojas de pegatinas para CD**:
  - Formatos: A4 con 3 (en zigzag), 2 o 1 disco por hoja, y Carta con 2.
    - La de 3 está medida sobre una hoja real: pegatina 1 arriba a la
      derecha, 2 en medio a la izquierda y 3 abajo a la derecha, con 5,5 mm
      de margen. La pegatina cubre todo el aro (agujero de 15 mm).
  - Pinchando en el dibujo de la hoja eliges en qué pegatinas imprimir, por
    ejemplo las que te queden libres en una hoja empezada.
  - **Hojas empezadas**: tras imprimir, *Marcar elegidas como usadas*. La
    app las recuerda y no vuelve a imprimir en ellas hasta *Hoja nueva*.
  - **Orientación**: se imprime una flecha «▲ ARRIBA DE LA HOJA» en el
    margen y el número de cada pegatina en su agujero (zona que se tira).
    Si al volver a meter la hoja el borde de arriba entra el último, elige
    *Girada 180°*: cada pegatina se imprime en su sitio y del derecho.
  - **Asistente de pegatinas**, en dos modos: *Guíame* y *Ya sé lo que hago*. El
    guiado enseña con una foto cómo meter tu hoja. La primera vez lo averigua con
    la **prueba de las X**: imprime una X pequeña en una esquina sin CDs; si no cae
    donde debe, lo dices, cambias la hoja de postura y va otra de otro color. No
    gasta pegatinas y se guarda en un **perfil** de impresora (puedes tener varios).
    Todos los casos, en
    [rediseno/orientacion-papel.md](rediseno/orientacion-papel.md).
  - **Código de hoja**: cada impresión deja en un hueco de la hoja un código corto
    (por ejemplo, K7-M3). Al escribirlo, la app sabe qué hoja es y qué
    pegatinas le quedan, también en otro equipo.
  - **Marco**: borde del grosor y color que quieras entre el filo y la
    imagen, con línea fina opcional y aro junto al agujero. Estilos
    «Portada con marco» y «Marco negro y dorado».
  - Si tu marca coloca los discos en otro sitio, puedes cambiar las medidas.
  - Calibración de la impresora y sangrado.
  - Hoja de prueba con sólo los contornos, para comprobarlo a contraluz.
- También se exporta la pegatina sola en PNG, a la resolución elegida en *Ajustes*.

## Imprimir

Paso a paso y cómo calibrar la impresora: [imprimir.md](imprimir.md).

### Qué se puede imprimir

- Eliges qué se imprime (librito, trasera, pegatina u hoja de calibración) y
  ves la hoja a escala, tal como va a salir.
- La portada y la trasera salen **juntas en un folio**; también puedes sacar la
  portada con el interior, para doblar.
- En el iPhone y el iPad se abre el menú del sistema con el PDF exacto: toca
  «Imprimir» ahí. (Si imprime Safari, pone sus márgenes y recorta las pegatinas.)
- En Safari del Mac se abre el diálogo de la impresora; el PDF con las medidas
  exactas se guarda con un botón aparte.
- Papel A4 o Carta, una o dos copias por hoja si la hoja va suelta, marcas de
  corte y la trasera en el mismo PDF que el librito.
- **Sangrado** de 3 mm: el diseño sigue más allá del corte, para que no quede un
  filo blanco si la tijera se desvía.
- Comprueba lo que puede salir mal (títulos cortados, fotos pequeñas, una
  impresora sin calibrar…) y explica cómo se monta.

### Librito

- Modo librito: monta la portada (120 × 120 mm) junto a la lista en una
  hoja de 240 × 120 mm.
- **Exportar PDF**: A4 apaisado a tamaño real, con marcas de corte en las
  esquinas, marca de doblez en el centro y una regla de control de 50 mm.
  El texto queda vectorial y las fuentes van incrustadas.
- **Exportar PNG o JPEG** a 150, 300 o 600 ppp (se elige en *Ajustes*). A 300 ppp: 1417 × 1417 o 2835 × 1417 px. La resolución va dentro del archivo.
- ⚠ **Imprime al 100 % / tamaño real.** Nunca uses «Ajustar a la página».

## Grabar

### CD de audio

Espacio *Grabar*.

- **Reproductor** con la forma de onda de la canción y medidores de nivel que
  leen la señal de cada canal (de aguja en el tema Analog). Sigue sonando
  mientras diseñas.
- Cada canción enseña su duración y por dónde va el CD al acabarla; cada CD, lo
  que queda libre. Un **registro** apunta lo leído, convertido y grabado.
- Eliges la carpeta de las descargas y busca los audios también en todas sus
  subcarpetas: MP3, M4A, FLAC, OGG, Opus, WebM, WAV y AIFF. También se
  pueden arrastrar carpetas o archivos.
- Lee sus datos (título, artista, álbum, año, género y carátula). Si un
  archivo no los tiene, los saca del nombre («Artista - Título (Official
  Video).mp3»).
- En el centro, la lista; a la derecha, los datos de lo elegido.
  - Ctrl + clic o Mayús + clic (o las casillas) para elegir varias.
  - Lo que escribas se pone en todas las elegidas.
  - Herramientas para arreglar descargas: separar «Artista - Título»,
    quitar «(Official Video)» y «[HD]», quitar « - Topic» del artista…
  - Avisa de las canciones repetidas.
- Se ordena arrastrando, con «Ordenar…» o **como una playlist** de
  Spotify, Deezer, Tidal o YouTube: pegas el enlace y busca cada archivo por
  parecido del nombre (también lee el artista y la duración para
  desempatar). La lista se reparte en CDs de 80 o 74 minutos
  (contando la pausa entre canciones): llenando uno tras otro, con CDs de
  duración parecida o a mano, y marca en rojo lo que no entra. «Ordenar… →
  Para llenar menos CDs» busca el orden que gasta menos discos.
- Entre canciones: de 0 a 5 segundos de pausa, o **mezcladas** (el final de una
  se funde con el principio de la siguiente).
- **Sonido**: escucha cada canción como es y como quedará, al mismo volumen para
  comparar de verdad. Mide volumen, picos, contraste, saturación y silencios.
  - Un toque basta: «Como está», «Un álbum», «Recopilatorio» (todas igual de
    altas), «Para el coche» o «Voz».
  - «A mano»: volumen, ecualizador, compresor, limitador, silencios y fundidos,
    para todas o sólo para una canción.
  - Tus archivos no cambian. Sin ajustes, un archivo que ya es de CD se graba
    exacto. Más en [audio.md](audio.md).
- «Convertir y guardar» las pasa a WAV de CD (44,1 kHz, 16 bits, estéreo)
  con sus datos dentro.
  - Una carpeta por CD, con una lista «Lista en orden.m3u8» (UTF-8). En
    CDBurnerXP: «Disco de audio» y arrastra esa lista a las pistas; entran
    en ese orden. El `.cue` lleva además las pausas y los títulos.
  - O una **imagen del CD** (BIN + CUE), para ImgBurn y programas parecidos.
  - Los archivos se llaman «Título.wav» (opcional: «Artista - Título» y el
    número delante).
  - En la web, Chrome y Edge en el ordenador guardan en una carpeta; los
    demás navegadores descargan un ZIP.
- **Grabar el CD directamente** (sólo la app de Windows): «Grabar CD…» en
  cada CD del reparto. Usa el grabador que trae Windows (IMAPI2), sin
  instalar nada.
  - Eliges la grabadora y la velocidad; dice si el CD metido está vacío y si
    caben las canciones («Volver a mirar» después de cambiar el disco).
  - Barra de progreso por canción, «Cancelar» y «Expulsar al terminar».
    Si cancelas entre dos canciones el CD se cierra con las que ya estén; a
    mitad de una, un CD-R se queda inservible.
  - **Del tirón** (Disc-At-Once), sin pausas, si tu grabadora y el disco lo
    admiten; si no, canción a canción (Track-At-Once), con 2 segundos de
    silencio como poco.
  - Al terminar comprueba que estén todas las pistas con su duración.
  - No lleva CD-Text: para eso, guarda la imagen BIN + CUE.
  - Todavía no se ha probado con una grabadora real.
  - En la web no aparece: el navegador no puede usar la grabadora.
- Un botón pasa la lista de cada CD a «Canciones» para el librito.
