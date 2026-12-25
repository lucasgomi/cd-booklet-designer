# Problemas frecuentes

## Instalar y abrir

**Windows dice «Windows protegió su PC».** Los programas no llevan firma de pago, y Windows
avisa con los que conoce poco. Descárgalos sólo de la
[página de versiones](https://github.com/lucasgomi/cd-booklet-designer/releases/latest). Si
quieres seguir: *Más información → Ejecutar de todas formas*. Si prefieres no hacerlo, la
versión web hace todo menos grabar.

**¿Instalador o portable?** El instalador se actualiza solo y abre los `.cdbook` con doble
clic. La portable no instala nada; cuando hay versión nueva, avisa.

**La web enseña una versión antigua.** Cierra todas sus pestañas y vuelve a abrirla. Cuando hay
una versión nueva sale un aviso para recargar.

**Sin conexión falta alguna letra.** Las que vienen incluidas se guardan al usarlas por
primera vez; las del catálogo necesitan Internet la primera vez.

## Proyectos

**He cerrado sin guardar.** Al abrir la app te ofrece recuperarlo. También en
*Inicio → Proyectos recientes*, con versiones anteriores de cada uno.

**No encuentro mis proyectos en otro equipo.** Se guardan sólo en el equipo (o en el navegador)
donde los hiciste. Para llevarlos, guarda el archivo `.cdbook`. Ojo: borrar los datos del
navegador borra también los que sólo estén ahí.

**Un proyecto no se abre bien.** La app repara lo que puede y dice qué falta. El original queda
guardado como versión.

## Imprimir

**Sale más grande o más pequeño.** El diálogo está en «ajustar a la página». Ponlo al 100 %. Si
sigue, [calibra la escala](imprimir.md#1-comprobar-la-escala-una-vez-por-impresora).

**La pegatina sale por el otro lado, o boca abajo.** Haz la *prueba de las X* en el asistente:
[cómo va](imprimir.md#3-pegatinas).

**Sale un poco movida.** *Imprimir → Ajuste fino*.

**No llega al borde del papel.** Casi ninguna impresora de casa imprime hasta el filo. Las
piezas caben con margen; lo que se pierde es papel sobrante.

**En el iPhone recorta o pone la dirección de la web.** Eso pasa si se imprime la página desde
Safari. Usa el botón *Imprimir* de la app y, en el menú que sale, *Imprimir*.

**La foto sale borrosa.** Es pequeña para ese tamaño. En *Antes de imprimir* pone cuántos
puntos por pulgada tiene; a partir de 200 se ve bien y con 300, perfecta.

## Canciones y sonido

**Una canción sale sin duración o no se convierte.** El navegador no sabe leer ese formato, o el
archivo tiene protección. Conviértela a MP3, FLAC o WAV.

**Spotify, Tidal o YouTube no funcionan en la web.** No dejan que otra página los lea. Usa la
app de Windows o pega la lista como texto. Deezer sí va en las dos.

**Unas canciones suenan más fuerte que otras.** En *Grabar → Sonido*, elige «Recopilatorio». Si
es un álbum entero, «Un álbum» respeta las diferencias que tenía. No es obligatorio tocar nada.

**Hay cortes entre canciones de un directo.** Pon la pausa en 0 y graba *Del tirón*, o usa la
imagen BIN + CUE.

## Grabar

**No sale «Grabar CD…».** Sólo está en la app de Windows. En la web, *Convertir y guardar* y
graba con otro programa: CDBurnerXP (arrastra `Lista en orden.m3u8` a un disco de audio) o
ImgBurn (abre el `.cue`).

**El reproductor no lee el disco.** Usa CD-R, no CD-RW, y prueba a menos velocidad.

**El coche no enseña los títulos.** La grabación directa no puede escribir CD-Text. Guarda la
imagen BIN + CUE y grábala con un programa que lo admita.

**El CD se ha quedado a medias.** Un CD-R interrumpido a mitad de una canción no se puede
aprovechar. Entre canciones, la app lo cierra con las que ya estén.

## Avisar de un fallo

En [Issues](https://github.com/lucasgomi/cd-booklet-designer/issues): qué hacías, qué
esperabas, la versión (en *Acerca de*) y, si es de imprimir, el modelo de impresora. La app
no envía nada sola.
