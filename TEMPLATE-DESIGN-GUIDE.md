# Guía de diseño de plantillas de Disc Studio

## Resumen

Una plantilla se acepta si cumple estas seis condiciones:

1. Su idea se explica en una frase y se reconoce sin color.
2. Portada, contraportada, lomo y disco son del mismo disco.
3. Aguanta una canción, 14 y 30, con títulos largos.
4. Queda completa sin foto.
5. Se puede imprimir en casa y leer.
6. No se parece a otra del catálogo.

Las normas salen de los fallos vistos en la [auditoría](TEMPLATE-ART-AUDIT.md). Los valores de impresión son criterios de partida: faltan pruebas en papel.

## Principios de dirección artística

- **Primero la idea, después el estilo.** «La numeración como ornamento» es una idea. «Moderna y elegante» no.
- **Un recurso protagonista.** Si hay tres, no hay ninguno.
- **Todo lo que se ve hace un trabajo:** ordena, señala, encuadra o cuenta algo. Si se quita y no pasa nada, sobra.
- **El género no es el tema.** La electrónica no obliga a neones, ni el bolero a una rosa.
- **Mundo físico antes que pantalla.** Tinta, papel, cinta o cartel; no botones ni tarjetas.
- **El contenido es del usuario.** Ninguna ciudad, broma, idioma o frase impuesta. Un texto de adorno tiene que poder cambiarse y quitarse.

Ejemplo que funciona: en [`rock-duro`](docs/auditoria-plantillas/familias/rock-duro.jpg), la cinta señala el título y sigue en todas las piezas. Ejemplo que no: en [`lofi`](docs/auditoria-plantillas/familias/lofi.jpg), la luna y las estrellas rellenan.

## Composición editorial

- **Retícula común** a las cuatro piezas, en milímetros.
- **Una entrada clara:** qué se lee primero, segundo y tercero.
- **El espacio vacío se decide.** Media contraportada vacía debajo de una lista de 14 canciones es un fallo; un margen amplio a un lado puede ser un acierto.
- **La lista pertenece a la hoja.** El panel detrás de la lista es el último recurso. Si hace falta, es opaco, tiene sentido como objeto y se ajusta a su contenido.
- **Nada se pisa por accidente.** Un solape buscado se nota; una luna que muerde el nombre, también.
- **El dibujo conoce la pieza:** se compone para 120 × 120, para 138 × 118 y para el círculo. No se estira ni se corta uno en otro.

## Jerarquía tipográfica

- **Dos familias como mucho,** con funciones distintas: carácter para el título, lectura para la lista.
- **Tamaños:**
  - Canciones: 7 pt de objetivo y 6 pt de mínimo.
  - Créditos: 5,5 pt de mínimo, con buen contraste.
  - Artista en portada: al menos 8 pt, también si es largo.
- **Títulos largos,** en este orden: dos líneas, una columna más ancha, menos cuerpo hasta el mínimo. Si hay que cortar, con puntos suspensivos y aviso.
- **Nunca partir una palabra** por falta de ancho.
- **Cifras tabulares** en duraciones y números. El paso de 9 a 10 no mueve los títulos.
- **Caligráficas y góticas, en minúscula.** En el lomo, la segunda letra de la plantilla.
- **Todo el alfabeto:** tildes, eñe, ç, l·l y signos de apertura. Ninguna plantilla los elimina.
- **Letras que no se confundan:** C y O, 5 y S, en los cuerpos que se usan.
- **Concordancia:** «1 canción», «14 canciones».

## Uso del color

- **Paleta corta:** papel, tinta y uno o dos colores. Cada uno con función escrita.
- **Contraste:** 4,5:1 en listas y créditos; 3:1 en títulos grandes. Se mide sobre el fondo real, foto incluida.
- **Los colores de una escena no se reparten al azar.** Si la luna es clara, lo es en todos los estilos.
- **El degradado** vale para describir luz o volumen, o como tinta. No vale de fondo por defecto.
- **Metal:** el dorado impreso es ocre. Se diseña como tinta plana.

## Uso de texturas

- Salen de un proceso reconocible: fotocopia, serigrafía, tampón o papel.
- Tienen dirección y lugar: más desgaste en bordes y dobleces, no puntos repartidos.
- Se usan a 300 ppp a tamaño real y sin repetición visible.
- No bajan el contraste de la letra pequeña.

## Tratamiento fotográfico

- La plantilla decide encuadre, zona de texto y tratamiento, y lo aplica en todas las piezas.
- **Sin foto,** la composición se resuelve con tipografía o color plano. Un gris a rayas o un degradado de relleno no son una versión terminada.
- **Con pocas fotos,** no se repite la misma para llenar huecos.
- El texto sobre foto lleva una zona segura o un bloque de color.
- En duotono, la tinta oscura siempre es la oscura.
- Se prueba con cuatro fotos: retrato, paisaje, imagen oscura e imagen clara.

## Sistemas discográficos

| Pieza | Qué se exige |
|---|---|
| Portada | La idea en su forma más fuerte; se reconoce a 30 mm |
| Contraportada | La lista y el mismo recurso, con otra distribución |
| Lomo | Artista y título legibles; color o señal propia |
| Disco | Diseñado desde el agujero, no la portada recortada |
| Libreto | Una página de letra y otra de créditos |

- Quien vea las piezas separadas tiene que poder juntarlas.
- Coherencia no es repetición: el recurso cambia de escala o de fragmento.
- En una colección cambian el color o la cifra, no la estructura.

## Contenidos variables

Cada plantilla se prueba con:

- 1, 5, 14 y 30 canciones.
- Un título de disco de una palabra y otro de más de 60 caracteres.
- Un artista de más de 30 caracteres.
- Colaboraciones, versiones en directo y paréntesis.
- Títulos en castellano, catalán o valenciano e inglés.
- Con foto y sin foto, y sin año ni duraciones.

Con pocas canciones, la lista crece o el recurso ocupa el sitio. Con muchas, primero cede el dibujo; la letra, al final.

## Requisitos de impresión

- **Medidas:** interior y portada, 120 × 120 mm; contraportada, 151 × 118 mm con lomos de 6,5 mm; pegatina, 117 mm.
- **Sangrado:** el fondo sigue más allá del corte. Un marco pegado al borde delata cualquier desvío.
- **Zona segura:** 4 mm sin texto en los bordes; 2 mm alrededor del agujero, de 15 o de 41 mm según la hoja.
- **Línea mínima:** 0,25 mm; 0,35 mm si va en blanco sobre negro.
- **Fondos oscuros:** sin letra fina ni gris por debajo de 8 pt.
- **Tramas:** separación suficiente para no hacer aguas; se prueban al 100 %.
- **Prueba final en papel:** una impresora de tinta y una láser, si hay las dos. Hasta entonces la plantilla queda como «sin verificar en papel».

## Criterios de originalidad

- **Prueba del gris:** sin color y con otra letra, ¿se distingue de las demás?
- **Prueba del nombre:** quien la ve sin rótulo, ¿sabe describir su idea?
- **Prueba del vecino:** se pone al lado de las tres más parecidas. Si solo cambia el fondo o la letra, es una variante.
- Se parte de un movimiento o un oficio, nunca de una portada concreta. Nada de logotipos, personajes, marcas ni identidades reales.
- El proceso cuenta: se anotan las referencias consultadas y su procedencia.

**Una variante de estilo** entra si cambia algo visible en gris: distribución, imagen o escala. Los cambios de color son paletas, tres o cuatro por familia.

## Patrones que deben evitarse

| Patrón | En su lugar |
|---|---|
| Degradado de dos colores de fondo | Color plano, papel o imagen |
| Panel translúcido redondeado | Lista directa sobre la hoja |
| Estrellas y destellos de relleno | Nada |
| Halos y brillos de neón | Tinta plana |
| Aspecto de aplicación | Un objeto impreso |
| Portada de barras o arcos genéricos | El recurso propio de la familia |
| Sombra y contorno para salvar un texto | Cambiar el fondo o el sitio |
| Papel o cinta dibujados sin textura | Material escaneado |
| Broma fija | Texto editable, apagado de fábrica |
| Paleta repartida por fórmula | Paletas elegidas y miradas |

No son prohibiciones. Cada uno puede usarse si es la idea de la plantilla y se justifica por escrito.

## Procedimiento de revisión y aceptación

1. **Ficha de una página:** idea, público, referencias, paleta, letras, recurso y diferencia con las tres más cercanas. Sin ficha no se dibuja.
2. **Boceto de las cuatro piezas** en gris. Aquí se descarta barato.
3. **Montaje** con el contenido de prueba completo.
4. **Hojas de contacto:** cuatro piezas, contenido variable, con y sin foto, todos los estilos.
5. **Puntuación** con los ocho criterios de la auditoría, por alguien que no la haya diseñado.
6. **Prueba en papel** de contraportada y disco.
7. **Compatibilidad:** los proyectos anteriores salen igual que antes. Si la plantilla cambia la composición, lleva identificador nuevo.

### Umbrales

- Total de **75 o más**.
- Ningún criterio por debajo de **6**.
- Coherencia y adaptación, **7 o más**.
- Ningún fallo eliminatorio.

### Fallos eliminatorios

- [ ] Texto cortado o ilegible con 14 canciones.
- [ ] Canciones por debajo de 6 pt con 30.
- [ ] Portada o disco tomados de otra familia.
- [ ] Hueco de foto vacío a la vista.
- [ ] Texto impuesto que no se puede quitar.
- [ ] Tildes o eñes perdidas.
- [ ] Un estilo que tapa la foto, el título o la lista.
- [ ] Parecido reconocible con una portada o marca real.

### Mantenimiento

- El catálogo se revisa entero una vez al año.
- Si entra una familia que cubre lo mismo que otra, sale la peor, que pasa a heredada.
- El número de plantillas no es un objetivo.
