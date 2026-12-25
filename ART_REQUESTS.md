# Solicitudes de recursos gráficos

Registro de todo el arte que se encarga fuera (a ChatGPT, a través del usuario).
Claude Code programa la app e integra; ChatGPT dibuja. No hay conexión entre los
dos: las solicitudes de abajo se copian y se pegan enteras, sin más contexto.

**Cómo se integra un recurso.** El archivo se guarda en
`src/renderer/assets/<ruta>` y se pone `ready: true` en su ficha de
`src/renderer/assets/manifest.js`. Hasta entonces la app enseña un provisional
con su identificador. `npm test` comprueba que cada ficha está aquí y que los
archivos marcados como listos existen.

**Estados**: Pendiente de solicitar · Solicitado · Recibido · Integrado ·
Validado · Requiere correcciones.

## Resumen

| Solicitud | Recursos | Prioridad | Depende de | Estado |
| --- | --- | --- | --- | --- |
| 1. Marca | BRD-001 a BRD-004 | Alta | — | Integrado |
| 2. Texturas de los temas | THM-001, THM-002 | — | — | Descartada: la sustituye la 8 |
| 3. Láminas de impresión | PRT-001 a PRT-003 | Alta | — | PRT-001 y PRT-002, integrado; PRT-003, pendiente |
| 4. Gestos por fotogramas | ANI-003 y ANI-004 | Media | Solicitud 3 (mismo estilo) | Pendiente de solicitar |
| 5. Bienvenida y pantallas vacías | ONB-001, EMP-001, EMP-002 | Media | Solicitud 1 (símbolo) | Integrado |
| 6. Fondos para plantillas nuevas | TPL-001 a TPL-006 | Baja | — | Pendiente de solicitar |
| 7. Voltear la hoja y meterla en el cajón | ANI-002 y ANI-005 | Alta | Solicitud 3 (misma impresora) | Solicitado |
| 8. Ondas de los temas | THM-003 a THM-006 | Media | — | Solicitado |

| ID | Archivo previsto (en `src/renderer/assets/`) | Dónde se ve | Estado |
| --- | --- | --- | --- |
| BRD-001 | `brand/symbol.svg` | Barra superior, junto al nombre | Integrado |
| BRD-002 | `brand/logo-horizontal.svg` (y `-light`, para fondo claro) | README y material de difusión | Integrado |
| BRD-002b | `brand/wordmark.svg` | Barra superior: el nombre dibujado | Integrado |
| BRD-003 | `../brand/logo.svg`, `icon-512.png` y demás tamaños (`scripts/make-icons.js`) | Icono de Windows y de la app instalada | Integrado |
| BRD-004 | `../brand/favicon.svg` | Pestaña del navegador | Integrado |
| THM-001 | `themes/acid-topbar.webp` | — | Descartado: lo sustituye THM-003 |
| THM-002 | `themes/analog-surface.webp` | — | Descartado: lo sustituye THM-004 |
| THM-003 | `themes/acid-waves.webp` | Cabecera de Inicio (PC) y barra superior (móvil), tema Acid Disc | Solicitado |
| THM-004 | `themes/analog-waves.webp` | Los mismos sitios, tema Analog | Solicitado |
| THM-005 | `themes/titanium-waves.webp` | Los mismos sitios, tema Titanium | Solicitado |
| THM-006 | `themes/pearl-waves.webp` | Los mismos sitios, tema Pearl | Solicitado |
| PRT-001 | `printing/rear-feed.webp` | Asistente de pegatinas: bandeja, prueba de las X y cómo meter la hoja | Integrado |
| PRT-002 | `printing/front-cassette.webp` | Los mismos sitios, con el cajón de delante | Integrado |
| PRT-003 | `printing/against-light.webp` | Asistente de pegatinas, ajuste fino | Pendiente de solicitar |
| ANI-001 | `mark-sheet-{n}.webp` | — | Descartado: ya no se marca nada a lápiz |
| ANI-002 | `animations/load-cassette-1.webp` … `-4` (`load-cassette-{n}.webp`) | Asistente de pegatinas y montaje de la pegatina | Solicitado |
| ANI-003 | `animations/fold-booklet-1.webp` … `-5` (`fold-booklet-{n}.webp`) | Imprimir, montaje del librito | Pendiente de solicitar |
| ANI-004 | `animations/case-assembly-1.webp` … `-5` (`case-assembly-{n}.webp`) | Imprimir, montaje en la caja | Pendiente de solicitar |
| ANI-005 | `animations/flip-sheet-1.webp` … `-4` (`flip-sheet-{n}.webp`) | Asistente de pegatinas: «Ver cómo se coloca» | Solicitado |
| ONB-001 | `onboarding/welcome.webp` | Bienvenida | Integrado |
| EMP-001 | `illustrations/empty-projects.webp` | Inicio, sin proyectos | Integrado |
| EMP-002 | `illustrations/empty-burn.webp` | Grabar, sin canciones | Integrado |
| TPL-001 a 006 | `templates/…` (ver la solicitud 6) | Plantillas nuevas | Pendiente de solicitar |

### Notas de lo recibido

- **PRT-001 y PRT-002** llegaron en estilo fotográfico, no en ilustración. Lo
  que falta de las solicitudes 3, 4 y 7 (PRT-003 y ANI-002 a ANI-005) tiene que ir
  igual: la misma impresora, mesa y luz.
- A las fotos se les ha quitado el logotipo del fabricante (retoque o recorte) y
  las pegatinas dibujadas. La hoja va en blanco y la app pinta encima las
  pegatinas reales con la perspectiva de la foto (`src/renderer/feed-photo.js`):
  así vale la misma para cualquier formato, boca arriba, boca abajo o girada. Si
  se cambia una foto hay que volver a medir las cuatro esquinas de la hoja (`quad`).
- **Impresora de referencia**: la HP OfficeJet Pro 9010, que carga por el cajón de
  delante. Toda imagen con impresora toma su forma, siempre sin logotipo, nombre
  ni modelo a la vista. Le toca a ANI-002; PRT-003 no enseña ninguna impresora.
- **ONB-001, EMP-001 y EMP-002** llegaron con fondo transparente las tres (la
  bienvenida también, y así vale para cualquier tema). En un visor que no respete
  la transparencia se ven halos y manchas negras: están en la parte invisible, no
  es un fallo. Al integrarlas se ha quitado la neblina de la tapa de EMP-001,
  recortado el aire sobrante y añadido una sombra suave.
- La foto de la cruz a lápiz no se usa: la prueba de las X la sustituye.

## Lo que no se encarga, y por qué

- **Girar 180° y voltear la hoja**, la cara visible, el borde de entrada y la
  posición de cada pegatina. Lo dibuja el código (`src/renderer/motion.js` y
  `src/renderer/feed-diagram.js`) con la hoja elegida y la calibración real de
  esa impresora. Hay 8 casos distintos por cada formato de hoja
  (`docs/rediseno/orientacion-papel.md`); una imagen fija acertaría en uno y
  engañaría en los demás.
- **Iconos** de la interfaz, reglas, guías, medidores, forma de onda y 3D.

---

## Solicitud 1 · Marca

```text
SOLICITUD DE RECURSO GRÁFICO — CHATGPT

Identificador: BRD-001, BRD-002, BRD-003 y BRD-004 (un solo encargo, misma identidad)

Nombre del archivo:
- BRD-001: symbol (símbolo solo)
- BRD-002: logo-horizontal (símbolo + nombre)
- BRD-003: app-icon (icono de aplicación)
- BRD-004: favicon (símbolo simplificado para 16–32 px)

Finalidad: identidad de «Disc Studio», una aplicación de escritorio y web para diseñar, imprimir y grabar CDs de música: libritos, contraportadas, pegatinas para el disco y discos de audio. La usan personas que hacen sus propias ediciones en CD.

Ubicación dentro de la aplicación: el símbolo va arriba a la izquierda, a 32 px, junto al nombre. El icono, en el escritorio de Windows y en el móvil. El favicon, en la pestaña del navegador.

Descripción visual detallada: un símbolo que una disco óptico y herramienta de diseño en una sola forma. Ideas de partida (elige la mejor o propón otra): un disco visto de frente cuya zona de datos es un trazo continuo que se abre como una hoja que se despega; un disco cortado por una diagonal que sugiere una regla o una guía; dos anillos desplazados que forman una «d» y una «s». Forma maciza, con dos o tres piezas como mucho y un hueco central claro. El nombre se escribe en minúsculas y con un punto final: «disc studio.»

Elementos obligatorios: hueco central reconocible; lectura clara a 16 px; el punto final del nombre, en el color de acento.

Elementos que deben evitarse: el icono genérico de CD con brillo de arcoíris; notas musicales; auriculares; llamas; lápices o pinceles literales; texto dentro del símbolo; sombras, biseles y efecto 3D; parecido con el logotipo Compact Disc o con el de cualquier marca, sello o aplicación existente.

Perspectiva: frontal, plana.

Estilo artístico: marca geométrica contemporánea, sobria, con un gesto propio que se recuerde.

Paleta: símbolo en negro puro (#000000) sobre transparente, porque la aplicación lo tiñe con el color de cada tema. Logo horizontal: texto #F0F0F3 y símbolo #B9A2FF. Icono de aplicación: fondo #141518, símbolo #B9A2FF.

Dimensiones: símbolo 2048 × 2048 px; logo horizontal 3840 × 768 px; icono 1024 × 1024 px; favicon 512 × 512 px.

Relación de aspecto: 1:1, 5:1, 1:1 y 1:1.

Formato recomendado: SVG limpio si puedes escribirlo; si no, PNG a la resolución indicada, con bordes nítidos y colores planos para poder vectorizarlo.

Fondo transparente o sólido: transparente en símbolo, logo y favicon; sólido #141518 en el icono, a sangre y sin esquinas redondeadas (el sistema las recorta).

Referencias visuales: el tono de las aplicaciones profesionales de edición musical y de maquetación, no el de una tienda de discos.

Variantes necesarias: logo horizontal para fondo oscuro (texto #F0F0F3) y para fondo claro (texto #222222); logo y símbolo en un solo color, en negro y en blanco.

Requisitos de coherencia con otros recursos: la silueta tiene que funcionar teñida con cualquiera de estos acentos: #B9A2FF, #EBA65D, #D0FA39, #68B8F5, #E63B32 y #5968D9. Es la misma en los seis temas; sólo cambia el color.

Consideraciones técnicas: margen de seguridad del 12 % en el icono y del 4 % en el símbolo; sin degradados en el símbolo; trazos de al menos 1/16 del ancho. El favicon puede quitar detalles del símbolo, pero no cambiar su forma.

Criterios de aceptación: se reconoce a 16 px; funciona en un solo color; el hueco central no se cierra al reducirlo; no recuerda a otra marca; las cuatro piezas son claramente la misma identidad.

Antes de entregar los archivos finales, enséñame tres direcciones distintas del símbolo en una sola lámina, en negro sobre blanco, cada una a 512 px y a 32 px.
```

---

## Solicitud 2 · Texturas de los temas (descartada)

No la pidas: la sustituye la solicitud 8. Se conserva como registro.

```text
SOLICITUD DE RECURSO GRÁFICO — CHATGPT

Identificador: THM-001 y THM-002

Nombre del archivo:
- THM-001: acid-topbar
- THM-002: analog-surface

Finalidad: dar materia a dos temas visuales de «Disc Studio», una aplicación profesional para diseñar, imprimir y grabar CDs. Son fondos: encima van botones y texto.

Ubicación dentro de la aplicación:
- THM-001: detrás de la barra superior del tema «Acid Disc», de lado a lado y 58 px de alto en pantalla.
- THM-002: repetida en mosaico sobre los paneles del tema «Analog», mezclada en «luz suave» sobre marrón #34312B.

Descripción visual detallada:
- THM-001: pintura negra y gris carbón muy oscura, con salpicaduras, barridos de rodillo y rasgaduras de cartel de fiesta techno. Unas pocas marcas en lima ácido, finas y rotas, concentradas en el cuarto derecho. El tercio izquierdo y el centro, casi lisos.
- THM-002: superficie mate de un equipo de alta fidelidad de los 80: grano finísimo de metal pintado o de baquelita, con variaciones de luz mínimas. No se tiene que reconocer como textura: sólo se nota que la superficie no es plástico digital.

Elementos obligatorios:
- THM-001: continuidad de lado a lado, sin un motivo central.
- THM-002: mosaico perfecto por los cuatro lados, sin costuras ni manchas que se repitan a la vista.

Elementos que deben evitarse: texto, letras, logotipos, caras, símbolos, sonrisas «acid»; brillos; viñeteado; líneas que parezcan bordes de botones; madera con vetas marcadas; suciedad o arañazos evidentes en THM-002.

Perspectiva: plana, cenital.

Estilo artístico: THM-001, pintura y serigrafía de cartel; THM-002, fotografía macro de un acabado industrial.

Paleta:
- THM-001: #101010 a #2A2A2A y lima #D0FA39 en menos del 6 % de la superficie.
- THM-002: gris neutro centrado en #808080, entre #747474 y #8C8C8C, sin color.

Dimensiones: THM-001, 2400 × 160 px. THM-002, 512 × 512 px.

Relación de aspecto: 15:1 y 1:1. Si no puedes generar 15:1, entrega 1536 × 1024 px con la zona útil en una franja horizontal central de 1536 × 102 px.

Formato recomendado: PNG sin pérdida.

Fondo transparente o sólido: sólido.

Referencias visuales: carteles de fiestas techno de los 90 y rodillo sobre pared, para THM-001; frontales de amplificadores de los 80, para THM-002.

Variantes necesarias: dos de THM-001 (una más sobria); una de THM-002.

Requisitos de coherencia con otros recursos: tienen que convivir con iconos lineales finos e interfaz de esquinas rectas.

Consideraciones técnicas: texto blanco #F5F5F5 y gris #A3A3A3 encima de THM-001 debe seguir leyéndose, así que ninguna zona salvo el cuarto derecho puede superar la claridad de #2A2A2A.

Criterios de aceptación: no distraen del texto; THM-002 repetida 4 × 4 no enseña ninguna junta; THM-001 no parece cortada en los extremos.
```

---

## Solicitud 3 · Láminas de impresión

```text
SOLICITUD DE RECURSO GRÁFICO — CHATGPT

Identificador: PRT-001, PRT-002 y PRT-003 (una colección)

Nombre del archivo:
- PRT-001: rear-feed
- PRT-002: front-cassette
- PRT-003: against-light

Finalidad: explicar a alguien sin experiencia cómo se mete el papel en su impresora para imprimir pegatinas de CD, y cómo comprobar que la impresión cae en su sitio.

Ubicación dentro de la aplicación: asistente «Imprimir pegatinas». PRT-001 y PRT-002 son dos opciones para elegir y se ven pequeñas (unos 130 px de ancho); PRT-003 acompaña a un paso y se ve a unos 400 px.

Descripción visual detallada:
- PRT-001, bandeja trasera: impresora doméstica de inyección de tinta, genérica, en tres cuartos. En la parte de atrás se levanta un soporte y en él se apoya, DE PIE y casi vertical, un folio A4 en blanco que entra hacia abajo por la ranura superior. El cajón frontal está cerrado.
- PRT-002, cajón frontal: la MISMA impresora, desde el mismo ángulo. El soporte trasero está plegado. Por delante, abajo, sale un cajón abierto y dentro, TUMBADO y horizontal, hay un folio A4 en blanco con un lado corto hacia la impresora.
- PRT-003, comparar a contraluz: dos manos sujetan dos hojas A4 juntas, una encima de otra y alineadas por los bordes, contra el cristal de una ventana con luz de día. La hoja de delante tiene tres círculos grandes de línea roja discontinua; por transparencia se ven los tres círculos grises de la hoja de detrás, casi en el mismo sitio. Los círculos van en zigzag: el primero arriba a la derecha, el segundo a media altura a la izquierda, el tercero abajo a la derecha.

Elementos obligatorios: folio en proporción A4 (210 × 297) en vertical; que en PRT-001 y PRT-002 se distinga al instante por dónde entra el papel, incluso a 130 px; en PRT-003, manos anatómicamente correctas con cinco dedos.

Elementos que deben evitarse: texto, letras, números y flechas (los pone la aplicación); marcas o modelos reconocibles; las dos bandejas abiertas a la vez; papel impreso o con pegatinas en PRT-001 y PRT-002; papel atravesando el plástico; varias hojas; caras de personas.

Perspectiva: PRT-001 y PRT-002, tres cuartos frontal desde la derecha, cámara unos 30° por encima, encuadre idéntico en las dos. PRT-003, frontal, a la altura de los ojos.

Estilo artístico: ilustración técnica limpia, a medio camino entre el manual de instrucciones y el render mate: volúmenes sencillos, contornos suaves, una sola luz desde arriba a la izquierda y sombra de contacto suave. Ni fotografía ni dibujo infantil.

Paleta: impresora gris claro #DFE4E2 con sombras #B7C0BD y ranuras #1B2220; papel #F7F5EF; un único acento azul #1592D0 en la pieza que hay que mirar (el soporte trasero en PRT-001, el cajón en PRT-002). En PRT-003, línea roja #C8321F.

Dimensiones: 1200 × 900 px.

Relación de aspecto: 4:3.

Formato recomendado: PNG.

Fondo transparente o sólido: sólido #F0F1F0, liso, porque la aplicación tiene temas claros y oscuros.

Referencias visuales: manuales de montaje bien ilustrados; ayudas visuales de fabricantes de impresoras, sin copiar ninguna.

Variantes necesarias: ninguna. PRT-001 y PRT-002 tienen que ser la misma impresora con distinto papel.

Requisitos de coherencia con otros recursos: este estilo, esta luz y esta paleta se usarán después en una serie de fotogramas (marcar un folio, ajustar guías, doblar, montar la caja). Fíjalos aquí.

Consideraciones técnicas: el motivo ocupa el 80 % del encuadre; nada importante a menos de 40 px del borde.

Criterios de aceptación: a 130 px de ancho nadie confunde PRT-001 con PRT-002; el papel sigue un recorrido físicamente posible; no hay ni una letra; PRT-003 enseña dos hojas, no una.
```

---

## Solicitud 4 · Gestos por fotogramas

```text
SOLICITUD DE RECURSO GRÁFICO — CHATGPT

Identificador: ANI-003 y ANI-004 (dos series de fotogramas)

Nombre del archivo:
- ANI-003: fold-booklet-1 a fold-booklet-5
- ANI-004: case-assembly-1 a case-assembly-5

Finalidad: enseñar dos gestos manuales al imprimir y montar un CD. La aplicación pasa los fotogramas uno detrás de otro y pone los botones de pausa y de repetir, así que NO hace falta un GIF: necesito cada fotograma como imagen suelta.

Ubicación dentro de la aplicación: apartado «Cómo se monta» del espacio Imprimir. Se ven a unos 300–400 px de ancho.

Descripción visual detallada:
- ANI-003, doblar el librito: una hoja apaisada el doble de ancha que alta (240 × 120 mm), con la mitad izquierda gris claro y la mitad derecha azul. La mitad azul es la portada. Unas manos doblan la hoja por el centro y la portada queda por FUERA.
- ANI-004, montar en la caja: una caja de CD transparente abierta como un libro, con la tapa a la izquierda. El librito cuadrado azul, ya doblado, entra en la tapa deslizándose por debajo de las pestañas semicirculares.

Elementos obligatorios: mismo encuadre, misma luz y mismos objetos en todos los fotogramas de una serie; sólo cambia lo que se mueve. Manos con cinco dedos.

Elementos que deben evitarse: texto, números, flechas y líneas de movimiento; relojes, anillos o mangas llamativas; marcas; cambios de color o de tamaño entre fotogramas; fondo que varíe.

Perspectiva: ANI-003, desde arriba con unos 60° de inclinación. ANI-004, tres cuartos desde arriba, unos 45°.

Estilo artístico: fotografía de producto realista, con la misma mesa de madera clara y la misma luz suave que la foto adjunta (`front-cassette`). Nada de ilustración.

Paleta: papel blanco y madera clara, como en la foto adjunta. La portada del librito es azul #1592D0. Piel de tono medio.

Dimensiones: 1200 × 900 px cada fotograma.

Relación de aspecto: 4:3.

Formato recomendado: PNG, un archivo por fotograma. Si es más fiable, una sola lámina con los fotogramas en fila, del mismo tamaño y sin separación.

Fondo transparente o sólido: la mesa de madera de la foto adjunta.

Referencias visuales: la foto adjunta (`front-cassette`).

Variantes necesarias: ninguna.

Requisitos de coherencia con otros recursos: tienen que parecer de la misma sesión que la foto adjunta.

Consideraciones técnicas: el objeto fijo (mesa, caja) debe caer en los mismos píxeles en toda la serie; si no, la animación tiembla.

Duración: 1 segundo por fotograma; el último se queda 2 segundos.

Número de fotogramas: ANI-003, 5. ANI-004, 5.

Etapas del movimiento:
- ANI-003: 1) hoja abierta, las dos mitades a la vista; 2) la mitad izquierda se levanta por DETRÁS; 3) hoja en forma de tienda, con la portada azul hacia fuera; 4) doblada del todo, con la portada azul arriba; 5) un dedo repasa el pliegue.
- ANI-004: 1) caja abierta y vacía, librito a la derecha; 2) librito alineado con la tapa; 3) entra hasta la mitad por debajo de las pestañas; 4) entra del todo; 5) caja cerrada, con la portada azul vista a través de la tapa.

Posición inicial: la del fotograma 1 de cada serie.

Posición final: la del último fotograma de cada serie.

Elementos inmóviles: la cámara, la mesa y la luz en todas; el pliegue central en ANI-003; la mitad derecha de la caja en ANI-004, salvo al cerrarla en el fotograma 5.

Tipo de bucle: vuelve del último fotograma al primero, sin transición.

Acciones que deben mostrarse con precisión: el librito se dobla con la portada hacia FUERA; el librito pasa por DEBAJO de las pestañas, no por encima.

Errores visuales a evitar: dedos de más o fundidos; la hoja doblada por el lado que no es; el librito atravesando el plástico; pestañas que aparecen o desaparecen entre fotogramas.

Criterios de aceptación: vistos seguidos, el objeto fijo no se mueve; el gesto se entiende sin texto; el fotograma 4 de ANI-003 y el 5 de ANI-004 explican el gesto por sí solos, porque son los que se enseñan quietos a quien prefiere no ver animaciones.
```

---

## Solicitud 5 · Bienvenida y pantallas vacías

```text
SOLICITUD DE RECURSO GRÁFICO — CHATGPT

Identificador: ONB-001, EMP-001 y EMP-002 (una colección)

Nombre del archivo:
- ONB-001: welcome
- EMP-001: empty-projects
- EMP-002: empty-burn

Finalidad: recibir a quien abre por primera vez «Disc Studio» (una aplicación para diseñar, imprimir y grabar CDs) y dar carácter a dos pantallas todavía vacías.

Ubicación dentro de la aplicación: ONB-001, ventana de bienvenida, a unos 480 px de ancho. EMP-001, pantalla de inicio cuando no hay proyectos. EMP-002, espacio «Grabar» cuando no hay canciones, a unos 220 px.

Descripción visual detallada:
- ONB-001: bodegón ordenado sobre una mesa: una caja de CD abierta con su librito, un disco con la pegatina puesta, una hoja con marcas de corte en las esquinas y una regla metálica. Todo con el mismo diseño inventado, de formas geométricas grandes. Se entiende el recorrido diseñar, imprimir, montar.
- EMP-001: una caja de CD transparente, vacía y entreabierta, con el hueco del librito esperando.
- EMP-002: un disco virgen sobre su eje, visto de lado y un poco desde arriba, con surcos que recuerdan de forma sutil a una onda de sonido.

Elementos obligatorios: aire alrededor del motivo; un solo foco de atención; el diseño inventado de ONB-001 repetido en librito, disco y hoja.

Elementos que deben evitarse: texto legible, títulos y nombres; artistas, sellos o portadas reales; el logotipo Compact Disc; reflejos de arcoíris exagerados; personas; estilo corporativo plano con manchas de colores.

Perspectiva: ONB-001, desde arriba con unos 50° de inclinación. EMP-001 y EMP-002, tres cuartos.

Estilo artístico: render mate o fotografía de producto muy cuidada, luz suave de estudio desde la izquierda, sombras largas y difusas.

Paleta: neutros grafito #141518, #25262B y #35363C con un acento lavanda #B9A2FF. El diseño inventado de ONB-001 puede sumar coral #EF8A75 y crema #F2E8D5.

Dimensiones: ONB-001, 1200 × 800 px. EMP-001 y EMP-002, 720 × 480 px (o el doble).

Relación de aspecto: 3:2.

Formato recomendado: PNG.

Fondo transparente o sólido: ONB-001, sólido #1B1C20. EMP-001 y EMP-002, transparente, porque se ven sobre temas claros y oscuros.

Referencias visuales: fotografía de producto de sellos independientes y de estudios de diseño editorial.

Variantes necesarias: ninguna.

Requisitos de coherencia con otros recursos: si ya existe el símbolo de la marca (BRD-001), puede salir pequeño grabado en el disco de EMP-002. Si no, déjalo liso.

Consideraciones técnicas: EMP-001 y EMP-002 tienen que leerse a 220 px y sobre #FFFFFF y #141518; bordes limpios, sin halo.

Criterios de aceptación: las tres parecen de la misma sesión; no hay texto; EMP-001 y EMP-002 funcionan en claro y en oscuro.
```

---

## Solicitud 6 · Fondos para plantillas nuevas

La galería ya tiene 95 plantillas dibujadas con código. Estos fondos dan
para seis colecciones que piden pintura o fotografía. Son **recursos dentro de
plantillas editables**: el título, el artista y la lista de canciones los pone
la aplicación encima. Al recibirlos, Claude Code crea la plantilla de cada uno y
añade su ficha al manifiesto.

```text
SOLICITUD DE RECURSO GRÁFICO — CHATGPT

Identificador: TPL-001 a TPL-006

Nombre del archivo:
- TPL-001: retro-hifi
- TPL-002: electronica-underground
- TPL-003: jazz-club
- TPL-004: frutiger-aero
- TPL-005: banda-sonora-retro
- TPL-006: ruta-industrial

Finalidad: fondos de plantillas para libritos de CD en «Disc Studio». Encima van, en texto editable, el título, el artista y una lista de 10 a 30 canciones.

Ubicación dentro de la aplicación: galería de plantillas y, a tamaño de impresión, portada y lista de canciones del CD.

Descripción visual detallada: para cada uno, una imagen de dos paneles cuadrados pegados. La mitad DERECHA es la portada, con el motivo principal. La mitad IZQUIERDA es la página de la lista: la misma atmósfera, casi vacía, para que se lea el texto.
- TPL-001 Retro Hi-Fi: frontal inventado de un amplificador de los 70, con aluminio cepillado, madera y dos vúmetros de aguja iluminados en ámbar.
- TPL-002 Electrónica underground: nave industrial a oscuras, humo y un haz láser verde muy fino; grano de fotocopia.
- TPL-003 Jazz: composición de papel recortado, con siluetas abstractas de contrabajo y trompeta en azul noche, mostaza y crema.
- TPL-004 Frutiger Aero: cielo limpio, gotas de agua, cristal y hierba muy verde, con brillo de principios de los 2000.
- TPL-005 Banda sonora retro: pintura al gouache de una carretera de noche hacia una ciudad con neones, a la manera de los carteles de cine de los 80, sin personajes.
- TPL-006 Makina y Ruta del Bakalao: collage de discoteca de carretera de los 90, con focos, hormigón, altavoces apilados y tinta flúor naranja y azul.

Elementos obligatorios: zona tranquila de al menos el 40 % en la portada para el título; página de la lista con contraste bajo y uniforme.

Elementos que deben evitarse: texto, letras y números; caras o personas reales; portadas, logotipos, discotecas o marcas reconocibles; imitar la obra de un artista concreto; elementos importantes sobre la línea central, por donde se dobla.

Perspectiva: la que pida cada motivo.

Estilo artístico: el descrito para cada uno; cada colección con mano propia, no seis variaciones del mismo filtro.

Paleta: la descrita para cada uno, con dos o tres colores dominantes.

Dimensiones: 2976 × 1536 px (246 × 126 mm con 3 mm de margen de corte, a unos 300 ppp).

Relación de aspecto: 1,95:1. Si no puedes, entrega 1536 × 1024 px y centra lo importante en una franja de 1536 × 787 px.

Formato recomendado: PNG.

Fondo transparente o sólido: sólido.

Referencias visuales: los géneros descritos, no obras concretas.

Variantes necesarias: ninguna en la primera entrega.

Requisitos de coherencia con otros recursos: ninguno entre ellos; cada uno es una edición distinta.

Consideraciones técnicas: se imprime, así que evita negros absolutos muy extensos y ruido digital; deja 6 mm sin nada importante en todo el borde.

Criterios de aceptación: un título grande en blanco o en negro se lee sobre la portada; una lista de 20 canciones se lee sobre la mitad izquierda; nada importante cae en el centro ni en el corte.
```

---

## Solicitud 7 · Voltear la hoja y meterla en el cajón

Sale de un GIF que trajo el usuario: el recorrido es bueno (se voltea por el lado
largo, las pegatinas quedan en espejo y la de arriba entra primero), pero venía a
356 px, con el logotipo del fabricante y con las pegatinas dibujadas. Se pide en
láminas de 2 × 2, porque así las cuatro fotos salen con la misma cámara, y con la
hoja en blanco: la app pinta encima las pegatinas reales, como en `feed-photo.js`,
y sirve para cualquier formato. Hay que medir las cuatro esquinas de la hoja en cada
foto. Se adjuntan el GIF y `front-cassette`. Sustituye al antiguo «ajustar las guías».

- ANI-005: `flip-sheet-1` a `-4`. La que se ve quieta es la 4.
- ANI-002: `load-cassette-1` a `-4`. La que se ve quieta es la 3.

```text
Quiero rehacer el GIF que te adjunto con más calidad, para las instrucciones de mi app. Te adjunto también una foto de la impresora.

Esta vez no hagas un GIF. Dame 2 imágenes PNG de 1536 × 1024, en archivos separados: flip-sheet y load-cassette. Cada una es una cuadrícula de 2 × 2, con 4 fotos del mismo tamaño pegadas entre sí, sin bordes, separación ni números. Mi programa las recorta y las pasa seguidas, de izquierda a derecha y de arriba abajo.

IGUAL EN LAS 8 FOTOS
- Fotografía realista, con las mismas manos, la mesa de madera clara y la luz suave de la foto de la impresora.
- La hoja es un A4 COMPLETAMENTE EN BLANCO por las dos caras: sin círculos, líneas ni marcas. Los dibujos los pone después mi programa encima.
- La hoja está siempre plana, como una cartulina rígida: no se curva ni se arruga.
- Las manos sólo la tocan por el borde, sin tapar las esquinas.
- Dentro de cada imagen la cámara no se mueve: el fondo cae exactamente en el mismo sitio en sus 4 fotos.

IMAGEN 1: flip-sheet (voltear la hoja)
Vista desde arriba. La hoja, en vertical, ocupa casi todo el alto de la foto. Dos manos la sujetan por los lados largos y le dan la vuelta como se pasa la página de un libro, siempre en el mismo sentido. El borde de arriba sigue arriba todo el rato.
1) De frente, plana.
2) Girada unos 50°: se ve la cara de delante, estrecha por la perspectiva.
3) Girada unos 130°: ya se ve la cara de detrás, también estrecha.
4) Vuelta del todo: plana otra vez, por la cara de detrás.

IMAGEN 2: load-cassette (meterla en el cajón)
La impresora es la de la foto adjunta, una HP OfficeJet Pro 9010, pero SIN logotipo, nombre ni modelo. Usa el mismo encuadre que esa foto: de cerca y desde arriba, con el cajón de papel ocupando casi toda la imagen. No hace falta que salga la impresora entera.
1) El cajón abierto y vacío, con las dos guías del papel separadas.
2) Dos manos meten la hoja, tumbada y con un lado corto hacia la impresora. Va por la mitad.
3) La hoja, ya dentro del todo. Las manos arriman las dos guías hasta tocar sus bordes, sin doblarla.
4) Una mano empuja el cajón hacia dentro, a medio cerrar. Se sigue viendo el trozo de hoja que asoma.

EVITA: logotipos, letras y números; la pantalla encendida; flechas; hoja impresa o varias hojas; dedos de más; anillos y relojes; plantas y otros objetos; que algo aparezca o desaparezca de una foto a la siguiente.
```

---

## Solicitud 8 · Ondas de los temas

Dónde van, probado con bocetos en los cuatro temas:

- **En el ordenador**, una franja de unos 150 px de alto en la cabecera de Inicio, a
  la derecha del título y difuminada hacia él y hacia abajo. Inicio baja unos 50 px.
- **En el móvil**, dentro de la barra superior, atenuada, a la derecha del nombre. No
  ocupa sitio.
- **Nunca** en el lienzo ni detrás de un texto: detrás del texto no se lee, y detrás de
  los proyectos recientes tapa los nombres.

Graphite Studio se queda liso, porque es el de serie y tiene que mandar el diseño del
usuario. El de Swiss Edition (círculos y barras) es geometría simple: se dibuja con
código. Al integrarlas, quitar THM-001 y THM-002 del manifiesto y cambiar
`applyThemeArt` (`art.js`), `--art-topbar` y `--art-surface` por una sola variable.

```text
Necesito 4 fondos abstractos de ondas, uno para cada tema de color de mi app. Hazlos de uno en uno, en archivos separados: PNG de 1536 × 1024.

IGUAL EN LOS 4
- El dibujo llena toda la imagen, de borde a borde, sin motivo central ni viñeteado. Los difuminados los hago yo después.
- Los voy a recortar en tiras horizontales muy anchas y bajas, así que tienen que quedar bien también en una franja de 1536 × 300.
- Las ondas cruzan la imagen de lado a lado, grandes y fluidas, sin detalles pequeños.
- Usa exactamente los colores que te doy, sobre todo el del fondo: tiene que fundirse con el de la app.

1) acid-waves
Líneas gruesas que serpentean en paralelo, hipnóticas, como en un flyer de fiesta rave de los 90. Se ensanchan y se estrechan al curvarse. Sólo dos tintas planas: fondo #101010 y líneas #D0FA39. Bordes nítidos, sin degradados ni relieve.

2) analog-waves
Franjas anchas y paralelas que se curvan juntas en una onda amplia, como en la publicidad de equipos de música de los años 70. Colores, en este orden: #EBA65D, #D9793F, #A94F2F, #6F3A2A y #46382C, sobre fondo #211F1B. El grupo se repite, con un hueco de fondo entre medias, hasta llenar la imagen. Colores planos, con un grano de papel impreso casi imperceptible.

3) titanium-waves
Líneas finas y muy juntas, como las curvas de nivel de un mapa o las ondas que salen de un altavoz. Azul acero #68B8F5, unas más intensas que otras, sobre fondo #111820. Precisas y técnicas, sin brillos ni neón.

4) pearl-waves
Pliegues suaves de seda nacarada, muy claros y con poco contraste. Fondo #F7F8FA, con reflejos lavanda #C5CAF0, rosa #F0D3E6 y aguamarina #C6EAEC. Delicado y luminoso, sin zonas oscuras.

EVITA: texto, letras, logotipos, caras y símbolos; discos, notas musicales y ecualizadores; efecto 3D brillante; marcas de agua.
```

---

## Registro

- Primera versión: seis solicitudes redactadas.
- Las solicitudes 2 a 6, juntas en un solo prompt para ChatGPT, con el orden y la
  forma de trabajar: `docs/rediseno/prompt-chatgpt.txt`. Entregado al usuario. Se
  conserva como estaba; lo que vale ahora son las solicitudes de este archivo.
- Marca recibida (símbolo «ds» en PNG transparente y lámina de usos). El símbolo se ha
  vectorizado a partir del PNG; coincide al 99 %. El nombre pasa de «disc studio.» a
  «Disc Studio», como en la lámina, con contornos de DM Sans 800. Pendiente de que
  se dé por buena para pasarla a «Validado».
