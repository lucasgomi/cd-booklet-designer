# Disc Studio

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/renderer/assets/brand/logo-horizontal.svg">
  <img src="src/renderer/assets/brand/logo-horizontal-light.svg" width="420" alt="Disc Studio: diseña, imprime, graba">
</picture>

**🌐 Versión web (sin instalar, también en el móvil y sin conexión):** https://lucasgomi.github.io/cd-booklet-designer/

**⬇ App para Windows:** https://github.com/lucasgomi/cd-booklet-designer/releases/latest

Antes se llamaba **CD Booklet Designer**. Sirve para diseñar, imprimir y
grabar tus propios CDs:

- el librito de las cajas de CD (**120 × 120 mm**, **240 × 120 mm** doblado
  con la portada al lado, o de **4 a 16 páginas** grapado por el centro) y
  la trasera de la caja normal con sus lomos;
- la pegatina del disco, en hojas de etiquetas;
- el CD de audio: convierte tus canciones a WAV de CD y las reparte en discos.

La app se divide en cuatro espacios: **Inicio** (tus proyectos), **Diseñar**
(las partes del disco sobre un lienzo con reglas), **Imprimir** (la hoja a escala,
la impresora y un asistente para las pegatinas) y **Grabar** (canciones, CDs y
grabación). Tiene seis temas: Graphite Studio, Analog, Acid Disc, Titanium,
Swiss Edition y Pearl.

Además de las plantillas tiene:

- **Capas**: textos (también con los datos del disco, como `{artista}`),
  formas, imágenes y códigos QR que se mueven, giran y escalan encima del
  diseño, con imanes de alineación y un inspector con sus opciones.
- **Vista en 3D** de la caja cerrada y abierta, el disco, el librito y todo junto.
  La caja es negra, con la lista por dentro; si imprimes la trasera, elige la
  transparente. Guarda una imagen grande, con fondo o sin él.
- **Retocar fotos** sin tocar la original: exposición, brillo, contraste, saturación,
  temperatura, desenfoque, opacidad y filtros (blanco y negro, sepia, dos tintas…).
- **Colecciones de varios CDs**: añade discos con el mismo diseño, pasa de uno a
  otro, lleva un cambio de diseño a todos y numéralos solos con `{disco}` y
  `{discos}`. En una hoja de pegatinas puede ir una de cada disco.
- **Pantalla de inicio** con tus proyectos recientes, y versiones para
  volver atrás (se guardan en tu equipo).
- **Tus tipografías**: sube un TTF, OTF, WOFF o WOFF2 (o suéltalo en la ventana). Va
  dentro del proyecto y se queda en el equipo para los siguientes.
- Exportar en **PDF, PNG, JPEG y SVG**.

Funciona como un editor de plantillas: rellenas los campos, subes imágenes y
eliges colores, y ves el resultado en vivo. Lo que ves en la vista previa es
exactamente lo que se exporta: el editor, el PDF y el PNG usan el mismo motor
de maquetación.

**Gratis, sin cuentas, sin publicidad y sin telemetría.** Tus proyectos,
imágenes y audios no salen de tu equipo. Sólo se conecta a Internet para
descargar tipografías del catálogo, para leer listas de Spotify, Deezer,
Tidal o YouTube cuando pegas un enlace y para buscar un disco en MusicBrainz
cuando pulsas *Buscar*.

El estado de cada parte (hecho, parcial o pendiente) está en
[ROADMAP.md](ROADMAP.md).

## Instalar

En la página de *Releases* del repositorio (etiquetas `v*`) hay dos
ejecutables:

- `Disc-Studio-Setup-x.y.z.exe`: instalador normal, que asocia los
  archivos `.cdbook` a la aplicación.
- `Disc-Studio-Portable-x.y.z.exe`: no necesita instalación.

Si ya tenías CD Booklet Designer instalado, se actualiza solo a Disc Studio y
conserva tus plantillas propias y la configuración de las hojas de pegatinas.
Los proyectos `.cdbook` de antes se abren igual.

Al abrir la app por primera vez se carga un proyecto de ejemplo para que
veas cómo funciona.

## Versión web

También funciona en el navegador, sin instalar nada:
**https://lucasgomi.github.io/cd-booklet-designer/**

Es la misma app, con estas diferencias:

- **Exportar PDF** abre el diálogo de imprimir del navegador. Ahí eliges
  «Guardar como PDF» (o la impresora) con escala 100 % y sin márgenes.
- **Guardar** en Chrome y Edge sobrescribe el mismo `.cdbook`. En otros
  navegadores descarga una copia.
- Las plantillas propias se guardan en el navegador.
- Las tipografías que no vienen incluidas necesitan conexión.
- **Se puede instalar como app** desde el navegador (menú «Instalar» o
  «Añadir a pantalla de inicio») y **funciona sin conexión** después de la
  primera visita: un Service Worker guarda la versión actual. Las
  tipografías se guardan la primera vez que se usan.

Se publica junto a cada release de escritorio, con el mismo número de versión.
La dirección es siempre la misma, aunque salga una versión nueva.
Para montarla en local: `npm run build:web` y servir la carpeta `dist-web/`.

## Qué hace

**General**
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

**Datos del disco** (*Diseñar → Proyecto*)
- Artista, título del recopilatorio, número de disco y fecha. Cada uno tiene
  un interruptor para mostrarlo u ocultarlo.
- Cuenta las pistas y calcula la duración total. El formato del total se
  elige en la lista: `1 H 16 MIN`, `1H 16MIN`, `76 MIN`, `76:06`,
  `1:16:06`…
- Avisa si el total supera los 80 minutos de un CD.

**Canciones**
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

**Plantillas** (*Diseñar → Plantillas*: galería con miniaturas en vivo hechas
con tus datos, buscador por nombre, color o ambiente —«rosa», «oscuras»,
«neón»—, filtro por categoría, favoritas, estilos de un clic y
botón «Sorpréndeme»; los ajustes finos están en *Propiedades*, a la derecha)

**Estilos**: hay más de 800 (*Explorar estilos* o Ctrl+E). El
explorador los enseña en grande con tus datos: filtra por ambiente (claros,
oscuros, vivos, pastel, neón, retro…) y por color, busca por nombre, guarda
favoritos ★ y, al pasar el ratón, ves el estilo en grande, con la portada si
es librito, y lo puedes comparar con el que tienes. En el móvil se ven a
pantalla completa y pasas de uno a otro con el dedo, igual que las plantillas.
Se aplica entero, sólo los colores o sólo las letras, y Ctrl+Z lo deshace.

1. **Cabecera + lista**: cabecera con imagen de fondo, título y línea de
   datos. Debajo, la lista en una columna con filas alternas resaltadas y
   barra vertical opcional.
2. **Ticket**: la lista como un ticket de compra, en letra monoespaciada,
   con separadores, puntitos de relleno y total. Todos los textos del
   ticket son editables: cabeceras de columna, líneas de datos, pie, texto
   libre y despedida. Abajo puede llevar un código de barras decorativo,
   un Code 128 real (escaneable), un código QR o nada.
3. **Dos columnas**: cabecera tipográfica con filete y la lista repartida en
   dos columnas. Va bien con listas largas.
4. **Setlist**: la hoja de setlist pegada en el escenario, con papel girado,
   cinta adhesiva, líneas de cuaderno y letras grandes.
5. **Cartel**: como el cartel de un festival, con degradado y las canciones
   seguidas en un párrafo centrado, separadas por un símbolo.
6. **Terminal**: pantalla de fósforo con la lista como archivos, resplandor,
   líneas de barrido y cursor.

Estética *white girl music*:

7. **Notas del móvil**: la lista apuntada en la app de notas, con casillas
   (algunas marcadas, si quieres), fecha y barra superior.
8. **Coquette**: tarjeta rosa con borde festoneado, perlas, lazo y título
   caligráfico. Los números van en romanos y la lista en cursiva.
9. **Verde ácido**: un color chillón y letra tipo Arial en minúsculas,
   estrechada y un poco borrosa.
10. **Índice**: como el índice de una novela, con capítulos en romanos,
    puntos hasta la «página» (la duración), papel con grano y una foto
    opcional en blanco y negro.
11. **Playlist**: pantalla de playlist con portada, botón de reproducir y
    canciones. Si rellenas el campo «Grupo» de cada canción (por ejemplo,
    con el artista), aparece junto al título.

Objetos dibujados:

12. **Y2K holográfico** (en *white girl music*): fondo iridiscente con
    destellos, título cromado y la lista en un panel de cristal con números
    en burbujas.
13. **Vinilo**: la funda con el vinilo asomando (surcos, brillo y etiqueta) y
    la lista en Cara A / Cara B.
14. **Casete**: una cinta con la etiqueta escrita a mano, bobinas y ventana, y
    la lista por caras.
15. **Polaroid**: página de álbum de recortes, con una polaroid de tu foto,
    cinta washi, dibujitos y la lista en una hoja de cuaderno arrancada.

Más estéticas:

16. **Fanzine**: fotocopia punk con el título en letras recortadas de revista,
    máquina de escribir, cinta adhesiva y tachones.
17. **Brutalista**: retícula de bordes gruesos, letra enorme y un bloque de color.
18. **Art déco**: negro y oro, abanico de rayos y marco escalonado.
19. **Synthwave**: sol a rayas, cuadrícula de neón y letras luminosas.
20. **Bauhaus**: círculos, triángulos y colores primarios.
21. **Periódico**: portada de diario con cabecera, titular, foto y tres columnas.
22. **Tarjeta de embarque**: billete de avión con origen, destino e itinerario.
23. **8 bits**: pantalla de consola portátil con letra de píxeles.
24. **Postal**: «Saludos desde…» con letras rellenas de foto, sello y matasellos.
25. **Carta de restaurante**: entrantes, principales y postres; la duración es el
    precio.

Rap / trap:

26. **Trap gótico**: fondo negro, título en letra gótica cromada, alambre de
    espino, marco de cadena, cruces y destellos. Estilos Cromo, Sangre, Oro,
    Hielo y Rosa.
27. **Flyer de barrio**: cartel fotocopiado con la firma del artista en grafiti
    (con corona), el título en bandas, una pegatina redonda y la lista en una
    hoja pegada con cinta. Estilos Fotocopia, Metro, Noche, Chándal y Butano.

Radio de Los Santos (inspiradas en la emisora Non Stop Pop de GTA V):

28. **Radio pop FM**: atardecer con sol a rayas y palmeras, el logo redondo de
    la emisora y la lista en el panel del menú de radio, con la canción que
    «está sonando» resaltada y un ecualizador. Estilos Atardecer, Medianoche,
    Playa y Chicle.
29. **Collage Los Santos**: rejilla de viñetas con bordes negros y trama de
    cómic, como una portada de videojuego: título con contorno grueso sobre la
    silueta de la ciudad, palmera, sol, nota musical, estrella y una viñeta
    con los datos. Estilos Vinewood, Vice, Noche y Desierto.

Pop y objetos:

30. **Pop 3D**: rayos de sol, título enorme con relieve 3D y la lista en una
    tarjeta con borde grueso y sombra dura.
31. **Cómic**: trama de puntos, título en un estallido, bocadillo con el
    artista, «¡POW!» y la lista en una viñeta.
32. **Disco de oro**: certificado enmarcado con el disco dorado y la lista
    grabada en una placa. Estilos Oro, Platino, Diamante y Terciopelo rojo.

Carátula + lista (cada una diseña también la portada del librito, a juego):

33. **Rock duro**: negro sucio, letras de estarcido, cinta y rayones.
34. **Heavy metal**: logo cromado con resplandor de fuego, rayos y llamas.
35. **Movida 80**: pop español de los 80, con formas tipo Memphis y pastel.
36. **Pop**: manchas de color difuminadas, título enorme y panel de cristal.
37. **Flamenco**: lunares, rojo y negro, cartel antiguo y rúbrica; abanico
    en la portada.
38. **Urbano**: reguetón y trap latino, con cromado Y2K, neón y destellos.
39. **Jazz**: bloques de color plano y letra condensada enorme.
40. **Rave**: electrónica, con rejilla en perspectiva y verde ácido.
41. **Lo-fi**: atardecer y ventana con luna y estrellas.
42. **Country**: papel de estraza y cartel del oeste con doble marco.
43. **Clásica**: marfil, marco dorado y números romanos.
44. **Hip hop 90**: bloques de color con borde grueso y firma a rotulador.
45. **Indie**: foto con borde blanco y grano (la imagen de fondo del
    proyecto), título a mano.
46. **Bolero**: cartel latino antiguo con rayos y trama de imprenta.
47. **Verbena**: fiesta de pueblo con guirnaldas de banderines.

Todas traen 4 estilos de color incluidos.

Rock transgresivo (inspiradas en las portadas del rock urbano de los 90,
con logo escrito a brocha, carátula y contracarátula):

48. **Carretera del desierto**: atardecer dorado, carretera recta hasta el
    horizonte y postes de teléfono.
49. **Luna llena**: noche violeta con una luna enorme, estrellas y colinas.
50. **Ley latina**: papel gris con un bloque de texto en latín (Cicerón) y
    letra clásica; el texto se puede cambiar.
51. **Hongo atómico**: una explosión en forma de hongo sobre un horizonte en
    llamas.
52. **Pintura naíf**: atardecer psicodélico pintado a mano, sol con rayos y
    marco de ladrillo.
53. **Alambrada**: foto sepia detrás de una alambrada y rotulación roja.
54. **Árbol rojo**: un árbol desnudo sobre un cielo encendido.

Cada una trae 4 estilos de color.

**Básicas** (limpias, sin imagen): Blanco, Suiza, Editorial, Ficha técnica,
Centrada, Bloque de color, Cuaderno, Archivo, Degradado suave, Números
grandes y Duraciones (una barra con el disco entero, cada tramo una
canción).

**Con foto** (usan la imagen de fondo; sin ella se ven con un relleno de
color): Foto a sangre, Media foto (a un lado o arriba, del ancho que
quieras), Ventana (arco, óvalo, píldora…), Duotono, Película, Foto en
círculo, Galería (con marco y paspartú), Desenfoque, Revista y Trama de
puntos. Casi todas tienen filtro de foto (blanco y negro, sepia,
saturado…).

**Collage** (usan las *Fotos para collages* de *Imágenes*; con
una sola foto, la trocean):
- **Collage dinámico**: eliges cuántas fotos (de 1 a 24), el reparto
  (mosaico, rejilla, tiras o bandas), la separación, las esquinas y si la
  lista va debajo, al lado o encima en una tarjeta. «Barajar el mosaico»
  prueba otros repartos.
- Polaroids esparcidas, Recortes (fanzine de tijera con título de letras
  recortadas), Hoja de contactos (con la foto elegida marcada en rojo),
  Bento y Franjas diagonales.

**Experimentales** (la lista convertida en otra cosa, con dibujos sacados de
los datos del disco): Forma de onda, Reloj (cada canción, un sector de lo
que dura), Código de barras, Línea de metro, Tipo gigante, Panel LED, Panel
de salidas (hora a la que empieza cada canción), Prospecto, Información
nutricional (% del disco de cada canción), Constelación, Ecualizador, Pixel
(un bicho de píxeles distinto para cada título), Carta mística y Anillos.

**Generativas** (el dibujo sale de una fórmula y de tu disco; cada título tiene el
suyo y con «Dibujo» sacas otro): curvas de nivel, trama de puntos, corrientes, moaré,
espirógrafo, vidriera, azulejo y ciudad isométrica.

Cada plantilla trae **estilos incluidos**: combinaciones de colores y
letras que se aplican con un clic y se deshacen con Ctrl+Z.

**Adornos modulares**: los adornos de cada plantilla (cintas, tachones,
estrellas, sellos, el lazo, el abanico, las formas de Bauhaus…) se quitan o
se dejan **uno a uno** en *Elementos*. También se puede pinchar un
adorno en la vista previa y pulsar «Ocultar» (Ctrl+Z lo recupera).

Todo lo visual se ajusta desde la interfaz:
- colores, con selector y campo hexadecimal;
- tipografías de título y de lista, con grosor y tamaño. Se incluyen 122
  familias de Google Fonts (con cursivas, manuscritas, góticas y de píxeles) que funcionan sin conexión, y se puede añadir
  cualquier otra por su nombre (necesita Internet);
- textos;
- márgenes, alto de la cabecera y altura de fila.

Los textos admiten campos: `{artista}`, `{titulo}`, `{disco}`, `{fecha}`,
`{pistas}` y `{total}`. Lo que va entre `[corchetes]` se oculta si alguno
de sus campos está vacío u oculto. Por ejemplo, con
`Éxitos[ · Nº {disco}]`, si el número de disco está oculto solo se ve `Éxitos`.

*Mis plantillas* guarda el diseño entero de un disco (con o sin sus fotos) para
usarlo en otros. *Compartir* mete una o varias en un archivo `.cdtemplate`, con sus
imágenes, sus tipografías, miniatura, autor y licencia; para añadirlas en otro
equipo, *Añadir de un archivo* o suéltalo en la ventana.

**Portada del librito**
- En *Proyecto* se elige la portada: *Automática* (tu imagen si la subes; si
  no, la del diseño), *La que diseña la plantilla* o *Tu imagen*.
- Las plantillas de «Carátula + lista» traen su portada diseñada a juego.
  Las demás usan uno de los **15 diseños de portada** (foto entera, etiqueta,
  mosaico, arcos, formas…) con sus colores y su letra, y puedes elegir otro.

**Trasera para caja normal**
- Para las cajas de CD normales (no slim): la trasera de la bandeja, de
  151 × 118 mm con los dos lomos.
- Usa la plantilla y la lista del librito; los lomos llevan el artista y
  el título con sus colores, o los textos y colores que tú pongas.
- Se exporta en PDF A4 a tamaño real, con marcas de corte y de pliegue de
  los lomos.

**Imágenes**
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

**Colores de la portada** (en *Colores*)
- Saca los colores dominantes de la portada, la imagen de fondo o una foto,
  en tu equipo y sin servicios externos.
- Propone paletas: la de la imagen, complementaria, análoga, monocroma,
  tríada y oscura, con el contraste del texto sobre el fondo (WCAG).
- «Aplicar estos colores» los reparte entre el fondo, el texto y los acentos
  de la plantilla y, si quieres, de la pegatina. Cada texto se ajusta para
  que se lea sobre el fondo en el que va. Se deshace con Ctrl+Z.
- «Contraste del diseño actual» avisa de los textos que no se leen bien.

**Ayudas de diseño**
- Margen de seguridad de 5 mm visible en el editor. No se imprime.
- Todos los títulos se pintan al mismo tamaño. Si alguno no cabe, la app
  avisa y propone una versión abreviada, por ejemplo «(Live at the BBC's
  Maida Vale)» → «(Maida Vale)». No encoge la letra solo en esa fila.
- Las duraciones usan cifras de ancho fijo para que queden alineadas.
- Avisa si la lista no cabe en la página.

**Discos largos** (ajuste automático, en *Proyecto*)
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
- Capacidad comprobada con la prueba automática: con 45 canciones caben en
  las 25 plantillas; con 60, en todas salvo Vinilo y Polaroid; con 80, en
  todas salvo Vinilo, Casete, Polaroid y Art déco, porque el dibujo ocupa
  media página. Si no caben, la app lo avisa y sugiere plantillas de varias
  columnas.
- El PDF y el PNG usan exactamente el mismo ajuste que ves en pantalla.

**Imprimir** (espacio *Imprimir*)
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

**Librito completo**
- Modo librito: monta la portada (120 × 120 mm) junto a la lista en una
  hoja de 240 × 120 mm.
- **Exportar PDF**: A4 apaisado a tamaño real, con marcas de corte en las
  esquinas, marca de doblez en el centro y una regla de control de 50 mm.
  El texto queda vectorial y las fuentes van incrustadas.
- **Exportar PNG o JPEG** a 150, 300 o 600 ppp (se elige en *Ajustes*). A 300 ppp: 1417 × 1417 o 2835 × 1417 px. La resolución va dentro del archivo.
- ⚠ **Imprime al 100 % / tamaño real.** Nunca uses «Ajustar a la página».

**Arrastrar y soltar**
- Archivos de audio: se añaden como canciones con su duración.
- Imágenes sobre la ventana: se añaden como stickers.
- Un `.cue`: importa las canciones.
- Un `.cdbook`: abre el proyecto.

**Guardado**
- Los proyectos `.cdbook` guardan los datos, los ajustes y las imágenes en
  un solo archivo.
- Deshacer y rehacer con Ctrl+Z y Ctrl+Y.
- **Guardado automático**: mientras trabajas se guarda una copia en el
  equipo o en el navegador. Si cierras sin guardar, o se recarga la página
  en el móvil, al volver a abrir la app te ofrece recuperarla.

**Pegatina del CD** (parte *CD* en *Diseñar*; la hoja, en *Imprimir*)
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
    [docs/rediseno/orientacion-papel.md](docs/rediseno/orientacion-papel.md).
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

**Grabar CD de audio** (espacio *Grabar*)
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
    exacto. Más en [docs/audio.md](docs/audio.md).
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

**Tipografías**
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

## Licencias

- **El código de la app** es MIT (ver `LICENSE`). Las tipografías y
  bibliotecas de terceros tienen sus propias licencias: ver
  `THIRD-PARTY-NOTICES.md`.
- **Tipografías incluidas en la app** (122): licencia SIL Open Font License
  1.1, salvo 7 con Apache 2.0. Ambas permiten redistribuirlas, también
  dentro de una app, siempre que vayan acompañadas de su licencia.
- **Bibliotecas incluidas**: JsBarcode, qrcode-generator, SortableJS y
  html-to-image (MIT), y Electron en la app de escritorio. electron-builder
  añade al instalador las licencias de Electron y Chromium.
- `npm install` (`scripts/prepare-vendor.js`) genera
  `src/vendor/THIRD-PARTY-LICENSES.txt` con el texto de todas ellas. Va
  dentro de la app y de la web, y se puede ver en **ⓘ → Acerca de y
  licencias** (en escritorio también en Ayuda).
- **Tipografías que se descargan**: no se redistribuyen, se piden a su
  origen al elegirlas.
  - Las de Google Fonts y Fontsource son libres (OFL, Apache, UFL, CC0…).
  - Las de Fontshare usan la ITF Free Font License o la OFL.
  - Todas se pueden usar gratis para diseñar e imprimir portadas, aunque
    se vendan; lo que no se puede es vender las tipografías en sí.
  - El explorador muestra el origen y la licencia de cada una.

## Actualizaciones automáticas

La versión instalada (`Setup`) busca versiones nuevas en las releases de
GitHub al arrancar y cada 4 horas. Si hay una nueva, la descarga en segundo
plano y se instala sola al cerrar la app; también puedes pulsar «Reiniciar y
actualizar». La portable no puede sustituirse a sí misma: avisa y ofrece el
enlace de descarga. En el menú *Ayuda* está «Buscar actualizaciones…».

Para que funcione, el repositorio tiene que ser **público**: la app lee las
releases sin iniciar sesión.

Para publicar una versión nueva: **Actions → Disc Studio → Run
workflow** y escribe la versión (por ejemplo `v1.2.0`). El flujo compila en
Windows, pone ese número de versión y sube los `.exe`, `latest.yml` y los
`.blockmap` que usa el actualizador.

## Desarrollo

Necesitas Node.js 20 o posterior.

```bash
npm install        # también prepara tipografías y librerías en src/vendor
npm start          # abre la app
npm test           # pruebas unitarias
npm run smoke      # prueba de la app completa: capturas, PDF y PNG en smoke-out/
npm run dist:win   # instalador y portable para Windows en dist/
node scripts/make-icons.js   # regenera los iconos PNG a partir del logo SVG
```

### Estructura

```
src/main/        proceso principal de Electron (archivos, exportación, .cue)
src/renderer/    interfaz del editor (paneles, vista previa, stickers)
src/print/       página que se usa para generar el PDF y el PNG
src/shared/      motor común: modelo, maquetación, textos, códigos
src/shared/templates/   una plantilla por archivo
src/web/         puente window.api de la web y Service Worker (sw.js)
src/renderer/brand/     logo (SVG) e iconos de la app y de la PWA
```

Traducciones: `src/renderer/i18n.js` (`t('clave')` en JS, `data-i18n` en el
HTML) para el armazón; los paneles se escriben en español y se traducen por su
propio texto con `src/shared/i18n/en.js` y `ca.js`. `node scripts/ui-texts.js` dice
qué falta.

### Añadir una plantilla nueva

1. Crea `src/shared/templates/mi-plantilla.js` exportando un objeto con:
   - `id`, `name` y `description`;
   - `defaults`: los valores iniciales de sus ajustes;
   - `presets` (opcional): estilos de un clic, `[{ name, style }]`. Además
     recibe sola unos cuantos de la biblioteca (`src/shared/style-library.js`);
   - `category` (opcional): el grupo en el que aparece en la interfaz;
   - `decorations` (opcional): `[{ key, label }]` con los adornos que se pueden
     ocultar; píntalos con `deco(s, key, elemento)` de `common.js`;
   - `controls`: las secciones y controles del panel de ajustes, con tipos
     `color`, `opacity`, `number`, `font`, `toggle`, `text`, `textarea` y
     `select`. La interfaz se genera sola a partir de ellos;
   - `render(ctx)`: devuelve el elemento del panel de 120 × 120 mm. `ctx`
     trae `style`, `tracks` (ya numeradas y formateadas), `values` (los
     campos `{…}`), `asset()` para las imágenes y `h()` para crear
     elementos. Marca los títulos con la clase `fit` y la lista con
     `fit-v` para recibir los avisos de «no cabe».
2. Regístrala en `src/shared/templates/index.js`.

Para ver un ejemplo, consulta `header-list.js` y `ticket.js`.

Las plantillas sencillas se escriben más cortas con `template()` de
`templates/factory.js`: declaras los colores y las letras
(`colors: [[clave, etiqueta, valor]]`, `fonts: [[etiqueta, prefijo, familia,
grosor, tamaño]]`) y la fábrica crea los valores por defecto, los
controles, las columnas automáticas y dos estilos. Trae también
`photoBox()`, `bgPhoto()` y `photoList()` para las fotos. Mira
`basicas.js`, `foto.js`, `collage.js`, `experimentales.js` y `generativas.js`.
