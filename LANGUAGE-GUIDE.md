# Guía de estilo lingüístico

Criterios para los textos de Disc Studio: interfaz, avisos, hojas impresas y documentación.
Parte de estas reglas se comprueba con `npm test` (`test/translator.test.js`) y con
`npm run check:screens`, que avisa de los textos sin traducir.

## Identidad

- El nombre es **Disc Studio**, en todos los idiomas y sin abreviar.
- Se describe como «aplicación». «App» solo se usa en la documentación técnica.
- El repositorio, la dirección web y la extensión `.cdbook` conservan el nombre anterior.

## Tono

Profesional, directo, conciso y preciso. El texto debe parecer escrito por una sola persona.

- Imperativo directo: «Selecciona una canción», no «Ahora puedes seleccionar una canción».
- Una idea por frase. Si una frase no aporta información, se elimina.
- Sin exclamaciones, humor, diminutivos ni adjetivos comerciales.
- Sin resultados garantizados: «mejora automáticamente el sonido», «perfecto», «siempre funciona».
- Lo que no se ha verificado se indica: «No se ha verificado con una grabadora real».

| Evitar | Usar |
|---|---|
| ¿Por dónde entra el papel? | Selecciona la alimentación de papel |
| Ya sé lo que hago | Directo |
| Del tirón | Sin interrupciones (Disc-At-Once) |
| Mete la hoja así | Coloca la hoja en esta posición |
| Error: ENOSPC | No queda espacio libre en el disco. |

## Ortografía y formato

| | Castellano | Valenciano | Inglés |
|---|---|---|---|
| Norma | RAE | AVL (formas valencianas: *este*, *eixe*, *servix*) | Británica (*colour*, *centre*, *licence*) |
| Comillas | « » | « » | “ ” |
| Porcentaje | 100 % | 100 % | 100% |
| Decimales | 44,1 kHz | 44,1 kHz | 44.1 kHz |
| Plural de CD | los CD | els CD | CDs |

- Mayúscula solo en la primera palabra y en los nombres propios, también en títulos y botones.
- «Solo» y los demostrativos, sin tilde.
- Punto final en las frases completas (ayudas, avisos, errores). Sin punto en botones, títulos,
  etiquetas y opciones.
- Puntos suspensivos (…) en los botones que abren otra ventana y en las operaciones en curso.
- Espacio entre la cifra y la unidad: 120 mm, 300 ppp, −14 LUFS. Signo × en las medidas.
- Los nombres de botones y secciones, entre comillas en la interfaz y en cursiva en los manuales.

## Glosario

### Diseño

| Castellano | Valenciano | Inglés | Notas |
|---|---|---|---|
| libreto | llibret | booklet | No «librito» |
| portada / interior | portada / interior | cover / inside | |
| contraportada | contraportada | back inlay | La pieza de 151 × 118 mm. No «trasera» |
| última página | última pàgina | last page | La del libreto. No «contraportada» |
| lomo | llom | spine | |
| carátulas | caràtules | covers | Portada y contraportada en conjunto |
| pegatina | etiqueta | label | La del disco |
| sticker | sticker | sticker | La imagen PNG decorativa del diseño |
| plantilla / estilo | plantilla / estil | template / style | El estilo es una combinación de colores y tipografías |
| tipografía | tipografia | typeface, font | La familia. Para el tamaño y el grosor, «letra» |
| capa | capa | layer | |
| sangrado | sagnat | bleed | |
| caja estándar / slim | caixa estàndard / slim | standard / slim case | |

### Impresión

| Castellano | Valenciano | Inglés | Notas |
|---|---|---|---|
| hoja adhesiva | full adhesiu | adhesive sheet | La que contiene las pegatinas |
| cara imprimible | cara imprimible | printable side | La de las pegatinas |
| dorso | dors | back | El papel protector |
| borde superior | vora superior | top edge | Junto a la pegatina 1 |
| borde inferior | vora inferior | bottom edge | El opuesto |
| borde de entrada | vora d’entrada | leading edge | El que se introduce primero |
| bandeja trasera | safata posterior | rear tray | |
| cajón frontal | calaix frontal | front drawer | |
| ranura manual | ranura manual | manual slot | |
| prueba de orientación | prova d’orientació | orientation test | La de las X de colores |
| desplazamiento | desplaçament | offset | |
| hoja de calibración | full de calibratge | calibration sheet | |

### Audio

| Castellano | Valenciano | Inglés | Notas |
|---|---|---|---|
| sonoridad (LUFS) | sonoritat | loudness | El nivel percibido. No «volumen» |
| volumen | volum | volume | Solo el control de reproducción |
| ganancia (dB) | guany | gain | El cambio de nivel que se aplica |
| normalización | normalització | normalisation | Iguala la sonoridad, no el pico |
| pico real (dBTP) | pic real | true peak | No confundir con el pico de muestra (dBFS) |
| rango de sonoridad (LU) | rang de sonoritat | loudness range | No «contraste» |
| clipping | clipping | clipping | No «saturación», que es un ajuste de las fotos |
| limitador / techo | limitador / sostre | limiter / ceiling | |
| compresor | compressor | compressor | De dinámica, no de archivos |
| fundido | fosa | fade | |
| canción / pista | cançó / pista | song / track | Canción, en listas y diseños; pista, en el disco |

### Grabación y proyectos

| Castellano | Valenciano | Inglés | Notas |
|---|---|---|---|
| grabar | gravar | burn | |
| Sin interrupciones (Disc-At-Once) | Sense interrupcions | Uninterrupted | El término técnico se conserva |
| Pista a pista (Track-At-Once) | Pista a pista | Track by track | |
| finalizar el disco | finalitzar el disc | finalise the disc | |
| imagen de disco | imatge de disc | disc image | BIN + CUE |
| grabadora | gravadora | burner | |
| archivo / equipo | fitxer / equip | file / computer | No «ordenador» en la interfaz |
| guardado automático | guardat automàtic | autosave | |

No se traducen: CD-Audio, CD-Text, BIN, CUE, WAV, LUFS, dBTP, IMAPI2 ni los nombres de productos.
Un término que pueda no conocerse lleva una descripción emergente breve.

## Elementos de la interfaz

- **Botones**: verbo que nombra la acción («Exportar PDF», «Añadir canción»). «Seleccionar» para
  objetos y archivos; «elegir» para opciones.
- **Títulos**: describen el contenido o la tarea, sin preguntas.
- **Estados**: gerundio y puntos suspensivos durante la operación («Generando PDF…»), participio
  al terminar («PDF guardado.»). El porcentaje solo se muestra si procede de una medida real.
- **Descripciones emergentes**: añaden información; no repiten la etiqueta.
- **Estados vacíos**: qué falta y cómo añadirlo.
- **Confirmaciones**: la acción, sobre qué se aplica y si se puede deshacer.
- **Nombres accesibles**: contienen el texto visible. Las imágenes decorativas llevan `alt=""`.

### Instrucciones físicas

- Un paso por frase, en el orden en que se realiza.
- Referencias del papel, no de quien mira: «borde superior, junto a la pegatina 1», no «arriba».
- Los contornos dibujados sobre el dorso se identifican como referencia visual no impresa.
- No se describe el funcionamiento de una impresora concreta sin haberlo comprobado: la prueba de
  orientación determina la posición.

### Errores

Qué ha ocurrido, qué consecuencia tiene y qué hacer:

> No se ha podido guardar el proyecto. No queda espacio libre en el disco. Los cambios siguen
> abiertos: prueba con «Guardar como…».

El texto interno de una excepción no se muestra. `errorText(err)` (`src/shared/error-text.js`) lo
sustituye por una explicación y envía el detalle a la consola o al registro.

| Nivel | Uso |
|---|---|
| Información | Operación completada o dato útil |
| Advertencia | El resultado puede no ser el esperado; se puede continuar |
| Error recuperable | La operación no se ha completado y se puede repetir |
| Error crítico | Hay pérdida de datos o de material (CD, pegatinas) |
| Confirmación | Antes de una acción que no se puede deshacer |

## Traducción

- El castellano es el original. Se traduce el significado, no la estructura.
- Frases completas, nunca fragmentos que se unen en el código: el orden y el género cambian.
- Los huecos `{0}` se mantienen y el plural se escribe `[singular|plural]`.
- Valenciano: infinitivo en los botones («Guardar», «Exportar»); «fitxer», «aplicació», «mida».
- Inglés: frases cortas y sin traducir expresiones literalmente.
- Lo que escribe el usuario y los nombres de los estilos no se traducen: llevan `data-raw` o van
  entre « ».

## Antes de añadir un texto

1. Comprueba si ya existe uno equivalente y usa el mismo término.
2. Escríbelo en español en el código y añádelo a `src/shared/i18n/en.js` y `ca.js`.
3. Ejecuta `node scripts/ui-texts.js` (textos sin traducir) y `npm test`.
4. Míralo en los tres idiomas y a 320 px: `npm run check:screens`. Si no cabe, acorta la frase o
   corrige el diseño; no reduzcas la letra ni la ocultes.
