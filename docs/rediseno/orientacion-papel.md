# Orientación del papel al imprimir pegatinas

Referencia para el motor de impresión (`src/print/pages.js`), los perfiles de
impresora (`src/shared/printers.js`), el asistente y las ilustraciones. Ningún
dibujo ni animación debe enseñar algo que no esté aquí.

## Qué se sabe y qué no

La app **no puede saber** cómo mueve el papel una impresora concreta: ni el
navegador ni Windows lo dicen. Depende del recorrido interno (recto o en «U»),
del modelo y, en las multifunción, de la bandeja elegida. Por eso se averigua
con una hoja marcada y se guarda en un perfil, no se deduce del tipo de bandeja.

## Los cuatro datos

| Dato | Valores | De dónde sale | Qué cambia |
| --- | --- | --- | --- |
| `feed` alimentación | `rear`, `front`, `manual` | Lo dice el usuario | Sólo la explicación y el dibujo |
| `face` cara que recibe tinta | `up` (la que miras al meterla), `down` | Prueba: en qué cara de la cruz sale lo impreso | Pegatinas visibles o hacia el otro lado |
| `arrow` borde donde sale «▲ ARRIBA» | `first` (el que entró primero), `last` | Prueba: junto a la cruz o en el borde contrario | La app gira la página 180° si es `last` |
| `sheet.rotated` cómo metes la hoja | normal (ARRIBA entra primero), girada (ARRIBA entra la última) | Lo elige el usuario, para esa hoja | La app gira la página 180° si está girada |

«ARRIBA» es el borde de la hoja más cercano a la pegatina 1.

## La prueba

1. Cruz a lápiz en un folio, cerca de un borde corto.
2. El folio entra **con la cruz a la vista** y **con ese borde primero**.
3. Se imprime la hoja de prueba **sin giro ni ajuste** (`rotated: false`,
   desplazamiento 0), aunque el perfil ya tuviera otros valores: si no, una
   segunda prueba daría el resultado de la primera, corregido.
4. Se miran dos cosas distintas:
   - ¿Lo impreso está en la cara de la cruz? Sí: `up`. No: `down`.
   - ¿La flecha está en el borde de la cruz? Sí: `first`. No: `last`.
     (Si salió en la otra cara, se mira a contraluz qué borde es.)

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

Son 8; con las 3 alimentaciones, 24 explicaciones. La alimentación no cambia
nada de lo impreso. `test/printers.test.js` las recorre todas.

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
Una hoja empezada se mete igual que la primera vez. «Girada» sirve cuando la
impresora arruga o no coge bien el borde donde ya faltan pegatinas.

## Qué puede enseñar cada ilustración

- La animación de alimentación se elige por `feed`; **no** debe enseñar qué
  cara queda a la vista, porque eso depende de `face`. Lleva un folio en blanco.
- La cara, el borde y la posición de cada pegatina los dibuja
  `src/renderer/feed-diagram.js` con los datos reales de la hoja y del perfil.
