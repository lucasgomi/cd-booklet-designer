# Auditoría artística de las plantillas de Disc Studio

## Resumen ejecutivo

- **Alcance:** 103 familias y sus 889 estilos, pintados con el motor de la aplicación y mirados uno a uno en hojas de contacto.
- **Resultado:** A: 0 · B: 13 · C: 68 · D: 22. Media de 57,7 sobre 100.
- **Ninguna familia llega a A.** Las mejores tienen una idea clara, pero todas fallan en alguna pieza o con textos largos.
- **El problema principal es de sistema:** 66 de las 103 familias toman la portada y el disco de 15 diseños comunes que no conocen su idea. El interior de Casete lleva una cinta; su portada, un gráfico de barras.
- **La cantidad es aparente:** 853 de los 889 estilos solo cambian color, letra, tamaño o espaciado. Solo cuatro cambian la distribución de forma clara.
- **Lo más genérico:** degradado, panel translúcido redondeado, estrellas y neón. Está en `lofi`, `pop-moderno`, `b-degradado`, `f-desenfoque`, `y2k`, `synthwave` y `radio-pop`.
- **Lo más valioso:** las generativas (`g-trama`, `g-moare`, `g-relieve`, `g-azulejo`), `rock-duro` y las tipográficas.
- **Segunda revisión:** los desacuerdos están al final, en [Revisión del agente principal](#revisión-del-agente-principal).
- **Propuesta:** pasar de 103 familias a 30, en tres fases, sin borrar nada de los proyectos existentes. Está en [TEMPLATE-CATALOG-PROPOSAL.md](TEMPLATE-CATALOG-PROPOSAL.md).

Es la foto del catálogo de la 4.0.2, antes de aplicar los cambios. Después hubo una revisión definitiva que dejó el catálogo en 35 plantillas: lo vigente está en `CHANGELOG.md` y `docs/plantillas.md`. La impresión en papel no se ha comprobado.

## Revisión auditada

- Revisión `99dc5b93a8dbbefb58b4bc16dd1c6b08c3ffa754`, rama `main`, versión web 4.0.2.
- `src/shared` se comparó con la web compilada que se pintó: eran idénticos.

## Metodología

1. Se cargó la web compilada en Chromium y se pintó con sus propias funciones de portada, interior, contraportada, lomo y disco.
2. Cada familia se probó con cuatro discos inventados: 14 pistas, 30 pistas con título y artista muy largos, EP de 5 y sencillo de una canción. Hay castellano, valenciano e inglés, colaboraciones y versiones.
3. Se pintó con foto y sin foto. Las fotos hacen de contenido del usuario; no se juzgan.
4. Se miró cada hoja y se anotaron ocho notas de 0 a 10 con su observación.
5. El total lo calcula un guion. Los datos están en [puntuaciones.json](docs/auditoria-plantillas/puntuaciones.json).
6. Se midieron los títulos que no caben y el cuerpo de letra más pequeño de las canciones.

| Criterio | Peso | Media |
|---|---|---|
| Identidad y dirección artística | 20 % | 5,9 |
| Composición | 15 % | 6,4 |
| Tipografía | 15 % | 6,3 |
| Adecuación discográfica | 15 % | 6,1 |
| Originalidad | 10 % | 4,4 |
| Coherencia entre piezas | 10 % | 5,2 |
| Adaptación a contenidos reales | 10 % | 5,3 |
| Color y texturas | 5 % | 5,9 |

Las clases son: A, 85–100; B, 70–84; C, 50–69; D, menos de 50. La clase coincide siempre con el rango.

La clase mide la calidad de hoy. El **destino** es otra decisión: qué hacer con la familia en el catálogo. Por eso no siempre coinciden:

- `cassette`, `header-list`, `terminal` y `x-constelacion` son C y se propone retirarlas: funcionan, pero no tienen una idea propia que justifique reconstruirlas.
- `alambrada`, `f-revista`, `lineup`, `x-led` y `urbano` son D y se funden: su concepto cabe en otra familia, aunque la ejecución no se aproveche.

## Alcance real

| Pieza | Qué se ha visto |
|---|---|
| Portada | 103 familias, con 2 discos |
| Interior | 103 familias, con 4 discos |
| Contraportada y lomos | 103 familias, 14 pistas |
| Disco | 103 familias, 117 mm con agujero de 15 mm |
| Estilos | Los 889, en portada e interior, a tamaño pequeño |
| Libreto de 8 páginas | 4 familias: `g-trama`, `jazz`, `rock-duro` y `f-mitad` |

No se han visto los estilos en contraportada ni en disco, ni los libretos de 4, 12 y 16 páginas. Los estilos se miraron en miniatura; 24 de los que fallaban se ampliaron.

## Las diez mejores

| Familia | Total | Motivo |
|---|---|---|
| [g-trama](docs/auditoria-plantillas/familias/g-trama.jpg) | 79,5 | Esfera de puntos negros sobre amarillo con aros rojos: tres tintas, aire de cartel serigrafiado y el disco mejor resuelto del catálogo. |
| [g-moare](docs/auditoria-plantillas/familias/g-moare.jpg) | 79,0 | Óptico en blanco y negro con franja lateral: rotundo, imprimible con una tinta y legible hasta con 30 pistas. |
| [g-relieve](docs/auditoria-plantillas/familias/g-relieve.jpg) | 76,5 | Curvas de nivel con sepia y Fraunces: parece un mapa impreso y las cuatro piezas son del mismo disco. |
| [g-azulejo](docs/auditoria-plantillas/familias/g-azulejo.jpg) | 75,5 | Loseta de arcos azul cobalto con Abril Fatface: fuerza, dos tintas y memoria de cerámica. |
| [b-duraciones](docs/auditoria-plantillas/familias/b-duraciones.jpg) | 73,5 | La barra que representa el disco es una idea con sentido musical y bien integrada bajo el título. |
| [rock-duro](docs/auditoria-plantillas/familias/rock-duro.jpg) | 73,0 | Estarcido hueso, cinta roja y negro: identidad inmediata y la misma voz en las cuatro piezas. |
| [b-suiza](docs/auditoria-plantillas/familias/b-suiza.jpg) | 72,5 | Retícula real: bloque de datos a la izquierda, lista en la columna derecha, filete y cifra a sangre. |
| [g-corrientes](docs/auditoria-plantillas/familias/g-corrientes.jpg) | 72,5 | Líneas que fluyen en tres colores sobre negro, con peso y movimiento; conjunto muy unido. |
| [g-vidriera](docs/auditoria-plantillas/familias/g-vidriera.jpg) | 71,5 | Celdas de color con plomo negro, banda lateral y serifa: ordenada y agradecida con cualquier número de canciones. |
| [x-gigante](docs/auditoria-plantillas/familias/x-gigante.jpg) | 71,0 | Naranja pleno con el título en vertical cortado por la hoja: la más decidida de las tipográficas. |

## Las diez peores

| Familia | Total | Motivo |
|---|---|---|
| [playlist](docs/auditoria-plantillas/familias/playlist.jpg) | 30,5 | Calco de la pantalla de un servicio de streaming: botón verde de reproducir, corazón, descarga y reloj. |
| [notes](docs/auditoria-plantillas/familias/notes.jpg) | 34,0 | Es una captura de una aplicación de notas, con botones, flecha de volver y cámara que no hacen nada en papel. |
| [lofi](docs/auditoria-plantillas/familias/lofi.jpg) | 34,0 | Es el ejemplo B: degradado morado y naranja, luna, estrellas y un panel translúcido redondeado que con 14 pistas queda medio vacío. |
| [b-degradado](docs/auditoria-plantillas/familias/b-degradado.jpg) | 35,5 | Degradado melocotón y azul con tarjeta de cristal: la plantilla genérica por definición. |
| [y2k](docs/auditoria-plantillas/familias/y2k.jpg) | 36,0 | Panel de cristal redondeado sobre degradado iridiscente, destellos en las esquinas y números en burbujas: interfaz, no disco. |
| [radio-pop](docs/auditoria-plantillas/familias/radio-pop.jpg) | 37,0 | Palmeras, sol a rayas, degradado y panel oscuro con fila resaltada en rosa: menú de videojuego, no contraportada. |
| [synthwave](docs/auditoria-plantillas/familias/synthwave.jpg) | 39,0 | Sol a rayas y rejilla de neón: el tópico exacto del género, sin aportación. |
| [pop3d](docs/auditoria-plantillas/familias/pop3d.jpg) | 41,5 | Rayos amarillos, título en relieve y tarjeta blanca redondeada con sombra: banner promocional. |
| [f-desenfoque](docs/auditoria-plantillas/familias/f-desenfoque.jpg) | 41,5 | Tarjeta redondeada translúcida sobre foto borrosa: pantalla de móvil. |
| [urbano](docs/auditoria-plantillas/familias/urbano.jpg) | 42,0 | Fondo negro violeta con puntos y destellos de cuatro puntas, letra con degradado cromado. |

## Análisis de las dos referencias

Las capturas del encargo corresponden, por su descripción, a `rock-duro` (A) y `lofi` (B).

![Referencias A y B](docs/auditoria-plantillas/comparativas/08-referencias-A-y-B.jpg)

### Ejemplo A: `rock-duro`, 73,0, clase B

- **Qué funciona:** letra estarcida, cinta roja y negro forman una idea que se reconoce en un segundo. El aspa tiene peso y dirección, y el texto se apoya en ella. La misma voz llega al interior, al lomo y al disco.
- **Por qué parece un disco:** los recursos vienen de un mundo físico (cinta, plantilla, desgaste) y tienen función: la cinta señala el título.
- **Qué falla:** la lista de 14 canciones ocupa un tercio de la contraportada y deja el resto vacío. Los rayones están repartidos al azar, sin zonas de desgaste. En listas largas corta títulos.
- **Decisión:** conservar y refinar. No es un modelo que copiar en las demás: su valor es que decide.

### Ejemplo B: `lofi`, 34,0, clase D

- **Qué falla:** degradado morado a naranja, luna, estrellas y panel translúcido redondeado. Son cuatro recursos de catálogo juntos y ninguno explica la música.
- **Composición:** el panel queda medio vacío. La luna es un punto suelto en la esquina. El pie blanco sobre naranja no se lee.
- **Coherencia:** la portada tiene una ventana, la única idea, y la contraportada la abandona. En el disco, el título pisa el marco de la ventana.
- **Decisión:** retirar. La ventana de noche puede volver como una escena ilustrada, sin panel ni degradado.

La diferencia no está en la técnica ni en el tema nocturno. A tiene una idea que ordena la hoja; B, un fondo con adornos y una caja encima.

## Problemas artísticos

### 1. La portada no pertenece a la plantilla

66 familias usan una portada común. Siete, por ejemplo, comparten las mismas barras; otras siete, el mismo marco con rombo; y siete más, la misma ficha con franja. Seis familias con foto tienen portada propia en el código, pero la composición es la misma en todas.

[Ver las portadas compartidas](docs/auditoria-plantillas/comparativas/05-portadas-compartidas.jpg) · [Ver las 103 portadas](docs/auditoria-plantillas/comparativas/01-todas-las-portadas.jpg)

### 2. Rasgos de contenido genérico

- **Degradado en lugar de idea:** `pop-moderno`, `b-degradado`, `lofi`, `y2k`, `lineup`, `f-desenfoque`.
- **Interfaz en lugar de disco:** `playlist` calca un reproductor, con botón y corazón; `notes`, una aplicación de notas; `c-bento`, un panel de tarjetas; `boarding`, una tarjeta de móvil.
- **Adornos sin función:** destellos en `urbano`, `y2k` y `trap-gotico`; corazones en `polaroid`; estrella y nota en `b-cuaderno`; rayos de icono en `heavy`.
- **Tópico literal:** sol a rayas, rejilla y palmeras para la electrónica; vinilos dibujados sobre un CD.

Ninguno de esos recursos está mal por sí mismo. `g-relieve` usa líneas repetidas y `flamenco`, lunares: allí construyen la hoja.

### 3. Un mismo panel en casi treinta contraportadas

La lista va dentro de una caja sobre el fondo. Con 14 pistas a dos columnas, la caja suele quedar vacía en su mitad inferior, y tapa la ilustración que debía verse.

[Ver los paneles repetidos](docs/auditoria-plantillas/comparativas/06-paneles-repetidos.jpg)

### 4. Textos impuestos

«para llorar en el coche» (`notes`), «Madrid» (`flyer-barrio`), «¡POW!» (`comic`), precios en euros en lugar de duraciones (`menu`), «CAJA SLIM» (`ticket`), un texto latino fijo (`ley-latina`) y «Archivado» (`b-archivo`). Son bromas del diseñador, no contenido del disco.

## Problemas de composición

- **Espacio mal repartido:** con 14 pistas a dos columnas, la lista acaba a media hoja en `two-columns`, `jazz`, `rock-duro`, `western`, `newspaper` y casi toda la serie Rock transgresivo.
- **Solapes:** la luna pisa el nombre en `luna-llena`; la tarjeta tapa la firma en `hiphop90`; el sello pisa el título en `b-archivo`.
- **Dibujo sin adaptar a la contraportada:** el motivo está hecho para 120 mm y la contraportada mide 138. Queda una franja vacía a la derecha en `g-trama`, `g-azulejo`, `g-relieve` y `c-franjas`; la guirnalda de `verbena` flota sin tocar los bordes; `naif` pierde el ladrillo de arriba y abajo.

[Ver los fallos de la contraportada](docs/auditoria-plantillas/comparativas/13-contraportada-sin-adaptar.jpg)

## Problemas tipográficos

- **Letra demasiado pequeña:** en el interior de 30 pistas, el cuerpo de las canciones baja de 6 pt en 50 familias y de 5 pt en 32. El mínimo medido es 3,41 pt.
- **Títulos largos microscópicos en portada:** `lofi`, `flamenco`, `jazz`, `carretera`, `indie` y la ficha común.
- **Texto del disco igual en todas:** blanco con contorno negro. Sobre fondos claros parece un rótulo de vídeo. [Ver los 103 discos](docs/auditoria-plantillas/comparativas/03-todos-los-discos.jpg)
- **Lomo único:** misma composición en las 103. La caligráfica de `coquette` y la fraktur de `trap-gotico`, en mayúsculas, no se leen. [Ver los 103 lomos](docs/auditoria-plantillas/comparativas/04-todos-los-lomos.jpg)
- **Letras que confunden:** en `x-pixel` la C parece una O y el 5 una S. En `synthwave` casi no hay espacio entre palabras.
- **Tildes y eñes perdidas de fábrica** en `ticket`, `terminal` y `gameboy`: «Años de papel» sale «ANOS DE PAPEL».
- **Mayúsculas impropias** en `coquette`: «La Casa De Los Vientos».

[Ver letra y textos ampliados](docs/auditoria-plantillas/comparativas/14-letra-y-textos.jpg)

## Problemas de adaptación

| Prueba | Familias que cortan títulos |
|---|---|
| EP de 5 pistas | 13 de 103 |
| 14 pistas, interior | 36 de 103 |
| 14 pistas, contraportada | 20 de 103 |
| 30 pistas, interior | 64 de 103 |

El corte es a ras, sin puntos suspensivos. La aplicación avisa y propone abreviar, pero la pieza impresa no lo indica.

- Con 30 pistas, la lista no cabe ni con el ajuste máximo en 8 familias: `b-editorial`, `brutalist`, `c-dinamico`, `c-franjas`, `f-ventana`, `x-carta`, `x-constelacion`, `y2k`.
- `g-moare`, `g-vidriera`, `x-salidas`, `x-nutricion`, `x-onda` son las que mejor aguantan.
- `lineup` tolera listas largas porque es un párrafo, pero deja estrellas huérfanas.

[Ver el contenido largo](docs/auditoria-plantillas/comparativas/12-contenido-largo.jpg)

**Sin foto**, las familias fotográficas enseñan un gris a rayas o un degradado que parece un error de carga. [Comparar con foto y sin foto](docs/auditoria-plantillas/comparativas/07-con-foto-y-sin-foto.jpg)

## Variantes de estilo

- 376 estilos son propios de su plantilla y 513 vienen de la biblioteca común. De estos, 151 cambian también la letra.
- 853 solo tocan color, letra, tamaño o espaciado. De los 36 restantes, la mayoría cambia un filtro, una opacidad o un separador.
- Cambian de verdad la distribución: `c-dinamico` «Tarjeta» y «Tiras», `f-mitad` «Arriba» y `x-gigante` «Azul».
- En las seis familias con foto y portada propia, cambiar de estilo casi no altera la portada.
- Los estilos de la biblioteca reparten colores sin saber qué es cada cosa: la luna sale verde y la carretera, naranja.

Ejemplos entre los 24 estilos ampliados:

- **Título o artista ilegible:** `luna-llena` «Pistacho» y «Bosque de noche · Editorial», `alambrada` «Chocolate · Editorial» y «Cianotipo · Editorial», `carretera` «Tropical», `pop3d` «Algodón».
- **Lista ilegible:** `pop-moderno` «Cartel suizo» y «Vinilo gastado», `c-bento` «Sepia · Editorial» y «Primarios», `f-revista` «Niebla» y «Limonada», `gameboy` «Mostaza».
- **La foto desaparece:** `f-duotono` «Noche roja» y «Chocolate». En la hoja de estilos también pasa en «Vino · Elegante» y «Neón rosa · Tecno».

[Ver los estilos que fallan](docs/auditoria-plantillas/comparativas/09-estilos-fallidos.jpg)

## Coherencia entre piezas

Es el segundo criterio más bajo, después de la originalidad: 5,2 de media. Con 8 o más solo están `g-trama`, `g-moare`, `g-relieve`, `g-azulejo`, `g-corrientes`, `g-vidriera`, `b-ficha`, `flamenco`, `f-sangre`, `g-ciudad`, `g-espiro`, `c-dinamico`. En las demás se pierde parte de la idea entre una pieza y otra.

En el **libreto de varias páginas**, la plantilla solo diseña la portada y la lista. En uno de 8 páginas salen seis en blanco. [Ver el libreto](docs/auditoria-plantillas/comparativas/10-libreto-8-paginas.jpg)

## Soporte físico

Lo que se deduce del dibujo, sin haber impreso:

- **Medidas:** se han respetado 120 × 120 mm, 151 × 118 mm con lomos de 6,5 mm y 117 mm de disco.
- **Agujero del disco:** se aprovecha en `carretera`, `g-moare` y `rock-duro`. En `x-anillos`, los anillos no son concéntricos con él; en `lofi` y `luna-llena`, choca con la luna o la ventana.
- **Riesgo de impresión:** trazos y letras finas de `artdeco`, oro que saldrá mostaza en `gold-record`, tramas finas de `g-moare`, fondos negros con texto gris en `terminal` y `x-led`.
- **Lectura a distancia de caja:** listas de menos de 6 pt no son cómodas.

## Corrientes gráficas y carencias

- **Bien cubiertas:** tipografía suiza, geometría óptica, papelería.
- **Tratadas como tópico:** heavy, electrónica, urbano, oeste, años ochenta.
- **Mal cubiertas:** ilustración, retrato, fotografía a dos tintas en todas las piezas, música clásica con obras y movimientos, electrónica sobria.
- **Demasiado repetidas:** marco centrado con serifa (seis o siete familias), papel pegado (siete), círculo (cinco), impreso de oficina (siete).

[Ver las redundancias](docs/auditoria-plantillas/comparativas/11-redundancias.jpg)

## Compatibilidad con proyectos existentes

Un proyecto guarda el identificador de la plantilla y sus valores, no el dibujo. El dibujo sale del código cada vez que se abre.

- **Cambiar una plantilla cambia los discos ya hechos.** Afecta a su código, a sus valores de fábrica y a las portadas y discos comunes.
- **Borrar una plantilla cambia el diseño del proyecto.** Se probó con los cuatro proyectos de `test/fixtures` (1.8.0, 2.0.0, 3.0.0 y 3.3.0), leídos con la función real y un identificador inexistente. Los cuatro se abren, pero pasan a `header-list` y pierden los valores de estilo de la plantilla borrada.
- La aplicación avisa y guarda el original como versión, según el código. Ese aviso no se ha probado en pantalla.
- Los diseños propios o compartidos que usan una plantilla desconocida se rechazan.
- `header-list` es además la plantilla de sustitución: no se puede retirar sin elegir otra.

La estrategia está en la propuesta de catálogo.

## Fallos técnicos vistos

No se han corregido.

1. **Contraportada:** `f-galeria` corta la última canción por abajo con 14 pistas. El ajuste se mide en el interior de 120 mm y se aplica a una hoja de 118.
2. **Contraportada:** motivos dibujados para 120 mm que no llegan a 138 en `g-trama`, `g-azulejo`, `g-relieve`, `c-franjas` y `verbena`; tramo negro vacío en `c-contactos`.
3. **Duotono:** cuando la tinta oscura del estilo es más clara que la otra, la foto desaparece.
4. **Estilos de la biblioteca** con texto ilegible, a pesar de la comprobación de contraste.
5. **Letras recortadas:** `c-recortes` y `fanzine` parten palabras («Viento / s»).
6. **Concordancia:** «1 PISTAS», «1 temas», «1 TRACKS» con una sola canción.
7. **Rayado:** `b-cuaderno` y `setlist` no hacen coincidir líneas y filas; con 30 pistas las líneas tachan el texto.
8. **`x-reloj`:** con una sola canción el anillo no se dibuja.
9. **`x-prospecto`:** une título y recuento («La Casa de los Vientos 14 pistas»).
10. **`alambrada`:** no usa la foto del proyecto. Su fondo es siempre un dibujo.

## Limitaciones

- No se ha impreso nada: color, tramas y tamaños mínimos quedan por comprobar en papel.
- Solo se ha pintado en Chromium, sin Firefox, Safari ni la aplicación de escritorio.
- Las notas son el juicio de un solo revisor. Los totales sirven para ordenar; una diferencia de dos o tres puntos no es concluyente.
- No se han consultado referencias externas. Las menciones a movimientos gráficos son de conocimiento general.
- Se usó una foto principal, una flor oscura con sujeto centrado. Con otras fotos cambiarían la lectura y el encuadre.
- El recuento de títulos cortados mide las canciones, no los títulos de portada.
- Fotos de prueba: flor (Flickr, vultilion) y templo (Flickr, danielbuechele), CC BY 2.0, de los datos de ejemplo de scikit-learn; café (Rachel Michetti) y cámara (Lav Varshney), CC0, de los de scikit-image. No forman parte de la aplicación.

## Inventario y evidencias

- [Inventario de las 103 familias](docs/auditoria-plantillas/inventario.md): estilo, variantes, letras, colores, estructura, dependencias y parecidos.
- [Índice de evidencias](docs/auditoria-plantillas/README.md): hojas por familia, estilos y comparativas.

## Puntuaciones

Nota de cada criterio, en este orden: **Id** identidad, **Co** composición, **Ti** tipografía, **Di** adecuación discográfica, **Or** originalidad, **Ch** coherencia, **Ad** adaptación, **Cl** color.

| Familia | Id Co Ti Di Or Ch Ad Cl | Total | |
|---|---|---|---|
| [g-trama](docs/auditoria-plantillas/familias/g-trama.jpg) | 8 8 8 8 7 9 7 9 | 79,5 | B |
| [g-moare](docs/auditoria-plantillas/familias/g-moare.jpg) | 8 8 8 8 6 9 8 8 | 79,0 | B |
| [g-relieve](docs/auditoria-plantillas/familias/g-relieve.jpg) | 8 7 8 8 6 9 7 8 | 76,5 | B |
| [g-azulejo](docs/auditoria-plantillas/familias/g-azulejo.jpg) | 8 7 8 8 6 8 7 8 | 75,5 | B |
| [b-duraciones](docs/auditoria-plantillas/familias/b-duraciones.jpg) | 7 8 8 8 6 7 7 7 | 73,5 | B |
| [rock-duro](docs/auditoria-plantillas/familias/rock-duro.jpg) | 8 7 8 8 6 7 6 7 | 73,0 | B |
| [b-suiza](docs/auditoria-plantillas/familias/b-suiza.jpg) | 7 8 8 8 5 7 7 7 | 72,5 | B |
| [g-corrientes](docs/auditoria-plantillas/familias/g-corrientes.jpg) | 7 8 7 8 6 9 5 8 | 72,5 | B |
| [g-vidriera](docs/auditoria-plantillas/familias/g-vidriera.jpg) | 7 8 7 7 5 8 8 7 | 71,5 | B |
| [x-gigante](docs/auditoria-plantillas/familias/x-gigante.jpg) | 8 7 7 8 7 5 6 8 | 71,0 | B |
| [b-numeros](docs/auditoria-plantillas/familias/b-numeros.jpg) | 7 8 8 8 5 5 7 7 | 70,5 | B |
| [b-editorial](docs/auditoria-plantillas/familias/b-editorial.jpg) | 7 8 8 8 5 6 6 6 | 70,0 | B |
| [book-index](docs/auditoria-plantillas/familias/book-index.jpg) | 7 7 8 7 6 7 7 6 | 70,0 | B |
| [x-salidas](docs/auditoria-plantillas/familias/x-salidas.jpg) | 7 8 8 6 6 4 8 7 | 68,5 | C |
| [b-ficha](docs/auditoria-plantillas/familias/b-ficha.jpg) | 7 7 7 7 5 8 6 7 | 68,0 | C |
| [flamenco](docs/auditoria-plantillas/familias/flamenco.jpg) | 7 7 7 7 6 8 5 7 | 68,0 | C |
| [x-metro](docs/auditoria-plantillas/familias/x-metro.jpg) | 7 8 8 7 5 4 7 7 | 68,0 | C |
| [x-anillos](docs/auditoria-plantillas/familias/x-anillos.jpg) | 7 8 7 7 5 7 5 7 | 67,5 | C |
| [brutalist](docs/auditoria-plantillas/familias/brutalist.jpg) | 7 7 8 7 6 5 5 7 | 66,5 | C |
| [x-reloj](docs/auditoria-plantillas/familias/x-reloj.jpg) | 7 8 7 7 7 4 5 7 | 66,5 | C |
| [bolero](docs/auditoria-plantillas/familias/bolero.jpg) | 7 7 7 7 5 7 5 7 | 66,0 | C |
| [jazz](docs/auditoria-plantillas/familias/jazz.jpg) | 7 7 7 7 5 7 5 7 | 66,0 | C |
| [f-mitad](docs/auditoria-plantillas/familias/f-mitad.jpg) | 6 8 8 8 4 6 4 7 | 65,5 | C |
| [ley-latina](docs/auditoria-plantillas/familias/ley-latina.jpg) | 7 7 7 7 7 5 5 6 | 65,5 | C |
| [c-contactos](docs/auditoria-plantillas/familias/c-contactos.jpg) | 7 7 7 7 6 3 7 7 | 65,0 | C |
| [f-sangre](docs/auditoria-plantillas/familias/f-sangre.jpg) | 6 7 7 8 3 8 6 6 | 65,0 | C |
| [b-archivo](docs/auditoria-plantillas/familias/b-archivo.jpg) | 7 7 7 7 5 5 6 6 | 64,5 | C |
| [g-ciudad](docs/auditoria-plantillas/familias/g-ciudad.jpg) | 6 7 6 7 5 8 6 7 | 64,5 | C |
| [x-nutricion](docs/auditoria-plantillas/familias/x-nutricion.jpg) | 6 8 8 5 5 5 8 6 | 64,5 | C |
| [f-trama](docs/auditoria-plantillas/familias/f-trama.jpg) | 7 7 7 7 6 3 6 7 | 64,0 | C |
| [g-espiro](docs/auditoria-plantillas/familias/g-espiro.jpg) | 6 7 6 7 5 8 6 6 | 64,0 | C |
| [arbol-rojo](docs/auditoria-plantillas/familias/arbol-rojo.jpg) | 7 7 6 7 5 7 4 7 | 63,5 | C |
| [artdeco](docs/auditoria-plantillas/familias/artdeco.jpg) | 7 7 6 7 4 7 5 7 | 63,5 | C |
| [setlist](docs/auditoria-plantillas/familias/setlist.jpg) | 7 7 7 7 5 6 4 6 | 63,5 | C |
| [f-duotono](docs/auditoria-plantillas/familias/f-duotono.jpg) | 7 7 6 7 6 3 6 7 | 62,5 | C |
| [b-bloque](docs/auditoria-plantillas/familias/b-bloque.jpg) | 6 7 7 7 4 5 6 7 | 62,0 | C |
| [f-circulo](docs/auditoria-plantillas/familias/f-circulo.jpg) | 6 7 6 7 4 7 6 6 | 62,0 | C |
| [x-onda](docs/auditoria-plantillas/familias/x-onda.jpg) | 6 7 7 6 4 5 8 6 | 62,0 | C |
| [clasica](docs/auditoria-plantillas/familias/clasica.jpg) | 6 7 7 7 4 6 5 6 | 61,5 | C |
| [bauhaus](docs/auditoria-plantillas/familias/bauhaus.jpg) | 6 7 7 7 5 4 5 6 | 60,5 | C |
| [c-dinamico](docs/auditoria-plantillas/familias/c-dinamico.jpg) | 6 6 6 7 4 8 5 6 | 60,5 | C |
| [carretera](docs/auditoria-plantillas/familias/carretera.jpg) | 6 7 6 6 5 7 5 6 | 60,5 | C |
| [menu](docs/auditoria-plantillas/familias/menu.jpg) | 6 7 7 5 5 5 7 6 | 60,5 | C |
| [trap-gotico](docs/auditoria-plantillas/familias/trap-gotico.jpg) | 7 6 6 7 5 6 4 6 | 60,5 | C |
| [x-prospecto](docs/auditoria-plantillas/familias/x-prospecto.jpg) | 6 7 7 5 6 5 6 6 | 60,5 | C |
| [flyer-barrio](docs/auditoria-plantillas/familias/flyer-barrio.jpg) | 7 6 6 7 6 4 4 7 | 60,0 | C |
| [indie](docs/auditoria-plantillas/familias/indie.jpg) | 6 7 6 7 4 7 4 6 | 60,0 | C |
| [western](docs/auditoria-plantillas/familias/western.jpg) | 6 6 7 7 4 6 5 6 | 60,0 | C |
| [b-blanco](docs/auditoria-plantillas/familias/b-blanco.jpg) | 5 7 7 7 3 5 7 6 | 59,5 | C |
| [c-recortes](docs/auditoria-plantillas/familias/c-recortes.jpg) | 7 7 6 7 5 3 4 7 | 59,5 | C |
| [f-ventana](docs/auditoria-plantillas/familias/f-ventana.jpg) | 5 7 7 7 4 5 6 6 | 59,5 | C |
| [hiphop90](docs/auditoria-plantillas/familias/hiphop90.jpg) | 6 6 6 7 5 6 4 7 | 59,0 | C |
| [ticket](docs/auditoria-plantillas/familias/ticket.jpg) | 7 6 7 5 5 5 5 6 | 59,0 | C |
| [verbena](docs/auditoria-plantillas/familias/verbena.jpg) | 6 6 6 6 5 7 5 6 | 59,0 | C |
| [x-carta](docs/auditoria-plantillas/familias/x-carta.jpg) | 6 7 7 6 4 5 5 6 | 59,0 | C |
| [coquette](docs/auditoria-plantillas/familias/coquette.jpg) | 7 6 5 6 5 6 4 6 | 57,5 | C |
| [vinyl](docs/auditoria-plantillas/familias/vinyl.jpg) | 6 6 7 6 4 5 5 6 | 57,5 | C |
| [b-centrada](docs/auditoria-plantillas/familias/b-centrada.jpg) | 5 7 6 7 3 6 5 6 | 57,0 | C |
| [fanzine](docs/auditoria-plantillas/familias/fanzine.jpg) | 7 6 6 6 6 4 3 6 | 57,0 | C |
| [movida](docs/auditoria-plantillas/familias/movida.jpg) | 6 6 5 6 5 7 4 7 | 57,0 | C |
| [c-franjas](docs/auditoria-plantillas/familias/c-franjas.jpg) | 5 7 7 7 4 4 4 6 | 56,5 | C |
| [gold-record](docs/auditoria-plantillas/familias/gold-record.jpg) | 6 6 6 6 4 6 5 5 | 56,5 | C |
| [naif](docs/auditoria-plantillas/familias/naif.jpg) | 6 5 5 6 6 7 4 7 | 56,5 | C |
| [x-barras](docs/auditoria-plantillas/familias/x-barras.jpg) | 5 7 7 6 4 3 6 6 | 56,0 | C |
| [acid](docs/auditoria-plantillas/familias/acid.jpg) | 6 5 6 6 5 6 4 6 | 55,5 | C |
| [hongo](docs/auditoria-plantillas/familias/hongo.jpg) | 5 6 6 6 4 7 5 5 | 55,5 | C |
| [comic](docs/auditoria-plantillas/familias/comic.jpg) | 6 6 6 6 5 3 5 6 | 55,0 | C |
| [newspaper](docs/auditoria-plantillas/familias/newspaper.jpg) | 7 6 6 6 5 3 3 6 | 55,0 | C |
| [c-polaroids](docs/auditoria-plantillas/familias/c-polaroids.jpg) | 6 6 5 6 4 4 6 6 | 54,5 | C |
| [two-columns](docs/auditoria-plantillas/familias/two-columns.jpg) | 5 6 7 7 3 5 4 5 | 54,5 | C |
| [postcard](docs/auditoria-plantillas/familias/postcard.jpg) | 7 6 4 6 5 5 3 6 | 54,0 | C |
| [polaroid](docs/auditoria-plantillas/familias/polaroid.jpg) | 6 6 5 6 4 5 4 6 | 53,5 | C |
| [cassette](docs/auditoria-plantillas/familias/cassette.jpg) | 6 6 5 6 4 3 5 6 | 52,5 | C |
| [f-galeria](docs/auditoria-plantillas/familias/f-galeria.jpg) | 6 6 6 5 5 3 4 6 | 52,5 | C |
| [f-pelicula](docs/auditoria-plantillas/familias/f-pelicula.jpg) | 5 6 6 6 3 4 6 5 | 52,5 | C |
| [b-cuaderno](docs/auditoria-plantillas/familias/b-cuaderno.jpg) | 6 5 6 6 4 3 5 5 | 52,0 | C |
| [header-list](docs/auditoria-plantillas/familias/header-list.jpg) | 4 6 6 5 3 5 7 5 | 51,0 | C |
| [heavy](docs/auditoria-plantillas/familias/heavy.jpg) | 5 4 6 6 3 6 6 4 | 51,0 | C |
| [luna-llena](docs/auditoria-plantillas/familias/luna-llena.jpg) | 5 5 5 6 4 6 4 5 | 50,5 | C |
| [terminal](docs/auditoria-plantillas/familias/terminal.jpg) | 6 5 6 5 3 4 5 5 | 50,5 | C |
| [x-constelacion](docs/auditoria-plantillas/familias/x-constelacion.jpg) | 5 6 6 6 4 3 4 5 | 50,5 | C |
| [x-ecualizador](docs/auditoria-plantillas/familias/x-ecualizador.jpg) | 4 6 6 4 3 5 7 5 | 49,5 | D |
| [alambrada](docs/auditoria-plantillas/familias/alambrada.jpg) | 5 5 4 6 4 6 4 5 | 49,0 | D |
| [f-revista](docs/auditoria-plantillas/familias/f-revista.jpg) | 5 5 5 6 4 5 4 4 | 49,0 | D |
| [boarding](docs/auditoria-plantillas/familias/boarding.jpg) | 5 6 6 5 3 3 5 4 | 48,5 | D |
| [collage-ls](docs/auditoria-plantillas/familias/collage-ls.jpg) | 5 6 6 5 3 3 4 6 | 48,5 | D |
| [gameboy](docs/auditoria-plantillas/familias/gameboy.jpg) | 6 6 5 5 4 2 3 5 | 47,5 | D |
| [lineup](docs/auditoria-plantillas/familias/lineup.jpg) | 4 5 6 6 3 3 6 3 | 47,0 | D |
| [x-pixel](docs/auditoria-plantillas/familias/x-pixel.jpg) | 5 6 4 5 5 2 5 5 | 47,0 | D |
| [rave](docs/auditoria-plantillas/familias/rave.jpg) | 4 4 5 5 3 6 5 5 | 45,5 | D |
| [x-led](docs/auditoria-plantillas/familias/x-led.jpg) | 5 6 4 4 4 3 5 5 | 45,5 | D |
| [pop-moderno](docs/auditoria-plantillas/familias/pop-moderno.jpg) | 3 5 6 4 2 5 5 4 | 42,5 | D |
| [c-bento](docs/auditoria-plantillas/familias/c-bento.jpg) | 3 6 6 3 2 3 6 5 | 42,0 | D |
| [urbano](docs/auditoria-plantillas/familias/urbano.jpg) | 3 5 5 4 2 5 6 4 | 42,0 | D |
| [f-desenfoque](docs/auditoria-plantillas/familias/f-desenfoque.jpg) | 3 5 6 4 1 4 6 4 | 41,5 | D |
| [pop3d](docs/auditoria-plantillas/familias/pop3d.jpg) | 4 5 5 4 3 3 4 5 | 41,5 | D |
| [synthwave](docs/auditoria-plantillas/familias/synthwave.jpg) | 4 5 4 4 2 3 4 5 | 39,0 | D |
| [radio-pop](docs/auditoria-plantillas/familias/radio-pop.jpg) | 4 4 5 3 2 3 4 4 | 37,0 | D |
| [y2k](docs/auditoria-plantillas/familias/y2k.jpg) | 4 4 4 4 3 2 3 4 | 36,0 | D |
| [b-degradado](docs/auditoria-plantillas/familias/b-degradado.jpg) | 2 5 5 4 1 2 6 3 | 35,5 | D |
| [lofi](docs/auditoria-plantillas/familias/lofi.jpg) | 3 4 4 3 2 5 3 3 | 34,0 | D |
| [notes](docs/auditoria-plantillas/familias/notes.jpg) | 3 5 4 2 3 1 6 3 | 34,0 | D |
| [playlist](docs/auditoria-plantillas/familias/playlist.jpg) | 2 5 4 1 1 3 6 3 | 30,5 | D |

## Resultados por familia

El enlace abre su hoja: portada, interior, contraportada, disco y pruebas de contenido. «Mejora» dice qué haría falta para arreglar la plantilla; el destino es la decisión de catálogo, y es el que vale si no coinciden.

### Clásicas

6 familias. Media: 54,2.

**[header-list](docs/auditoria-plantillas/familias/header-list.jpg) · Cabecera + lista** · 51,0 · C · retirar

Filas en píldoras alternas y barra coral vertical: tabla de aplicación, no contraportada. El nombre cae sobre el centro de la foto y pierde lectura; con textos largos la línea de datos queda microscópica. Sin foto es una banda azul plana. *Mejora:* Quitar píldoras y barra; lista con filetes o sin fondo, y zona de texto separada de la foto.

**[ticket](docs/auditoria-plantillas/familias/ticket.jpg) · Ticket** · 59,0 · C · fundir → Albarán

Parodia de tique bien resuelta en el interior (guiones, puntos guía, código de barras). La portada es una ficha azul vacía que no habla de tiques, y dos tercios del ancho de la contraportada son fondo liso. Quita tildes y eñes: «ANOS DE PAPEL». *Mejora:* Portada y disco propios (tique ampliado, corte dentado); conservar tildes y eñes; tique más ancho.

**[two-columns](docs/auditoria-plantillas/familias/two-columns.jpg) · Dos columnas** · 54,5 · C · fundir → Editorial

Cabecera serif con filete, correcta y discográfica. Con 14 pistas ya corta títulos a ras y la mitad inferior queda vacía con un filete central huérfano; sin foto, la portada es un degradado marrón que parece un hueco. *Mejora:* Fundir con Editorial en una sola familia de texto; filas de dos líneas en vez de corte.

**[setlist](docs/auditoria-plantillas/familias/setlist.jpg) · Setlist** · 63,5 · C · fundir → Papel de trabajo

Hoja pegada con cinta: idea clara, condensada negra y duraciones a máquina con contraste. Con 30 pistas las líneas del cuaderno tachan los títulos y las filas se pisan. La portada (manchas rojas y rayones) no comparte el papel. *Mejora:* Dos columnas o quitar el rayado en listas largas; portada con el mismo papel y cinta.

**[lineup](docs/auditoria-plantillas/familias/lineup.jpg) · Cartel** · 47,0 · D · fundir → Cartel de imprenta

El párrafo centrado de cartel funciona, pero el fondo es el degradado naranja-morado genérico y hay estrellas huérfanas al empezar línea. Portada naranja y marrón, interior degradado y disco crema: tres proyectos distintos. *Mejora:* Cartel de verdad: jerarquía de cabezas de cartel y tintas planas; separadores que no abran línea.

**[terminal](docs/auditoria-plantillas/familias/terminal.jpg) · Terminal** · 50,5 · C · retirar

Fósforo verde legible con guiño .FLAC, pero es el tópico literal. La portada y el disco son barras redondeadas verdes, sin relación con una terminal. Quita tildes y eñes («ANOS»); duraciones verde oscuro sobre negro casi invisibles al imprimir. *Mejora:* Rehacer portada en la misma pantalla; subir contraste de duraciones; respetar tildes y eñes.

### White girl music

6 familias. Media: 47,2.

**[notes](docs/auditoria-plantillas/familias/notes.jpg) · Notas del móvil** · 34,0 · D · retirar

Es una captura de una aplicación de notas, con botones, flecha de volver y cámara que no hacen nada en papel. Añade por defecto «para llorar en el coche» al título del usuario. La portada con bandas negra y mostaza no tiene relación alguna. *Mejora:* Retirar.

**[coquette](docs/auditoria-plantillas/familias/coquette.jpg) · Coquette** · 57,5 · C · reserva

Conjunto rosa coherente, con puntilla y lazo reconocibles. La lista en cursiva fina de unos 6 pt con romanos rosas casi no se lee; el lazo tapa el título y el lomo en letra caligráfica en mayúsculas es ilegible. *Mejora:* Subir cuerpo de lista, bajar el título, lomo en la romana y puntilla que cierre en los 118 mm.

**[acid](docs/auditoria-plantillas/familias/acid.jpg) · Verde ácido** · 55,5 · C · fundir → Tipo gigante

Gesto de un solo color y Arial estrechada, tomado de una tendencia pop muy fechada. La portada pierde la minúscula y el estrechado del interior; con 30 pistas la lista baja a letra diminuta con media hoja vacía; el título centrado convive con una lista a la izquierda. *Mejora:* Si se conserva, un sistema propio: color plano elegible, minúscula en todas las piezas y lista a tamaño digno.

**[book-index](docs/auditoria-plantillas/familias/book-index.jpg) · Índice** · 70,0 · B · refinar → Novela

Índice de novela creíble: cursiva, romanos en granate, puntos guía y «fin». Aguanta 30 pistas sin cortar títulos. Papel gris en el interior y crema en portada y lomos: dos papeles; los números elzevirianos grises quedan flojos y el disco lleva letra blanca con contorno. *Mejora:* Unificar el papel, subir contraste de duraciones y diseñar portada como cubierta de novela.

**[playlist](docs/auditoria-plantillas/familias/playlist.jpg) · Playlist** · 30,5 · D · retirar

Calco de la pantalla de un servicio de streaming: botón verde de reproducir, corazón, descarga y reloj. Elementos inertes en papel e identidad visual ajena reconocible. *Mejora:* Retirar.

**[y2k](docs/auditoria-plantillas/familias/y2k.jpg) · Y2K holográfico** · 36,0 · D · sustituir → Etiqueta blanca (nueva)

Panel de cristal redondeado sobre degradado iridiscente, destellos en las esquinas y números en burbujas: interfaz, no disco. La portada de arcos rosas es de otra familia. Con 30 pistas la letra es ilegible con el panel medio vacío y corta un título incluso con cinco. *Mejora:* Reconstruir desde el diseño gráfico del cambio de siglo (tecno, cromo, tipografía técnica) o retirar.

### Objetos

4 familias. Media: 55,0.

**[vinyl](docs/auditoria-plantillas/familias/vinyl.jpg) · Vinilo** · 57,5 · C · fundir → Esfera

Funda y vinilo dibujados con limpieza y lista en Cara A / Cara B, bien jerarquizada. Es un vinilo dibujado en un CD; la galleta corta el título («A CASA DE») y con una pista hay una Cara B vacía. Sin foto, degradados. *Mejora:* Que el objeto pase al disco (surcos reales) y no a la contraportada; galleta que no corte el texto.

**[cassette](docs/auditoria-plantillas/familias/cassette.jpg) · Casete** · 52,5 · C · retirar

La cinta con etiqueta es simpática y reconocible. La portada (barras de colores) y el disco no tienen nada que ver con ella; la etiqueta corta el título largo sin aviso y ocupa casi media contraportada. *Mejora:* Pasar la cinta o su etiqueta J-card a la portada; retirar las barras.

**[polaroid](docs/auditoria-plantillas/familias/polaroid.jpg) · Polaroid** · 53,5 · C · fundir → Papel de trabajo

Álbum de recortes agradable con foto. Corazones y destellos sueltos de relleno; corta un título con 14 pistas y con cinco; el pie de la foto se corta. Sin foto queda un degradado rosa y azul vacío. *Mejora:* Fundir con las demás familias de instantáneas en una sola, sin garabatos y con filas que no corten.

### Estéticas

12 familias. Media: 54,0.

**[fanzine](docs/auditoria-plantillas/familias/fanzine.jpg) · Fanzine** · 57,0 · C · fundir → Fotocopia

Las letras recortadas tienen gracia, pero parten palabras a mitad («del B / arrio») y la portada usa una sans corriente sobre manchas rosas, justo lo contrario de una fotocopia. Corta tres títulos de 14 y uno de cinco. Celo, estrella y aspa colocados de relleno. *Mejora:* Fotocopia real en portada y disco, recortes por palabra y no por letra, filas de dos líneas.

**[brutalist](docs/auditoria-plantillas/familias/brutalist.jpg) · Brutalista** · 66,5 · C · reconstruir → Albarán

La contraportada es de las más sólidas: retícula gruesa, título Archivo Black y casilla naranja con la cifra. La portada es una ficha pálida de línea fina, sin nada de esa fuerza. Con 30 pistas la letra baja a unos 4 pt con un tercio de la hoja libre. *Mejora:* Portada con la misma retícula gruesa; recuperar cuerpo en listas largas; cerrar celdas vacías.

**[artdeco](docs/auditoria-plantillas/familias/artdeco.jpg) · Art déco** · 63,5 · C · fundir → Orquesta

Oro sobre negro con abanico y marco escalonado, sistema consistente. Poiret One es muy fina y el pie dorado oscuro desaparece; corta títulos y los números diminutos sufrirán en impresión. La portada pierde el abanico, que es la idea. *Mejora:* Llevar el abanico a portada y disco, engrosar trazos y subir contraste del pie.

**[synthwave](docs/auditoria-plantillas/familias/synthwave.jpg) · Synthwave** · 39,0 · D · sustituir → Etiqueta blanca (nueva)

Sol a rayas y rejilla de neón: el tópico exacto del género, sin aportación. La lista va en un panel oscuro translúcido con borde de neón y monoespaciada diminuta. Los espacios entre palabras casi desaparecen («LACASADELOS VIENTOS») y la portada son arcos rosas sin sol ni rejilla. *Mejora:* Retirar; la electrónica necesita otra dirección.

**[bauhaus](docs/auditoria-plantillas/familias/bauhaus.jpg) · Bauhaus** · 60,5 · C · fundir → Bloques

Composición de círculo, cuarto y triángulo con peso real sobre un filete negro; minúsculas coherentes. La portada cambia de lenguaje: mosaico ocre sin rojo ni azul y título con mayúsculas. Los símbolos por pista son adorno y con cinco pistas corta un título. *Mejora:* Portada con la composición del interior y tres primarios; símbolos con función (caras, bloques) o fuera.

**[newspaper](docs/auditoria-plantillas/familias/newspaper.jpg) · Periódico** · 55,0 · C · reserva

Cabecera y titular verosímiles con foto en blanco y negro. Tres columnas fijas cortan muchos títulos de 30 y uno de cinco; el titular largo se vuelve microscópico; «Edición Nº» queda vacío. La portada no es un periódico, sino una foto en color con Montserrat. *Mejora:* La portada debe ser la primera plana; una o dos columnas según contenido.

**[boarding](docs/auditoria-plantillas/familias/boarding.jpg) · Tarjeta de embarque** · 48,5 · D · retirar

Tarjeta de embarque ordenada, pero es una broma manida y su acabado (tarjeta blanca flotante, esquinas redondas, sombra) es de aplicación de viajes. La portada es la ficha genérica con banda roja y el disco no guarda relación. *Mejora:* Retirar.

**[gameboy](docs/auditoria-plantillas/familias/gameboy.jpg) · 8 bits** · 47,5 · D · retirar

Marco pixelado y verde de cristal líquido conseguidos. La portada, un mosaico de cuadros verdes, y el disco no son de píxeles. Quita tildes y eñes («ANOS»), corta títulos incluso con cinco pistas y el contraste verde sobre verde es bajo para imprimir. *Mejora:* Retirar o rehacer como sistema de píxel en todas las piezas, con tildes y eñes.

**[postcard](docs/auditoria-plantillas/familias/postcard.jpg) · Postal** · 54,0 · C · reserva

Letras rellenas de foto y dorso con sello: concepto completo y claro. Con un título largo las letras se convierten en una mancha ilegible; lista manuscrita diminuta que corta títulos; el remitente se corta («Polígono Sur»). La portada debería llevar las letras grandes y no lo hace. *Mejora:* Mover las letras con foto a la portada y dejar el dorso limpio.

**[menu](docs/auditoria-plantillas/familias/menu.jpg) · Carta de restaurante** · 60,5 · C · fundir → Clásica

Carta de restaurante bien compuesta, con jerarquía clásica y reparto en bloques. El chiste manda sobre el disco: las duraciones pasan a euros (3:52 es «3,52 €») y se pierde el dato. Portada idéntica a la de Índice. *Mejora:* Retirar la broma y aprovechar los bloques con título para otra familia clásica.

### Rap / trap

2 familias. Media: 60,2.

**[trap-gotico](docs/auditoria-plantillas/familias/trap-gotico.jpg) · Trap gótico** · 60,5 · C · reconstruir → Hierro

Identidad oscura reconocible: fraktur cromada, alambre y cadena. Sobran cruces y destellos; corta títulos con 14 y con cinco; con 30 baja a letra ínfima con un tercio libre. El lomo en fraktur mayúscula no se lee. *Mejora:* Fraktur solo en minúscula, sin destellos ni cruces, lista en condensada y lomo en la sans.

**[flyer-barrio](docs/auditoria-plantillas/familias/flyer-barrio.jpg) · Flyer de barrio** · 60,0 · C · reconstruir → Barrio

Buen interior: título por palabras en tiras negras, firma a rotulador y cartel pegado, con energía. Con 30 pistas los números se tocan entre sí. La portada (título repetido en gris) y el disco negro no usan ninguno de esos recursos. «Madrid» viene escrito de fábrica. *Mejora:* Subir tiras y firma a la portada; pegatina editable sin ciudad fija.

### Radio de Los Santos

2 familias. Media: 42,8.

**[radio-pop](docs/auditoria-plantillas/familias/radio-pop.jpg) · Radio pop FM** · 37,0 · D · retirar

Palmeras, sol a rayas, degradado y panel oscuro con fila resaltada en rosa: menú de videojuego, no contraportada. El nombre cruza el borde del sol y el logo redondo aprieta el título. La portada son otra vez barras. *Mejora:* Retirar.

**[collage-ls](docs/auditoria-plantillas/familias/collage-ls.jpg) · Collage Los Santos** · 48,5 · D · retirar

Viñetas con tinta gruesa y título inclinado con impacto, pero los iconos (palmera, sol, nota, estrella) no cuentan nada y remiten a una saga de videojuegos concreta. Portada de mosaico rosa ajena al interior; corta títulos con 14 y con cinco. *Mejora:* Fundir su viñeta con Cómic y retirar la referencia.

### Estéticas

12 familias. Media: 54,0.

**[pop3d](docs/auditoria-plantillas/familias/pop3d.jpg) · Pop 3D** · 41,5 · D · retirar

Rayos amarillos, título en relieve y tarjeta blanca redondeada con sombra: banner promocional. Números en círculos azules como botones. La portada son arcos azules sobre blanco, sin relación. Corta títulos con cinco pistas. *Mejora:* Retirar.

**[comic](docs/auditoria-plantillas/familias/comic.jpg) · Cómic** · 55,0 · C · reserva

Estallido rojo con título en relieve, bocadillo y trama de puntos: contraportada con ganas. «¡POW!» de fábrica sobra y la portada (título repetido en ocre sobre amarillo) y el disco de dos anillos no usan ni viñeta ni estallido. *Mejora:* Portada con el estallido y viñeta; quitar la onomatopeya fija.

### Objetos

4 familias. Media: 55,0.

**[gold-record](docs/auditoria-plantillas/familias/gold-record.jpg) · Disco de oro** · 56,5 · C · fundir → Esfera

Certificado enmarcado, chiste comprensible. El oro metálico no existe en impresión doméstica: saldrá mostaza; el pie y el rótulo pierden contraste. El disco reproduce un degradado oliva sin surcos. *Mejora:* Llevar el concepto al disco y sustituir brillos por tinta plana ocre.

### Carátula + lista

15 familias. Media: 56,3.

**[rock-duro](docs/auditoria-plantillas/familias/rock-duro.jpg) · Rock duro** · 73,0 · B · refinar → Estarcido

Estarcido hueso, cinta roja y negro: identidad inmediata y la misma voz en las cuatro piezas. El aspa de la portada tiene peso y el disco la usa bien. Fallan el hueco inferior con 14 pistas (la lista ocupa un tercio), los títulos cortados en listas largas y rayones idénticos repartidos al azar. *Mejora:* Escalar la lista para ocupar la hoja, filas de dos líneas y desgaste con dirección (bordes y cinta) en vez de puntos sueltos.

**[heavy](docs/auditoria-plantillas/familias/heavy.jpg) · Heavy metal** · 51,0 · C · fundir → Hierro

La letra cromada funciona, pero el fuego son óvalos borrosos naranjas que parecen bombillas y los rayos de las esquinas, iconos de aplicación. Título largo bien resuelto en tres líneas. *Mejora:* Reconstruir: grabado, metal o ilustración a una tinta en vez de brillos desenfocados.

**[movida](docs/auditoria-plantillas/familias/movida.jpg) · Movida 80** · 57,0 · C · reserva

Memphis alegre y constante en portada, interior y disco. Demasiados signos sueltos cruzan el título; la lista vive en una tarjeta redondeada; con título largo la portada lo deja a tamaño de pie de foto y corta títulos con 14. *Mejora:* Menos piezas y mayores, título siempre limpio y lista sin tarjeta.

**[pop-moderno](docs/auditoria-plantillas/familias/pop-moderno.jpg) · Pop** · 42,5 · D · retirar

Manchas difuminadas y panel de cristal: el ejemplo de manual del diseño genérico. Podría ser una aplicación de meditación o una presentación. La letra (Syne) es lo único con carácter. *Mejora:* Retirar.

**[flamenco](docs/auditoria-plantillas/familias/flamenco.jpg) · Flamenco** · 68,0 · C · refinar → Lunares

Lunares, abanico y franja negra con didona blanca forman un cartel completo y muy reconocible, también en el lomo. Con título largo la franja se encoge y el texto queda en unos 3 pt; los puntos guía aprietan y cortan títulos con 14. Cercano al recuerdo turístico. *Mejora:* Franja que crezca con el texto, lista sin puntos en dos columnas y abanico con mejor dibujo.

**[urbano](docs/auditoria-plantillas/familias/urbano.jpg) · Urbano** · 42,0 · D · fundir → Barrio

Fondo negro violeta con puntos y destellos de cuatro puntas, letra con degradado cromado. Los destellos caen sobre el número de la pista 1. Sin imagen ni idea del género. *Mejora:* Retirar y sustituir por una dirección urbana con foto y tipografía propia.

**[jazz](docs/auditoria-plantillas/familias/jazz.jpg) · Jazz** · 66,0 · C · reconstruir → Bloques

Bloques planos asimétricos y condensada blanca: composición moderna, sobria y nada tópica. El interior solo conserva una banda azul y pierde el juego de bloques; Montserrat en versales corta tres títulos de 14; el disco funciona. *Mejora:* Llevar los bloques a la contraportada, lista en condensada y foto a una tinta dentro del bloque.

**[rave](docs/auditoria-plantillas/familias/rave.jpg) · Rave** · 45,5 · D · sustituir → Etiqueta blanca (nueva)

Rejilla en perspectiva verde: la misma de Synthwave en otro color. En la portada el título queda pequeño en el centro y el artista se superpone al horizonte. Orbitron es la letra futurista por defecto. *Mejora:* Reconstruir desde la gráfica de octavilla y etiqueta blanca, sin rejilla.

**[lofi](docs/auditoria-plantillas/familias/lofi.jpg) · Lo-fi** · 34,0 · D · retirar

Es el ejemplo B: degradado morado y naranja, luna, estrellas y un panel translúcido redondeado que con 14 pistas queda medio vacío. Parece un widget del tiempo. Corta «Nit de llevant (feat. Quim Ferran» y 15 de 30 títulos; el pie blanco sobre naranja no se lee y la luna pisa el artista largo. La ventana de la portada es la única idea y el interior la abandona. *Mejora:* Retirar. Si interesa lo nocturno, partir de una sola imagen (la ventana) y texto directo sobre fondo plano.

**[western](docs/auditoria-plantillas/familias/western.jpg) · Country** · 60,0 · C · reconstruir → Cartel de imprenta

Papel de estraza, egipcia gruesa y doble marco: cartel del oeste sobrio y legible. Es el esquema esperado, sin sorpresa; las estrellas rozan el título, corta títulos con 14 y media hoja queda libre. *Mejora:* Cartel tipográfico con cuerpos distintos por línea y lista a mayor tamaño.

**[clasica](docs/auditoria-plantillas/familias/clasica.jpg) · Clásica** · 61,5 · C · reconstruir → Clásica

Correcta y seria: marco doble dorado, romanas y cursiva con buena jerarquía. La estrella de cuatro puntas es un icono ajeno; corta dos títulos de 14. Es intercambiable con Centrada, Índice y Carta. *Mejora:* Ser la única familia clásica centrada: ornamento tipográfico real y obra, movimiento e intérprete en la lista.

**[hiphop90](docs/auditoria-plantillas/familias/hiphop90.jpg) · Hip hop 90** · 59,0 · C · reconstruir → Barrio

Cuadros girados con borde grueso y negra ancha: portada con pegada. En el interior la firma queda medio tapada por la tarjeta; con título largo todo se amontona y la portada lo deja diminuto. Los cuadros vacíos piden foto. *Mejora:* Foto dentro de los cuadros, firma libre de solapes y lista a sangre sin tarjeta.

**[indie](docs/auditoria-plantillas/familias/indie.jpg) · Indie** · 60,0 · C · fundir → Foto y texto

Foto con borde ancho, título manuscrito y datos a máquina: sencillo y creíble con foto propia. Caveat Brush es la manuscrita de catálogo; con título largo el artista queda en letra microscópica; corta títulos con 14; sin foto es un degradado. *Mejora:* Familia de foto principal: otra pareja de letras y versión sin foto diseñada.

**[bolero](docs/auditoria-plantillas/familias/bolero.jpg) · Bolero** · 66,0 · C · reconstruir → Orquesta

Rayos desvaídos con trama, disco carmín y rúbrica: buen aire de imprenta antigua y conjunto unido. El círculo de la portada no representa nada y los rayos están muy usados; corta títulos con 14; lomo crema suelto. *Mejora:* Motivo con sentido (micrófono, luna, orquesta a una tinta), lista más grande y lomo del color de la hoja.

**[verbena](docs/auditoria-plantillas/familias/verbena.jpg) · Verbena** · 59,0 · C · fundir → Cartel de imprenta

Banderines consistentes y tono popular claro. En la contraportada la guirnalda no llega a los bordes y queda cortada en el aire; tarjeta blanca con borde discontinuo de cupón; la portada tiene el centro vacío. *Mejora:* Guirnalda a sangre, cartel de fiestas con más tipografía y lista sin tarjeta.

### Rock transgresivo

7 familias. Media: 57,3.

**[carretera](docs/auditoria-plantillas/familias/carretera.jpg) · Carretera del desierto** · 60,5 · C · reconstruir → Estampa

Carretera en fuga con postes y sol: portada con profundidad y rotulación bien encajada; en el disco el punto de fuga cae en el agujero, un acierto. El interior tapa la escena con un panel beis translúcido y corta títulos con 14; el título largo de la portada queda ilegible. *Mejora:* Contraportada con un fragmento de la escena (asfalto, línea) y la lista directamente encima.

**[luna-llena](docs/auditoria-plantillas/familias/luna-llena.jpg) · Luna llena** · 50,5 · C · fundir → Estampa

Luna con cráteres de plantilla, estrellas esparcidas y colinas: escena infantil. En el interior el título y el artista cruzan el borde de la luna y pierden contraste, y el panel translúcido la tapa a medias. Los agujeros de la luna y del disco no coinciden. *Mejora:* Reconstruir: luna a gran tamaño, casi abstracta, centrada en el agujero del disco y fuera de los textos.

**[ley-latina](docs/auditoria-plantillas/familias/ley-latina.jpg) · Ley latina** · 65,5 · C · fundir → Novela

Portada solo de texto justificado, romana espaciada y rúbrica granate: decisión valiente y sobria, la más literaria del catálogo. El disco abandona la idea por manchas rosas con rayones; el latín es siempre el mismo y el interior se parece a Clásica. *Mejora:* Texto propio del usuario (letra, manifiesto) en la portada y disco tipográfico con texto en espiral.

**[hongo](docs/auditoria-plantillas/familias/hongo.jpg) · Hongo atómico** · 55,5 · C · fundir → Estampa

Explosión reconocible y tono oscuro continuo en portada, lomo y disco. El dibujo es una elipse con degradado y un tubo: ilustración vectorial torpe para un tema así. Panel translúcido encima en el interior. *Mejora:* Imagen a alto contraste o grabado propio; sin panel.

**[naif](docs/auditoria-plantillas/familias/naif.jpg) · Pintura naíf** · 56,5 · C · fundir → Estampa

Color valiente y marco de ladrillo inesperado: tiene personalidad. El sol son trazos de plantilla y no una pintura; en la contraportada el ladrillo pierde los tramos de arriba y abajo; el disco corta el marco cuadrado; panel traslúcido encima. *Mejora:* Ilustración pintada original y marco resuelto para cada formato.

**[alambrada](docs/auditoria-plantillas/familias/alambrada.jpg) · Alambrada** · 49,0 · D · fundir → Estampa

La malla en diagonal es buena idea, pero no aparece ninguna foto detrás aunque el proyecto la tenga: queda una trama marrón. El rojo con filo blanco sobre la malla vibra y se lee mal, sobre todo el subtítulo. *Mejora:* Usar de verdad la foto, malla con grosor irregular y rotulación en una tinta sobre zona limpia.

**[arbol-rojo](docs/auditoria-plantillas/familias/arbol-rojo.jpg) · Árbol rojo** · 63,5 · C · reconstruir → Estampa

Silueta del árbol con ramas finas sobre cielo rojo: imagen potente y simple, la mejor escena de la serie, y buena en el disco. El interior la entierra bajo un panel oscuro; lomo naranja que no pertenece; títulos cortados con 14 y título largo ilegible en portada. *Mejora:* Ramas entrando por un lado de la contraportada, lista sin panel y lomo rojo oscuro.

### Básicas

11 familias. Media: 62,3.

**[b-blanco](docs/auditoria-plantillas/familias/b-blanco.jpg) · Blanco** · 59,5 · C · fundir → Suiza

Sobriedad correcta: márgenes generosos y puntos guía que unen título y duración. No hay idea detrás; el título diminuto del interior y el enorme de la portada son dos criterios; disco gris plomo. *Mejora:* Fundir en Suiza como variante silenciosa.

**[b-suiza](docs/auditoria-plantillas/familias/b-suiza.jpg) · Suiza** · 72,5 · B · refinar → Suiza

Retícula real: bloque de datos a la izquierda, lista en la columna derecha, filete y cifra a sangre. Portada tipográfica con fuerza. La cifra rosa pasa por detrás de las últimas duraciones y el disco es un sello genérico con texto blanco contorneado. *Mejora:* Cifra fuera de la lista también con más de diez pistas; disco con la misma retícula.

**[b-editorial](docs/auditoria-plantillas/familias/b-editorial.jpg) · Editorial** · 70,0 · B · refinar → Editorial

Cursiva condensada grande entre filetes, folio y año: la contraportada mejor compuesta de las básicas. La portada deja la cursiva y usa un bloque granate con foto (o un degradado vacío sin ella). Con 30 pistas la letra baja a unos 4 pt. *Mejora:* Portada con la misma cabecera; dos columnas antes de reducir tanto.

**[b-ficha](docs/auditoria-plantillas/familias/b-ficha.jpg) · Ficha técnica** · 68,0 · C · reconstruir → Albarán

Ficha de línea fina con casillas y naranja técnico: portada e interior comparten de verdad el sistema. Con 30 pistas las líneas de puntos pasan por encima del texto. El disco es un sello naranja sin casillas. *Mejora:* Dos columnas en listas largas y disco con la misma tabla de datos en arco.

**[b-centrada](docs/auditoria-plantillas/familias/b-centrada.jpg) · Centrada** · 57,0 · C · fundir → Clásica

Azul noche y dorado, simétrica y tranquila. Los números minúsculos quedan a 30 mm del título y no se asocian; no da duraciones; estrella decorativa. Tercera versión del mismo esquema clásico. *Mejora:* Fundir con Clásica.

**[b-bloque](docs/auditoria-plantillas/familias/b-bloque.jpg) · Bloque de color** · 62,0 · C · fundir → Bloques

Bloque coral con Syne grande y lista limpia: contraportada fresca y bien proporcionada. La portada es otra cosa (banda negra) y no usa el bloque. Con 30 pistas la letra es mínima. *Mejora:* Portada con el bloque coral a sangre y corte variable; dos columnas en listas largas.

**[b-cuaderno](docs/auditoria-plantillas/familias/b-cuaderno.jpg) · Cuaderno** · 52,0 · C · fundir → Papel de trabajo

Hoja rayada y rotulador azul creíbles. La letra no se apoya en las líneas (unas las cruzan y otras flotan), y la estrella y la nota son adorno. La portada, manchas rosas, no es papel de cuaderno. *Mejora:* Fundir con Setlist en una familia manuscrita con renglón y texto alineados.

**[b-archivo](docs/auditoria-plantillas/familias/b-archivo.jpg) · Archivo** · 64,5 · C · reconstruir → Papel de trabajo

Carpeta con pestaña, número de expediente y máquina de escribir: ficción clara y contraportada ordenada. El sello pisa la fecha siempre y el título cuando es largo. Portada con degradado salmón que no es una carpeta. *Mejora:* Portada como carpeta cerrada con etiqueta; sello en una zona reservada.

**[b-degradado](docs/auditoria-plantillas/familias/b-degradado.jpg) · Degradado suave** · 35,5 · D · retirar

Degradado melocotón y azul con tarjeta de cristal: la plantilla genérica por definición. La portada son arcos morados de otra plantilla. Sin una sola decisión propia. *Mejora:* Retirar.

**[b-numeros](docs/auditoria-plantillas/familias/b-numeros.jpg) · Números grandes** · 70,5 · B · refinar → Cifras

Negro, amarillo y cifras en contorno con buen ritmo vertical: identidad clara con pocos medios. La portada usa el título repetido en gris apagado y no las cifras; el contorno fino puede cegarse en doble columna. *Mejora:* Portada con el número como motivo; contorno con grosor mínimo.

**[b-duraciones](docs/auditoria-plantillas/familias/b-duraciones.jpg) · Duraciones** · 73,5 · B · refinar → Tiempos

La barra que representa el disco es una idea con sentido musical y bien integrada bajo el título. Portada y disco desarrollan el mismo dato en barras verticales y radiales. Las barras redondeadas recuerdan a un gráfico de oficina y el texto del disco lleva contorno negro. *Mejora:* Extremos rectos, portada más atrevida (barras a sangre) y texto del disco en tinta.

### Con foto

10 familias. Media: 57,4.

**[f-sangre](docs/auditoria-plantillas/familias/f-sangre.jpg) · Foto a sangre** · 65,0 · C · reconstruir → Foto y texto

La foto manda y el texto entra bien abajo en portada; conjunto unido con el disco. En el interior los títulos cruzan la flor con velo oscuro: legible, pero depende de la foto. Sin foto queda un gris a rayas que parece un error. *Mejora:* Versión sin foto diseñada (tipografía sola) y zona de texto elegible.

**[f-mitad](docs/auditoria-plantillas/familias/f-mitad.jpg) · Media foto** · 65,5 · C · reconstruir → Foto y texto

Foto y texto en dos campos limpios: la contraportada con foto mejor resuelta. Con 30 pistas mete dos columnas en medio panel y casi todos los títulos quedan en dos palabras. La portada es la misma de otras plantillas de foto. *Mejora:* En listas largas, ceder ancho a la lista en vez de dos columnas; portada con la misma partición.

**[f-ventana](docs/auditoria-plantillas/familias/f-ventana.jpg) · Ventana** · 59,5 · C · fundir → Foto y texto

Arco sobre lista con buena Fraunces, amable y ordenada. La portada no usa el arco; con 30 pistas la letra es diminuta; artista largo microscópico. *Mejora:* Llevar el arco a portada y disco o fundir con Media foto.

**[f-duotono](docs/auditoria-plantillas/familias/f-duotono.jpg) · Duotono** · 62,5 · C · reconstruir → Dos tintas

Duotono magenta y azul con aire de serigrafía en la contraportada. El título rosa cae sobre la flor rosa y se pierde; la portada y el disco muestran la foto en color natural, sin duotono: la idea desaparece donde más importa. *Mejora:* Duotono en todas las piezas y título en crema o fuera de la foto.

**[f-pelicula](docs/auditoria-plantillas/familias/f-pelicula.jpg) · Película** · 52,5 · C · fundir → Contactos

Tira de carrete con la misma foto tres veces: cliché, aunque la lista está bien compuesta. Portada y disco no llevan carrete. *Mejora:* Fundir en Hoja de contactos.

**[f-circulo](docs/auditoria-plantillas/familias/f-circulo.jpg) · Foto en círculo** · 62,0 · C · fundir → Esfera

Foto como galleta de vinilo cortada por la esquina: composición asimétrica con gracia. Sigue siendo un vinilo en un CD y Righteous fecha el conjunto. *Mejora:* Fundir con Vinilo en una familia circular.

**[f-galeria](docs/auditoria-plantillas/familias/f-galeria.jpg) · Galería** · 52,5 · C · fundir → Foto y texto

Marco, paspartú y cartela: idea bonita. La cartela aprieta 14 pistas en letra mínima, los números desalinean los títulos a partir del 10 y en la contraportada la última pista sale cortada por abajo. La portada no tiene marco ni pared. *Mejora:* Portada con la obra colgada y lista a toda la hoja.

**[f-desenfoque](docs/auditoria-plantillas/familias/f-desenfoque.jpg) · Desenfoque** · 41,5 · D · retirar

Tarjeta redondeada translúcida sobre foto borrosa: pantalla de móvil. Sin foto, mancha violeta y naranja. *Mejora:* Retirar.

**[f-revista](docs/auditoria-plantillas/familias/f-revista.jpg) · Revista** · 49,0 · D · fundir → Foto y texto

Cabecera didona con filetes. Las duraciones caen sobre la flor y no se leen, el rojo sobre verde oscuro vibra y la portada, justo donde debería haber una revista, es la de foto genérica. *Mejora:* Hacer la revista en la portada y una página de sumario detrás.

**[f-trama](docs/auditoria-plantillas/familias/f-trama.jpg) · Trama de puntos** · 64,0 · C · reconstruir → Dos tintas

Amarillo pleno sobre trama en blanco y negro: contraste y carácter. El recuadro tapa casi toda la foto y la portada (foto en color y gris) y los lomos blancos no usan ni trama ni amarillo. *Mejora:* Portada con trama y bloque amarillo; recuadro menor.

### Collage

6 familias. Media: 56,3.

**[c-dinamico](docs/auditoria-plantillas/familias/c-dinamico.jpg) · Collage dinámico** · 60,5 · C · fundir → Contactos

Rejilla de fotos con filete negro, coherente en portada, interior y disco. Repite fotos si hay pocas, aprieta 14 pistas en el pie y con 30 baja a letra ínfima. *Mejora:* Dar más altura a la lista y no repetir fotos.

**[c-polaroids](docs/auditoria-plantillas/familias/c-polaroids.jpg) · Polaroids esparcidas** · 54,5 · C · fundir → Papel de trabajo

Instantáneas y nota inclinada: cálido con fotos reales. Con la inclinación, título y duración de una pista quedan a distinta altura y cuesta emparejarlos. Portada de etiqueta sobre foto, ajena. Casi igual que Polaroid. *Mejora:* Fundir con Polaroid; filas unidas con filete.

**[c-recortes](docs/auditoria-plantillas/familias/c-recortes.jpg) · Recortes** · 59,5 · C · reconstruir → Fotocopia

Fotos rasgadas en blanco y negro sobre papel: la contraportada tiene oficio. Las letras recortadas parten palabras («Viento / s»), con 30 pistas la lista es ilegible y la portada (foto en color y bloque rojo con Montserrat) es de otro disco. *Mejora:* Fundir con Fanzine y llevar los rasgados a la portada.

**[c-contactos](docs/auditoria-plantillas/familias/c-contactos.jpg) · Hoja de contactos** · 65,0 · C · reconstruir → Contactos

Hoja de contactos con el fotograma marcado en rojo: idea fotográfica auténtica y lista clara. En la contraportada la tira deja un tramo negro vacío; portada y disco de mosaico geométrico no tienen relación. *Mejora:* Portada con el fotograma elegido ampliado y su marca; tira que llene el ancho.

**[c-bento](docs/auditoria-plantillas/familias/c-bento.jpg) · Bento** · 42,0 · D · retirar

Tarjetas redondeadas como panel de aplicación (la propia descripción lo dice). Ordenado, pero no es un disco. *Mejora:* Retirar.

**[c-franjas](docs/auditoria-plantillas/familias/c-franjas.jpg) · Franjas diagonales** · 56,5 · C · fundir → Contactos

Cortes diagonales con ritmo y condensada fuerte. En la contraportada las franjas no llegan al borde derecho y dejan una cuña negra; con 14 pistas la lista va muy apretada; portada de foto genérica. *Mejora:* Franjas a sangre en 138 mm y en la portada.

### Experimentales

14 familias. Media: 59,7.

**[x-onda](docs/auditoria-plantillas/familias/x-onda.jpg) · Forma de onda** · 62,0 · C · fundir → Tiempos

La onda repartida por canciones ordena bien la hoja y la lista respira. La onda es un tópico y la portada la cambia por barras redondeadas de gráfico, las mismas de otras seis plantillas; el rojo del artista sobre negro apenas se lee. *Mejora:* La onda, a sangre y muy grande, en portada y disco; fundir con Ecualizador y Duraciones.

**[x-reloj](docs/auditoria-plantillas/familias/x-reloj.jpg) · Reloj** · 66,5 · C · reconstruir → Esfera

El disco como esfera horaria repartida por duraciones es una idea con sentido, con DM Serif bien puesta. La portada y el disco pierden la esfera (un círculo salmón degradado), con 30 pistas las filas se tocan y con una sola canción el anillo desaparece. *Mejora:* La esfera en la portada y, a tamaño real, en el disco; arreglar el caso de una pista.

**[x-barras](docs/auditoria-plantillas/familias/x-barras.jpg) · Código de barras** · 56,0 · C · fundir → Albarán

Etiqueta de almacén con retícula clara y código de barras. Chiste muy usado; la portada tiene barras de gráfico, no de código, y el disco en blanco con texto contorneado parece sin terminar. *Mejora:* Fundir con Ficha en una familia de albarán industrial.

**[x-metro](docs/auditoria-plantillas/familias/x-metro.jpg) · Línea de metro** · 68,0 · C · refinar → Señalética

Plano de línea con las pistas como estaciones: muy legible y bien proporcionado, también con pocas canciones. Inter en todo y portada de banda negra que no tiene línea ni estaciones; con 30 pistas corta títulos. *Mejora:* Línea que cruce portada, lomo y disco como un único recorrido.

**[x-gigante](docs/auditoria-plantillas/familias/x-gigante.jpg) · Tipo gigante** · 71,0 · B · refinar → Tipo gigante

Naranja pleno con el título en vertical cortado por la hoja: la más decidida de las tipográficas. El título gigante deja ver «DE LOS», no las palabras fuertes; las filas cruzan la letra; el disco cambia a un círculo blanco sin tipo gigante. *Mejora:* Elegir la palabra más larga del título y usar la letra cortada también en portada y disco.

**[x-led](docs/auditoria-plantillas/familias/x-led.jpg) · Panel LED** · 45,5 · D · fundir → Señalética

Matriz ámbar reconocible, pero la trama de puntos se come la letra pequeña y el naranja del artista casi no se lee. Marco redondeado de aparato; portada con texto inclinado apenas visible y disco naranja liso. *Mejora:* Retirar o absorber en Panel de salidas.

**[x-salidas](docs/auditoria-plantillas/familias/x-salidas.jpg) · Panel de salidas** · 68,5 · C · refinar → Señalética

Tablero de aeropuerto con las horas de cada canción encadenadas: idea ingeniosa y la que mejor aguanta 30 pistas. Faltan las duraciones reales; la portada tiene una franja blanca vacía y el disco es un círculo blanco ajeno. *Mejora:* Portada con el tablero a gran tamaño y disco negro con lamas; añadir duraciones.

**[x-prospecto](docs/auditoria-plantillas/familias/x-prospecto.jpg) · Prospecto** · 60,5 · C · fundir → Albarán

Parodia de prospecto con orden y humor sobrio. El título se une al recuento («La Casa de los Vientos 14 pistas»), Arial de fábrica y textos de broma fijos que no sirven a un disco serio. *Mejora:* Dejarla como pieza de humor, con textos editables y portada de caja de medicamento.

**[x-nutricion](docs/auditoria-plantillas/familias/x-nutricion.jpg) · Información nutricional** · 64,5 · C · fundir → Albarán

Tabla nutricional muy bien compuesta: filetes, pesos y porcentajes útiles; 30 pistas legibles. «Información nutricional» es más grande que el título del disco, chiste visto mil veces, portada con casilla vacía. *Mejora:* Fundir con Prospecto en una sola familia de etiqueta de producto.

**[x-constelacion](docs/auditoria-plantillas/familias/x-constelacion.jpg) · Constelación** · 50,5 · C · retirar

Un punto por canción unido con línea: intención hay, pero el resultado es cielo estrellado con degradado azul violeta y Cinzel, un recurso muy gastado. Portada y disco son un marco dorado sin una estrella; la lista de 30 no se lee. *Mejora:* Retirar o rehacer como carta celeste impresa, sin degradado.

**[x-ecualizador](docs/auditoria-plantillas/familias/x-ecualizador.jpg) · Ecualizador** · 49,5 · D · retirar

Medidor verde y rojo de aparato: literal, con aspecto de interfaz. Con una pista sale un bloque enorme de rayas. Mismas barras de portada que Forma de onda. *Mejora:* Retirar.

**[x-pixel](docs/auditoria-plantillas/familias/x-pixel.jpg) · Pixel** · 47,0 · D · retirar

El bicho de píxeles generado con el título tiene gracia, pero la letra convierte C en O y 5 en S («La Oasa»), y la portada con cuartos de círculo rosas es de otro disco. *Mejora:* Fundir con 8 bits; bicho a gran tamaño en portada y letra sin confusiones.

**[x-carta](docs/auditoria-plantillas/familias/x-carta.jpg) · Carta mística** · 59,0 · C · fundir → Clásica

Naipe con sol, numeración romana y Cormorant: compuesto con corrección. La carta debería estar en la portada, que es un marco dorado vacío; sol y luna de catálogo; no muestra duraciones; 30 pistas ilegibles. *Mejora:* Portada con la carta entera e ilustración propia, o fundir con Art déco.

**[x-anillos](docs/auditoria-plantillas/familias/x-anillos.jpg) · Anillos** · 67,5 · C · reconstruir → Esfera

Arcos por duración y portada de anillos verdes grandes: emparentadas y limpias. Son arcos de reloj de actividad, y en el disco los anillos no son concéntricos con el agujero, justo donde debían encajar. *Mejora:* Centrar los anillos del disco en el agujero y usar los mismos arcos de datos en la portada.

### Generativas

8 familias. Media: 72,9.

**[g-relieve](docs/auditoria-plantillas/familias/g-relieve.jpg) · Curvas de nivel** · 76,5 · B · refinar → Relieve

Curvas de nivel con sepia y Fraunces: parece un mapa impreso y las cuatro piezas son del mismo disco. El recuadro crema tapa casi todo el mapa en la contraportada y queda medio vacío con pocas canciones; en el borde derecho las curvas se cortan antes de llegar. *Mejora:* Recuadro que mida lo que ocupa la lista y mapa a sangre en 138 mm.

**[g-trama](docs/auditoria-plantillas/familias/g-trama.jpg) · Trama de puntos** · 79,5 · B · refinar → Trama

Esfera de puntos negros sobre amarillo con aros rojos: tres tintas, aire de cartel serigrafiado y el disco mejor resuelto del catálogo. En la contraportada la trama se corta y deja una franja amarilla vacía; el título tapa la esfera en portada. *Mejora:* Trama al ancho de la contraportada y título que conviva con la esfera.

**[g-corrientes](docs/auditoria-plantillas/familias/g-corrientes.jpg) · Corrientes** · 72,5 · B · refinar → Corrientes

Líneas que fluyen en tres colores sobre negro, con peso y movimiento; conjunto muy unido. El rótulo de portada es un rectángulo negro que muerde el dibujo; con 30 pistas las dos columnas dejan dos palabras por título. *Mejora:* Reservar el hueco del título en la propia fórmula y una sola columna.

**[g-moare](docs/auditoria-plantillas/familias/g-moare.jpg) · Moaré** · 79,0 · B · refinar → Óptica

Óptico en blanco y negro con franja lateral: rotundo, imprimible con una tinta y legible hasta con 30 pistas. El texto del disco se pierde en la trama; las líneas finas pueden dar interferencias al imprimir. *Mejora:* Franja lisa para el texto del disco y grosor mínimo de línea.

**[g-espiro](docs/auditoria-plantillas/familias/g-espiro.jpg) · Espirógrafo** · 64,0 · C · fundir → Óptica

Dibujo de espirógrafo a tres tintas, simpático y coherente. El rótulo de portada borra parte del dibujo y deja restos sueltos por debajo; las curvas se ven quebradas, con lados rectos; Righteous vuelve a fechar. *Mejora:* Curvas suaves, título fuera del dibujo y otra letra.

**[g-vidriera](docs/auditoria-plantillas/familias/g-vidriera.jpg) · Vidriera** · 71,5 · B · refinar → Vidriera

Celdas de color con plomo negro, banda lateral y serifa: ordenada y agradecida con cualquier número de canciones. La división en celdas es la de cualquier programa; el rojo repartido sin foco resta composición. *Mejora:* Dirección de color por zonas (luz) y celdas de tamaño variable con un foco.

**[g-azulejo](docs/auditoria-plantillas/familias/g-azulejo.jpg) · Azulejo** · 75,5 · B · refinar → Azulejo

Loseta de arcos azul cobalto con Abril Fatface: fuerza, dos tintas y memoria de cerámica. En la contraportada el dibujo se corta y queda un tramo liso a la derecha; el texto contorneado del disco no se lee. *Mejora:* Loseta completa en 138 mm y texto del disco en un aro liso.

**[g-ciudad](docs/auditoria-plantillas/familias/g-ciudad.jpg) · Ciudad isométrica** · 64,5 · C · fundir → Tiempos

Manzanas isométricas en coral y ciruela según las canciones: idea clara y piezas unidas. Montserrat y volúmenes de ilustración de empresa; en listas largas el título crece y aplasta las canciones. *Mejora:* Más densidad y detalle, encuadre a sangre y otra letra.

## Revisión del agente principal

El informe anterior es del subagente. Esta sección es de otra revisión, posterior. **No se ha cambiado ninguna nota.**

### Comprobado

- Están las 103 familias registradas en el código, sin faltar ninguna, y los 889 estilos. Cada familia tiene su hoja.
- Los 103 totales y las 103 clases coinciden con los pesos del encargo.
- 66 familias usan 15 portadas comunes: confirmado en el código.
- Vistos en las imágenes: motivos que no llegan al borde de la contraportada, última canción cortada en `f-galeria`, títulos cortados a ras, estilos ilegibles y contraportadas medio vacías.
- La licencia de las dos fotos que quedaban pendientes es CC0.

No se han vuelto a mirar una a una las 103 hojas: se han revisado las comparativas y una muestra de familias.

### Desacuerdos

1. **La adaptación está puntuada con generosidad en 19 familias.** Tienen un 6, un 7 o un 8 aunque, con 30 canciones, su letra baja de 5 pt o la lista no cabe. La propia guía pide 6 pt. En `g-trama`, la primera de la lista, baja a 3,79 pt; `g-moare` se describe como «legible hasta con 30 pistas» y mide 4,55 pt. Con un 5 como máximo, el orden apenas cambia y solo una pasa de clase: `b-editorial`, de B a C (69,0).
2. **Quitar tildes no es un error en `ticket` y `terminal`.** Es una opción visible («Sin tildes») que imita una impresora térmica. Sí es discutible que venga activada.
3. **La propuesta se inclina hacia lo tipográfico y lo abstracto.** De las 13 familias de la primera fase, la mayoría son tramas, retículas o letra. Pop, urbano, heavy y fiesta quedan para después o en reserva. Conviene equilibrar la primera fase para que haya algo de cada tipo de música.
4. **Algunas retiradas son una decisión de gusto.** `playlist`, `notes` y `gameboy` imitan una pantalla a propósito. La crítica es válida según el encargo, pero son bromas reconocibles, no un descuido. Lo decide el responsable del proyecto.
5. **La serie Rock transgresivo** se hizo a petición del responsable. Reunir seis de sus siete plantillas en una sola, Estampa, necesita su visto bueno expreso.

### Viabilidad

- Ocultar plantillas sin borrarlas es sencillo y no afecta a los proyectos guardados.
- Lo costoso son las piezas propias de cada familia (portada, contraportada, lomo y disco). Hoy el lomo y el texto del disco son comunes a todas.
- Los fallos de la contraportada, los títulos cortados y los estilos ilegibles se pueden corregir antes, sin esperar al catálogo nuevo. Corregirlos cambia el aspecto de discos ya hechos: hay que decidir si se aplica solo a los nuevos.
