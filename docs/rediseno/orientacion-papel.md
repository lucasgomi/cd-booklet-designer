# Orientación del papel al imprimir pegatinas

Referencia para el motor de impresión (`src/print/pages.js`), los perfiles de
impresora (`src/shared/printers.js`), el asistente y las ilustraciones. Ningún
dibujo ni animación debe enseñar algo que no esté aquí.

## Qué se sabe y qué no

La aplicación **no puede saber** cómo mueve el papel una impresora concreta: ni el
navegador ni Windows lo dicen. Depende del recorrido interno (recto o en «U»),
del modelo y, en las multifunción, de la bandeja elegida. Por eso se averigua
con la prueba de las X y se guarda en un perfil, no se deduce del tipo de bandeja.

## Los cuatro datos

| Dato | Valores | De dónde sale | Qué cambia |
| --- | --- | --- | --- |
| `feed` alimentación | `rear`, `front`, `manual` | Lo dice el usuario | Solo la explicación y el dibujo |
| `face` cara que recibe tinta | `up` (la que miras al meterla), `down` | Prueba de las X | Pegatinas visibles o hacia el otro lado |
| `arrow` borde donde sale «▲ ARRIBA» | `first` (el que entró primero), `last` | Prueba de las X | La aplicación gira la página 180° si es `last` |
| `sheet.rotated` cómo metes la hoja | normal (ARRIBA entra primero), girada (ARRIBA entra la última) | Lo elige el usuario, para esa hoja | La aplicación gira la página 180° si está girada |

«ARRIBA» es el borde de la hoja más cercano a la pegatina 1.

## La prueba de las X

La lógica está en `src/shared/print-trial.js` y la recorre
`test/print-trial.test.js` con las cuatro impresoras posibles. No se dibuja nada
a mano ni se gasta ninguna pegatina: se usa la propia hoja.

1. La aplicación enseña cómo meter la hoja y manda una página **sin giro ni ajuste** con
   una X de 8 mm en una esquina (`xSpots`). Ese sitio no toca ningún CD ni como
   está la hoja ni girada 180°.
2. Se mira la hoja con las pegatinas de frente y se dice dónde ha caído:
   - **En su esquina**: así se mete. Se guarda y se acaba la prueba.
   - **En la esquina contraria**: la siguiente X va con la hoja girada.
   - **Por detrás**: la siguiente va con la hoja volteada. En el cajón de delante
     no: ahí es que la hoja se ha metido hacia arriba o está puesta la doble cara. Si
     sale por detrás dos veces seguidas, esa impresora es distinta y sí se voltea.
3. Cada intento lleva otro color, así que no hay duda de cuál es la nueva. Con
   cualquier impresora se acierta en tres como mucho.

La primera forma que se prueba: con el cajón de delante, pegatinas hacia abajo;
por detrás o por la ranura, a la vista, que es lo más corriente. ARRIBA entra primero.

Las hojas simétricas (2 CD en fila, 1 centrado) sin estrenar no tienen un borde de
arriba reconocible (`looksSameTurned`). En ellas la primera X solo dice la cara y
**marca ARRIBA**; la segunda se imprime metiendo primero ese borde.

Al acertar se guarda `face`, `arrow` y `sheet.rotated` de forma que la página salga
**igual que en la prueba**, sin girar (`wayResult`). Si después se mete la hoja por
el otro borde, la aplicación gira la página.

## El papel, en cada navegador

En el **iPhone y el iPad** la web no imprime: pasa el PDF exacto al menú del sistema.
En una captura real de Safari (iPhone, A4) los márgenes son de unos 14 mm arriba y a los
lados y 18 abajo, con la dirección de la web y la fecha impresas: una pegatina llega a
5,5 mm del borde y sale cortada. Además, `height: 100%` no es el alto de la hoja, y lo
centrado sube 1 cm. **Falta comprobar en un iPhone** que desde ese menú sale a tamaño real
(la hoja de calibración lo dice con una regla).

En el **Mac**, al imprimir una página web, WebKit no
respeta el tamaño de `@page` y pinta cada píxel a 0,8 pt en vez de a 0,75: un
cuadrado de 120 mm sale de 128 y, si algo es más ancho que la zona imprimible, lo
encoge todo. Con hojas de 297 mm de alto añade además una en blanco. Por eso ahí
(`webkitPrint` en `src/web/api.js`) cada hoja va en una caja del tamaño que diga el
navegador y reducida justo lo que él amplía. Se centra a lo ancho y se cuelga de arriba,
dando por hecho que el margen de arriba es como los de los lados. Medido con WebKitGTK:
con márgenes de 0 y de 14/14,5/18 mm sale una sola hoja, 120 mm miden 120 y se mueve
menos de 1 mm. En los demás navegadores se imprime la página, con medio milímetro
menos de alto para que el redondeo no eche otra hoja.

## Todas las combinaciones

Giro de la página = `rotated` **o exclusivo** `arrow === 'last'`.

| Cara | Flecha | Hoja | Pegatinas al meterla | Borde que entra primero | Página que se manda |
| --- | --- | --- | --- | --- | --- |
| up | first | normal | a la vista | ARRIBA | sin girar |
| up | first | girada | a la vista | el de abajo | girada 180° |
| up | last | normal | a la vista | ARRIBA | girada 180° |
| up | last | girada | a la vista | el de abajo | sin girar |
| down | first | normal | ocultas (dorso a la vista) | ARRIBA | sin girar |
| down | first | girada | ocultas | el de abajo | girada 180° |
| down | last | normal | ocultas | ARRIBA | girada 180° |
| down | last | girada | ocultas | el de abajo | sin girar |

Son 8 con la bandeja de atrás o la ranura. Con el **cajón de delante** son solo las
4 de `down`: el papel da la vuelta por dentro y se imprime la cara de abajo, así que
las pegatinas van siempre hacia abajo (`facesDown` en `printers.js`). `test/printers.test.js` las recorre todas.

## Girar no es voltear

- **Girar 180° sobre su plano**: la hoja sigue en la mesa y se ve la **misma
  cara**; el borde de arriba pasa a estar abajo y la izquierda, a la derecha.
- **Voltear**: se ve la **otra cara**. Para que ARRIBA siga entrando primero se
  voltea por el lado largo (como la página de un libro): el borde de arriba
  sigue arriba y la izquierda pasa a la derecha.

Consecuencia para los dibujos: con la hoja boca abajo, las siluetas de las
pegatinas se ven **en espejo**. En la hoja de 3 CD, la 1 está arriba a la
derecha; vista por el dorso, arriba a la izquierda.

## Ajuste fino

El desplazamiento se guarda en milímetros **sobre el papel que sale** y se
aplica después del giro, porque lo causa la impresora, no el diseño. El usuario
mide la hoja de prueba con la flecha hacia arriba; si la página se mandó girada,
esa desviación es la contraria en coordenadas del papel. Lo resuelve
`correctOffsets(perfil, dx, dy, girada)`.

## Hojas empezadas

Los huecos usados se guardan en el equipo (`sheet.used`) y nunca se imprimen.
Cada impresión deja en un hueco vacío de la hoja un **código** de cuatro caracteres
(`src/shared/sheet-code.js`): dos son de esa hoja y dos dicen el formato y las
pegatinas gastadas. Escribiéndolo, cualquier equipo sabe qué hoja es y qué queda.
Una hoja empezada se mete igual que la primera vez. «Girada» sirve cuando la
impresora arruga o no coge bien el borde donde ya faltan pegatinas.

## Qué puede enseñar cada ilustración

- Las fotos de la bandeja llevan la hoja **en blanco**. Las pegatinas, su cara y el
  borde los pinta encima `src/renderer/feed-photo.js` con los datos reales de la
  hoja y del perfil; dónde está la hoja en cada foto lo dice
  `src/shared/feed-scenes.js`. Con la ranura manual, que no tiene foto, lo dibuja entero
  `src/renderer/feed-diagram.js`.
- En la bandeja de atrás la hoja entra hacia abajo: el borde que entra primero es
  el de abajo de la foto.
- Los gestos (`feedGuide`) empiezan con la hoja **de frente y como va a entrar**:
  ARRIBA arriba o, si va girada, la pegatina 1 abajo. Luego se voltea por el lado
  largo y así, sin girarla más, llega a la bandeja. Boca arriba no se voltea; si
  además no va girada, no hay gesto que enseñar y sale la foto quieta.
- `test/feed-scenes.test.js` comprueba que en todas las fotos y formatos las
  pegatinas caen dentro de la hoja y en el lado que dice la tabla.
