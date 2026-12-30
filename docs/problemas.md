# Problemas frecuentes

## Instalar y abrir

**Windows muestra «Windows protegió su PC».** Los programas no llevan firma digital de pago y
Windows avisa antes de abrirlos. Descárgalos solo de la
[página de versiones](https://github.com/lucasgomi/cd-booklet-designer/releases/latest). Para
continuar: *Más información → Ejecutar de todas formas*. La versión web ofrece las mismas
funciones, excepto la grabación.

**Instalador o versión portátil.** El instalador se actualiza automáticamente y asocia los
archivos `.cdbook`. La versión portátil no instala nada y avisa cuando hay una versión nueva.

**La web muestra una versión anterior.** Cierra todas sus pestañas y vuelve a abrirla. Cuando
hay una versión nueva, aparece un aviso para recargar la página.

**Falta alguna tipografía sin conexión.** En la web, las tipografías incluidas se guardan la
primera vez que se usan. Las del catálogo necesitan conexión la primera vez.

## Proyectos

**La aplicación se ha cerrado sin guardar.** Al abrirla de nuevo, ofrece recuperar el proyecto.
También está en *Inicio → Proyectos recientes*, con sus versiones anteriores.

**Los proyectos no aparecen en otro equipo.** Se guardan solo en el equipo o el navegador donde
se crearon. Para trasladarlos, guarda el archivo `.cdbook`. Al borrar los datos del navegador
también se borran los proyectos que no se hayan guardado como archivo.

**Un proyecto no se abre correctamente.** La aplicación recupera los datos válidos e indica qué
falta. El original se conserva como versión anterior.

## Imprimir

**El tamaño impreso no es correcto.** Comprueba que la escala del diálogo de impresión sea del
100 %. Si la diferencia continúa,
[calibra la escala](imprimir.md#1-comprobar-la-escala-una-vez-por-impresora).

**El PDF se imprime desplazado o con un borde cortado.** El programa está usando papel Carta en
lugar de A4. En el diálogo de impresión, la medida que aparece sobre la vista previa debe ser
210 × 297 mm. En Acrobat, activa *Seleccionar origen de papel según tamaño de página PDF*. Si no
cambia, elige A4 en las *Preferencias de impresión* de la impresora, en Windows. En Firefox,
además, elige la escala 100 %, márgenes «Ninguno» y desactiva los encabezados y pies de página.

**La pegatina se imprime en el dorso o girada.** Haz la *prueba de orientación* del asistente:
[instrucciones](imprimir.md#3-pegatinas).

**La impresión sale desplazada.** Corrígela en *Imprimir → Desplazamiento*.

**La impresión no llega al borde del papel.** La mayoría de las impresoras domésticas no
imprimen hasta el borde. Las piezas quedan dentro de la zona imprimible.

**En iPhone, la impresión sale recortada o incluye la dirección de la web.** Ocurre al imprimir
la página desde el menú de Safari. Usa el botón *Imprimir* de la aplicación y, en el menú del
sistema, selecciona *Imprimir*.

**La foto sale borrosa.** Tiene poca resolución para ese tamaño. *Antes de imprimir* indica los
puntos por pulgada (ppp): se recomiendan 300 y, como mínimo, 200.

## Canciones y sonido

**Una canción no muestra su duración o no se convierte.** El formato no es compatible, o el
archivo está dañado o protegido. Conviértela a MP3, FLAC o WAV.

**Las listas de Spotify, Tidal o YouTube no se importan en la web.** Estos servicios no permiten
que otra página web lea sus listas. Usa la aplicación de Windows o pega la lista como texto. Las
de Deezer se importan en ambas versiones.

**La sonoridad varía de una canción a otra.** En *Grabar → Sonido*, elige «Recopilatorio». Para
un álbum completo, «Álbum» conserva las diferencias entre sus canciones. Este procesamiento es
opcional.

**Hay cortes entre las canciones de un directo.** Configura la pausa en 0 segundos y graba con
*Sin interrupciones (Disc-At-Once)*, o usa la imagen BIN + CUE.

## Grabar

**No aparece «Grabar CD…».** La grabación directa solo está disponible en la aplicación de
Windows. En la web, usa *Convertir y guardar* y graba el disco con otro programa: CDBurnerXP
(arrastra `Lista en orden.m3u8` a un disco de audio) o ImgBurn (abre el `.cue`).

**El reproductor no lee el disco.** Usa CD-R en lugar de CD-RW y reduce la velocidad de
grabación.

**El reproductor del automóvil no muestra los títulos.** La grabación directa no escribe
CD-Text. Guarda la imagen BIN + CUE y grábala con un programa compatible con CD-Text.

**La grabación se ha interrumpido.** Si se interrumpe durante una canción, el CD-R no se puede
reutilizar. Si se cancela entre dos canciones, la aplicación finaliza el disco con las ya
grabadas.

## Comunicar un error

En [Issues](https://github.com/lucasgomi/cd-booklet-designer/issues), indica qué hacías, qué
resultado esperabas, la versión (en *Acerca de*) y, si el error es de impresión, el modelo de
impresora. La aplicación no envía informes automáticamente.
