# Rediseño: auditoría y mapa de la interfaz

Las capturas de partida (v2.2.0) están en `docs/rediseno/antes/`.

## Qué fallaba antes

1. **Doce destinos al mismo nivel.** Una sola fila de pestañas mezclaba datos,
   diseño, piezas del disco, impresión y grabación. No se veía por dónde
   empezar ni qué iba después.
2. **La pegatina, la contraportada y el libreto se editaban en sitios distintos**, cada
   uno con su vista previa y sus reglas. Con la hoja del CD a la vista no se
   podían usar las herramientas del libreto.
3. **Imprimir estaba repartido** entre «Libreto», «Pegatina», el menú y un aviso
   que salía al exportar. La calibración vivía dentro del diseño.
4. **Diseño y Plantilla se pisaban**: los colores y las letras estaban a tres
   niveles de profundidad.
5. **Tarjetas dentro de tarjetas**, mucho texto de ayuda siempre abierto y
   emojis y signos sueltos como iconos.
6. **Un solo aspecto**, en claro y en oscuro.

## Cómo es ahora

Cuatro espacios. Cada uno enseña solo lo suyo; el proyecto, la selección y los
cambios se conservan al pasar de uno a otro.

| Espacio | Qué hay |
| --- | --- |
| **Inicio** | Nuevo (asistente), abrir, recientes con miniatura y versiones, recuperar, plantillas, temas, accesos a imprimir y grabar |
| **Diseñar** | Raíl de herramientas, panel de la herramienta, tira con las partes del disco, lienzo con reglas y propiedades |
| **Imprimir** | Qué se imprime, vista a escala de la hoja real, papel, impresora, comprobaciones y montaje. Asistente de pegatinas en diez pasos |
| **Grabar** | Reproductor con onda y medidores, lista repartida en CD, datos y registro |

Las partes del disco (portada, interior, páginas, CD, trasera y lomos) son la
misma idea: una **superficie** (`src/renderer/surfaces.js`). La herramienta
elegida trabaja sobre la superficie que se ve.

## Dónde está cada cosa

| Antes | Ahora |
| --- | --- |
| Pestaña Disco | Diseñar → Proyecto |
| Pestaña Canciones (pegar, .cue, audios, Spotify, MusicBrainz) | Diseñar → Canciones |
| Pestaña Plantilla | Diseñar → Plantillas |
| Explorador de estilos | Diseñar → Plantillas → «Explorar estilos», o Ctrl+E |
| Pestaña Diseño: colores y contraste | Diseñar → Colores, y Propiedades |
| Pestaña Diseño: letras | Diseñar → Tipografías, y Propiedades |
| Pestaña Diseño: textos | Diseñar → Texto, y Propiedades |
| Pestaña Diseño: adornos | Diseñar → Elementos |
| Pestaña Diseño: Mis plantillas | Diseñar → Plantillas |
| Pestaña Libreto | Diseñar → Proyecto (páginas y portada) y la tira de partes |
| Contraportada con lomos | Partes «Contraportada» y «Lomos»; ahora se pueden cambiar sus textos y colores |
| Pestaña Imágenes | Diseñar → Imágenes |
| Pestaña Capas | Diseñar → Elementos (añadir), Capas (orden) y Propiedades |
| Pestaña Pegatina: diseño | Parte «CD», con las mismas herramientas |
| Pestaña Pegatina: hoja, usadas, orientación, medidas | Imprimir → Pegatina del CD |
| Cara de la impresora y manual con pictogramas | Imprimir → asistente de pegatinas y perfiles de impresora |
| Exportar PDF | Imprimir, o botón Exportar |
| Hoja de calibración | Imprimir → Hoja de calibración |
| Pestaña Grabar | Espacio Grabar |
| Tema claro, oscuro o automático | Seis temas y automático, en Inicio y en Ajustes |

No se ha quitado ninguna función.

## Sistema visual

- `styles/tokens.css`: todos los valores (color, letra, forma, medidas). Son los
  de Graphite Studio, el tema inicial.
- `styles/themes.css`: Analog, Acid Disc, Titanium, Swiss Edition y Pearl. Cada
  uno cambia tokens y unos pocos detalles de forma. Los componentes son los
  mismos.
- `styles/shell.css` y `styles/spaces.css`: armazón y espacios. `app.css`:
  componentes.
- `test/themes.test.js` comprueba el contraste de los seis.

Dos colores pedidos se han repartido de otra manera para que se lea:

- **Swiss**: el rojo #E63B32 se usa en rellenos y marcas; el texto rojo pequeño
  va en un tono más oscuro.
- **Acid Disc**: #222222 pasa a #1A1A1A y #282828, para separar mejor paneles y
  controles sobre #101010.

## Comparación con las referencias

| Rasgo de la referencia | Estado |
| --- | --- |
| Barra de 58–70 px con marca, espacios, proyecto y Exportar | Hecho |
| Raíl con icono y nombre, panel, tira de partes, reglas en mm, barra inferior | Hecho |
| Propiedades con pestaña de Capas | Hecho |
| Acid Disc: titulares muy pesados y lima | Hecho, con ondas animadas en vez de la textura |
| Analog: bloques separados y vúmetro | Hecho; el vúmetro mide el audio de verdad. Ondas de los setenta en vez del grano |
| Logotipo | Hecho |
| Sangrado | Hecho en pegatina, libreto y contraportada; se elige en Imprimir → Papel |
