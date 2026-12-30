# Historial de cambios

Lo que cambia para quien usa Disc Studio. Escritorio y web salen siempre juntos con la misma
versión. Los proyectos `.cdbook` de cualquier versión anterior se siguen abriendo.

## Sin publicar

**Imprimir**
- Los PDF piden a Acrobat el tamaño real y un papel del tamaño de la página. Antes usaba el que tuviera
  la impresora, a menudo Carta, y las pegatinas salían desplazadas.

## 4.2.1 (30 de diciembre de 2026)

**Corregido**
- Grabar un CD con una velocidad elegida fallaba antes de empezar, con un mensaje que culpaba al disco
  (código 0xC0AA0502). La grabación sin interrupciones tenía el mismo fallo.
- Si la grabadora no admite la velocidad elegida, graba a la suya y se indica al terminar.
- Si el disco se acaba de insertar, la grabación espera a que la grabadora termine de leerlo.
- Los avisos «al revés», «leyendo el disco» y «no es un CD grabable» estaban intercambiados.

## 4.2.0 (30 de diciembre de 2026)

**Plantillas** (los proyectos guardados se ven igual)
- El catálogo pasa de 98 plantillas a 35, revisadas una a una. Veintidós están rehechas desde cero:
  portada, lista, contraportada y CD son de la misma familia, pero cada pieza tiene su composición.
- Las fotos entran en la contraportada y en el CD, y los datos salen de la lista real.
- *Recibo de compra* lleva un código de barras de verdad (Code 128 o EAN-13).
- *Duraciones* reúne las antiguas *Duraciones* y *Anillos por duración*.
- La galería se organiza en seis grupos: *Con letra*, *Con foto*, *Objetos*, *Con dibujo*, *Por género* y
  *Rock transgresivo*. Se abre con las destacadas.
- *Árbol rojo*, *Carretera del desierto* y *Luna llena* son una sola plantilla, *Escena pintada*, con la
  escena a elegir.
- Un proyecto con una plantilla retirada se sigue abriendo e imprimiendo igual. Si hay versión nueva,
  *Plantillas* ofrece probarla.
- El texto curvo del CD toma los colores del diseño (*CD → A juego con el diseño*).
- Los datos usan el singular con una sola canción: «1 canción».

**Visor de plantillas**
- Al tocar una plantilla se pasa con el dedo por sus cuatro piezas, con los estilos debajo.
- *Estilos* enseña cada plantilla una sola vez, con su estilo de base. Los demás se eligen en las muestras
  de color.
- Los estilos pasan de 314 a 200: se retiran los que estropeaban el diseño. Los discos que ya los usan no cambian.
- La imagen de fondo del proyecto de ejemplo tiene resolución de imprenta: ya no sale el aviso de imagen
  pixelada.
- Los nombres de los estilos se traducen.

**Gráficos y biblioteca**
- *Gráfico generativo*: 43 dibujos que se ajustan desde las propiedades (tramas, semitonos, moaré, relieve,
  ciudad, duraciones, onda de un audio…). La foto original no se modifica.
- Catorce de ellos son nuevos y parten de una foto: *Tramado de píxeles*, *Líneas moduladas*, *Puntillismo*,
  *Retrato con texto*, *Braille*, *Grabado*, *Contornos*, *Espiral*, *Malla deformada*, *Punto de cruz*,
  *Posterizado*, *Píxeles ordenados*, *Fallo digital* y *Televisor*.
- *Arte ASCII* se pinta con una paleta, con los colores de la foto o con uno solo. Tiene ocho juegos de
  caracteres, resplandor y una opción para fondos oscuros.
- *Olas de letras* lleva la costa del tema *Tide* a los diseños, sin necesidad de foto.
- Once paletas y una propia de cinco colores, también para *Mosaico* y *Formas geométricas*.
- *Biblioteca*: formas, iconos, texturas, gráficos y tus propios recursos.
- *Unir formas*: convierte varias formas en una sola.
- En el móvil, mantener el dedo sobre un objeto permite seleccionar varios, agruparlos o unirlos.
- *Poner una foto dentro…*: cualquier forma sirve de marco para una foto, con el tamaño que se quiera.
- *Importar una forma…*: toma la silueta de un PNG con fondo transparente o de un SVG.
- Las fotos sueltas y las de los gráficos se encuadran arrastrando, como las demás.
- *Piezas de la plantilla*: convierte una página en textos, fotos y dibujos sueltos.
- En Safari (iPhone, iPad y Mac), las fotos y los archivos elegidos llegan siempre. Antes podían perderse sin aviso.
- Las capas también se pueden poner en la contraportada y en el CD.

**Aspecto**
- Siete temas nuevos, inspirados en el arte hecho con código. Cinco son paisajes de noche escritos con letras y
  en movimiento: *Tide* (una costa con sus olas), *Aurora*, *Sakura* (un cerezo que suelta pétalos), *Moonlight* (la
  luna sobre el agua) y *Fireworks*. Los otros dos, *Phosphor*, un terminal verde, y *Riso*, papel con dos tintas.
- Las ondas de los temas acompañan en todos los espacios, no solo en *Inicio*.
- El icono de la aplicación toma los colores del tema.
- *Imprimir* enseña con fotos cómo doblar el libreto y montar la caja.

**Versiones de prueba**
- En *Ajustes* se pueden recibir versiones de prueba (Windows) o abrir la web de pruebas.

**Corregido**
- El color de una forma guardada en un proyecto se comprueba antes de dibujarla.
- Con *Movimiento reducido* activado, algunos títulos salían mucho más pequeños de lo debido.

## 4.1.0 (27 de diciembre de 2026)

**Plantillas** (sólo en discos nuevos o al cambiar de plantilla; los proyectos guardados se ven igual)
- La contraportada se compone a su medida real: los dibujos llegan a los dos bordes y la letra se
  ajusta a su alto.
- Los títulos de canción largos ocupan dos líneas en lugar de cortarse. Si ni así caben, terminan
  en «…».
- Corregidos los estilos con textos difíciles de leer: unos cien de la biblioteca y ocho de
  plantillas concretas (*Golden era*, *Vaporwave*, *Tropical*…). Los colores que salen de la portada
  siguen la misma regla.
- Las plantillas de foto tienen un filtro más: «Muy clara».

## 4.0.2 (25 de diciembre de 2026)

**Windows**
- La barra de menús (*Archivo*, *Editar*…) queda oculta y aparece al pulsar Alt. Los atajos de teclado
  funcionan igual.
- *Buscar actualizaciones* está también en *Ajustes*.

## 4.0.1 (25 de diciembre de 2026)

**Textos**
- Revisión de todos los textos de la interfaz, los avisos y los manuales en castellano, inglés y
  valenciano, con los mismos términos en toda la aplicación ([guía](LANGUAGE-GUIDE.md)).
- Instrucciones de colocación de la hoja adhesiva con referencias fijas: cara imprimible, dorso,
  borde superior, borde inferior y borde de entrada.
- Los errores explican qué ha ocurrido y qué hacer, sin mensajes internos del sistema.
- **Corregido:** el asistente de pegatinas indicaba papel A4 en las hojas de tamaño Carta.
- **Corregido:** el aviso de impresión de la web pedía una sola cara también en los libretos que se
  imprimen a doble cara.
- **Corregido:** con la aplicación en inglés, algunos títulos del usuario podían aparecer modificados
  en la interfaz. Los diseños y los archivos no estaban afectados.
- **Corregido:** algunos textos del asistente aparecían en español con la aplicación en inglés o
  valenciano.

## 4.0.0 (25 de diciembre de 2026)

A partir de esta versión, el proyecto recibe correcciones y mantenimiento. Comprobaciones
realizadas y pendientes: [AUDIT-4.0.md](AUDIT-4.0.md).

**Grabar**
- «Sonido»: mide cada canción (sonoridad, pico real, rango de sonoridad, clipping y silencios) y
  permite normalizar, ecualizar, comprimir, limitar, fundir y recortar. La comparación con el
  original usa la misma sonoridad y los archivos no se modifican. Sin ajustes, el audio de CD
  se conserva sin cambios.
- Discos sin pausas entre canciones o con mezcla, reparto equilibrado, e imágenes BIN + CUE y
  WAV + CUE.
- **Arreglado:** «Grabar CD» en Windows no podía funcionar en las versiones 2.1 a 3.3: el
  programa que habla con la grabadora no arrancaba.

**Imprimir**
- **Arreglado:** en iPhone y iPad las impresiones salían encogidas y cortadas. Ahora se imprime
  un PDF exacto desde el menú del sistema.
- **Arreglado:** al imprimir desde la web en Chrome, Edge o Firefox se perdían los colores de
  fondo si no se marcaba a mano «Gráficos de fondo».
- **Arreglado:** en el iPhone, el asistente de pegatinas se salía por un lado.
- Corrección de escala por impresora, formatos de hoja propios, lista de hojas empezadas y un
  repaso antes de imprimir que distingue lo que impide imprimir de lo que solo conviene mirar.

**Diseñar**
- Grupos, recuadro de selección, copiar y pegar entre páginas y proyectos, agrandar y girar
  varias capas a la vez e imanes que buscan el mismo hueco.
- Retocar fotos (exposición, contraste, color, desenfoque, filtros) sin tocar la original.
- Colecciones de varios discos con el mismo diseño.
- Plantillas propias con todo el diseño, y paquetes para compartirlas.
- Ocho plantillas generativas (103 en total), y fondos de disco a juego con cada plantilla.
- Tus tipografías se guardan en el equipo y sirven en todos los proyectos.
- Vista 3D: caja negra con la lista por dentro, caja fina y todo junto.

**General**
- Toda la aplicación en castellano, inglés y valenciano.
- Guardado automático más fluido con fotos grandes, y arranque y cambio de plantilla más rápidos.
- Los proyectos se guardan en una sola operación: una interrupción no daña el archivo. Los cortados se reparan
  y los dañados se recuperan de la copia de la aplicación.
- La web funciona sin conexión desde la primera visita, también con las tipografías usadas.
- Teclado, lectores de pantalla, contraste alto y móviles tumbados o de 320 px.
- Más seguridad en el escritorio: ventanas aisladas y validación de las peticiones de la interfaz.
- Manuales nuevos en `docs/`.

## 3.3.0 (25 de diciembre de 2026)
- Instrucciones con fotos para colocar la hoja de pegatinas, con el diseño superpuesto.
- Ondas animadas en cinco temas, ilustraciones nuevas e interfaz del móvil rehecha.

## 3.2.0 (25 de diciembre de 2026)
- Encuadrar las fotos como en un editor, 15 diseños de portada, vista 3D rehecha y buscador de
  plantillas y estilos por color y ambiente.
- Los títulos largos se ajustan solos y la lista crece con pocas canciones.
- **Arreglado:** en Chrome y Edge, guardar un proyecto nuevo podía escribir encima del anterior.

## 3.1.0 (25 de diciembre de 2026)
- Portada y contraportada en una hoja, asistente de pegatinas con prueba de orientación y código en
  las hojas empezadas.

## 3.0.0 (24 de diciembre de 2026)
- Interfaz nueva: cuatro espacios, seis temas, Imprimir guiado y Grabar con reproductor.
- Sangrado en el libreto y la contraportada. Logotipo nuevo.

## 2.2.0 (24 de diciembre de 2026)
- 473 estilos nuevos y explorador de estilos.

## 2.1.0 (24 de diciembre de 2026)
- Editor libre con capas, proyectos recientes con versiones, tipografías propias, SVG, vista
  3D, libreto de 4 a 16 páginas, MusicBrainz y grabación directa en Windows.

## 2.0.0 (24 de diciembre de 2026)
- La aplicación pasa a llamarse Disc Studio. Idiomas, ajustes, colores de la portada, PNG y JPEG
  hasta 600 ppp, hoja de calibración y web instalable.

## 1.x (octubre a diciembre de 2026)
- CD Booklet Designer: plantillas, pegatinas, contraportada, listas de música y grabar a WAV. El
  detalle está en las [publicaciones de GitHub](https://github.com/lucasgomi/cd-booklet-designer/releases).
