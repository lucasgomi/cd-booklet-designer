# Auditoría de la versión 4.0

## Resumen

**Veredicto: APTA CON LIMITACIONES DOCUMENTADAS.**

No queda ninguna incidencia P0 ni P1 abierta. Las pruebas pasan, los proyectos antiguos se
abren sin perder nada y el instalador se ha instalado, actualizado, recorrido y desinstalado en
un Windows de verdad (el de GitHub Actions).

La limitación es de hardware: **nadie ha grabado todavía un CD, ni ha impreso en papel, ni ha
usado un iPhone real con esta versión.** Lo que hay que mirar a mano está en
[RELEASE-CHECKLIST-4.0.md](RELEASE-CHECKLIST-4.0.md).

| | |
|---|---|
| Commit auditado | `58cab97eb01cdabaf4b5733a067f9464f1a90d14` |
| Versión con la que se compara | 3.3.0 (la publicada) |
| Fecha | 25 de diciembre de 2026 |

### Qué significa cada estado

- **Automática**: verificado mediante pruebas automatizadas, repetibles.
- **Manual**: verificado manualmente, mirando el resultado en un navegador o un archivo.
- **Físico**: verificado con hardware físico.
- **Implementado**: existe, pero no se ha comprobado como se usará de verdad.
- **Pendiente** de verificación. · **No soportado**.

## Entorno y alcance

- Linux (Ubuntu 24.04), Node 22, Chromium con Playwright, **Firefox 153 ESR** y **WebKitGTK**
  (el motor de Safari, no Safari).
- Windows Server de GitHub Actions para la aplicación de escritorio. Sin grabadora ni impresora.
- Electron 45.8.2, electron-builder 26.18.1, electron-updater 6.8.12.
- Código, historial de Git, dependencias, paquetes de Windows, web, datos guardados, audio,
  impresión, seguridad, rendimiento, accesibilidad, idiomas y documentación.

## Funcionalidades

| Función | Estado | Cómo |
|---|---|---|
| 103 plantillas y 889 estilos | Automática | Pintadas en Chromium y Firefox con títulos normales, medianos y larguísimos |
| Portada, interior, contraportada, lomos, CD y libreto de varias páginas | Automática | Recorrido de la aplicación en Linux y Windows |
| Editor de capas, grupos, imanes y deshacer | Automática | `npm test` y recorrido en el navegador |
| Fotos: encuadre y retoque sin tocar la original | Automática | `npm test` |
| Colecciones, plantillas propias, paquetes y tipografías propias | Automática | `npm test` y recorrido en el navegador |
| Guardar, abrir, recuperar y versiones | Automática | Ver «Datos» |
| Exportar PNG, JPEG, SVG y PDF | Automática | Medidas en mm sobre los archivos |
| Vista 3D | Manual | Chromium. En Firefox, solo el aviso de «sin WebGL» (el equipo de pruebas no tiene tarjeta gráfica) |
| Imprimir: medidas y colores del documento | Automática | PDF medido a 600 ppp |
| Imprimir en papel, calibración y pegatinas | **Pendiente** | Hace falta una impresora |
| Imprimir desde iPhone y iPad | **Implementado** | Probado con WebKit; falta un aparato real |
| Medir y masterizar audio | Automática | Comparado con ffmpeg |
| WAV de CD, BIN + CUE y WAV + CUE | Automática | Leídos con bchunk, shntool y cdrdao |
| Imagen de CD con IMAPI2 en Windows | Automática | Montada en Windows, sin grabadora |
| Grabar un CD físico | **Pendiente** | Solo probado con una grabadora simulada |
| Grabar desde la web | No soportado | Los navegadores no llegan a la grabadora |
| MusicBrainz y listas de música | Automática | Con respuestas guardadas; dependen de servicios ajenos |
| Instalar, actualizar desde la 3.3.0, portátil y desinstalar | Automática | Windows de GitHub Actions |
| Web sin conexión | Automática | Chromium, tras una visita |

## Incidencias

Gravedad: P0 pérdida de datos o no arranca · P1 función esencial rota · P2 molesta o parcial ·
P3 menor. «Origen» indica si estaba en la versión publicada.

### A-01 · P1 · «Grabar CD» no arrancaba en Windows · corregida
- **Dónde**: `src/main/burn/imapi-burn.ps1`. **Origen**: versiones 2.1 a 3.3.
- **Causa**: `STATSTG` era ambiguo y el lector de pistas no compilaba.
- **Reproducir**: en Windows, «Grabar» → «Grabar CD…» → grabar: falla antes de tocar el disco.
- **Impacto**: la grabación directa no podía funcionar.
- **Solución**: nombre completo del tipo.
- **Prueba**: la imagen se monta en Windows en cada cambio (`windows-check.yml`). Falta un CD real.

### A-02 · P1 · Imprimir desde la web perdía los colores de fondo · corregida
- **Dónde**: `src/print/print.html`. **Origen**: todas las versiones web publicadas.
- **Causa**: Chrome, Edge y Firefox quitan los fondos si la página no pide conservarlos.
- **Reproducir**: imprimir una pegatina con «Gráficos de fondo» sin marcar (así viene).
- **Impacto**: pegatinas y libretos con zonas en blanco.
- **Solución**: `print-color-adjust: exact`.
- **Prueba**: PDF de Chromium sin fondos y de Firefox, antes y después; test en
  `test/print-options.test.js`. [Imagen](docs/auditoria/imprimir-colores.jpg).

### A-03 · P1 · En el iPhone se imprimía encogido y cortado · corregida, falta un iPhone
- **Dónde**: `src/web/share-print.js`. **Origen**: 3.2 y 3.3.
- **Causa**: Safari añade sus márgenes y una web no puede quitarlos.
- **Reproducir**: imprimir desde Safari en un iPhone (se vio en una captura real).
- **Impacto**: pegatinas descolocadas y cortadas.
- **Solución**: el PDF exacto va al menú del sistema, donde se toca «Imprimir».
- **Prueba**: WebKit y medidas del PDF. **Pendiente en un aparato real.**

### A-04 · P1 · El asistente de pegatinas se salía por un lado en el iPhone · corregida
- **Dónde**: `src/renderer/design-pics.js`. **Origen**: 3.3.0.
- **Causa**: el diseño tomaba el ancho de su caja y encima se ampliaba.
- **Reproducir**: iPhone de 390 × 844, «Imprimir pegatinas»: 457 px de contenido en 356.
- **Impacto**: dos barras de desplazamiento y el dibujo de la pegatina en blanco.
- **Solución**: tamaño propio, no el de la caja.
- **Prueba**: WebKit, los 13 pasos, 356 de 356 px. [Imagen](docs/auditoria/iphone-asistente.jpg).

### A-05 · P2 · Los pasos del asistente no cabían · corregida
- **Dónde**: `styles/spaces.css`. **Origen**: 3.0 a 3.3.
- **Causa**: la barra de pasos no podía encoger. **Reproducir**: móvil de 320 px, o el último
  paso a 390 px. **Impacto**: los primeros pasos quedaban fuera.
- **Solución**: los pasos se reparten el ancho. **Prueba**: `npm run check:screens`.

### A-06 · P2 · Texto «Imprimir desde el {device}» · corregida
- **Dónde**: `src/web/share-print.js`. **Origen**: solo en desarrollo.
- **Causa**: un hueco con nombre que el traductor no rellena. **Reproducir**: imprimir desde un
  iPhone. **Impacto**: texto roto. **Solución**: hueco numerado. **Prueba**:
  `test/translator.test.js` impide repetirlo.

### A-07 · P2 · A 320 px se cortaban tipografías, 3D, avisos y licencias · corregida
- **Dónde**: `app.css`, `styles/shell.css`. **Origen**: visto en desarrollo; no se ha
  comprobado en la 3.3.0.
- **Causa**: filas y botones que no podían partirse. **Reproducir**: móvil de 320 px.
- **Impacto**: «Cancelar» y algunas pestañas, fuera de la vista. **Solución**: ahora se parten.
- **Prueba**: `npm run check:screens`. [Imagen](docs/auditoria/movil-320.jpg).

### A-08 · P2 · En Safari, los desplegables ensanchaban el panel · corregida
- **Dónde**: `app.css`. **Origen**: 3.3.0.
- **Causa**: una opción larga se sale de su caja en WebKit. **Reproducir**: Safari, «Grabar» o la
  parte «CD». **Impacto**: el panel se movía de lado entre 7 y 21 px. **Solución**: el
  desplegable recorta su propio texto, con puntos suspensivos. **Prueba**: WebKit, 222 pantallas.

### A-09 · P2 · Un título mediano salía cortado en «Collage» · corregida
- **Dónde**: `src/shared/fit-headings.js`. **Origen**: 3.2 y 3.3.
- **Causa**: no se comprobaba el alto de los títulos inclinados. **Reproducir**: plantilla
  Collage con «Canciones para un Verano Eterno». **Impacto**: primera línea cortada, también en
  papel. **Solución**: se mira si caben en su hueco. **Prueba**: las 103 plantillas con tres
  títulos, antes y después: solo cambia ésta.

### A-10 · P3 · Controles bajos para el dedo · corregida
- **Dónde**: `styles/spaces.css`. «La impresora no coge bien este borde» medía 20 px de alto y el
  buscador de estilos, 23. **Origen**: 3.1 a 3.3 el primero. **Prueba**: `npm run check:screens`.

### A-11 · P3 · La hoja parpadeaba al entrar en Imprimir · corregida
- **Dónde**: `src/renderer/print-parts.js`. Se ajustaba un fotograma tarde. **Origen**: 3.0 a 3.3.
  **Prueba**: WebKit.

### A-12 · P3 · Código que ya no usaba nadie · corregida
- Doce funciones y varios estilos, quitados uno a uno tras buscar sus usos. **Prueba**: `npm test`
  y recorrido completo.

### A-13 · P3 · La prueba de las ondas fallaba en ventanas pequeñas · corregida
- **Dónde**: `src/renderer/smoke.js`. Era fallo de la prueba, no de la aplicación: pedía cubrir un 10 % y
  las líneas finas de Titanium cubren un 8,4 % en una ventana de 1024 px. Ahora pide un 4 %; sin
  pintar es 0. **Prueba**: recorrido en Windows.

### A-14 · P3 · `cdrdao` no lee un `.cue` con acentos · abierta, a propósito
- **Causa**: el archivo lleva la marca UTF-8 que los programas de Windows necesitan para los
  acentos. **Impacto**: solo quien use `cdrdao` en Linux. **Salida**: quitar la marca con un editor.

### A-15 · P3 · En la hoja de prueba girada, la regla pisa el círculo 1 · abierta
- **Impacto**: ninguno en las pegatinas: es una hoja de prueba en papel normal, y se lee.

### A-16 · P3 · Herramientas de compilar con avisos de seguridad · abierta
- `npm audit` da 1 aviso alto (`tar`) y 6 moderados en la cadena de electron-builder. **No van
  dentro de la aplicación** y no hay versión estable que los corrija. En lo que se distribuye: **0**.

## Resultados

### Pruebas

| Prueba | Resultado |
|---|---|
| `npm test`, en un clon limpio con `npm ci` | 201 pasan, 0 fallan |
| Recorrido de la aplicación en Linux | 116 pasos, 0 fallos, 0 errores |
| Recorrido de la aplicación instalada en Windows | 104 pasos, 0 fallos, 0 errores |
| Recorrido de principio a fin (canciones → sonido → diseño → guardar → recuperar → imprimir → PNG → WAV) | 12 de 12, en ordenador y en móvil |
| Pantallas: 12 tamaños × 3 idiomas × 6 temas | 9.072 comprobaciones, 0 problemas (`npm run check:screens`) |
| Firefox: 31 pantallas por tema, 3 temas, 2 tamaños | 222 pantallas, 0 problemas |
| WebKit: lo mismo | 222 pantallas, 0 problemas |

El recorrido de escritorio exporta con unas pocas plantillas; las 103 se han probado en los
navegadores, que usan el mismo código.

### Datos

- 314 proyectos creados con las versiones 1.8.0, 2.0.0, 3.0.0 y 3.3.0, uno por plantilla: todos
  se abren con las mismas canciones, datos y ajustes. Uno de cada versión queda como prueba fija.
- Un archivo cortado se repara; uno dañado se recupera de la copia de la aplicación; uno vacío o ajeno
  se rechaza y el proyecto abierto sigue igual.
- Cerrar sin guardar: el trabajo se ofrece al volver.
- La base de datos del navegador de versiones antiguas se convierte sin perder proyectos.

### Impresión

Medido en el PDF a 600 ppp, sin pasar por papel:

| | Debe medir | Mide |
|---|---|---|
| Pegatina | 117 mm | 116,996 a 117,001 mm |
| Centro de cada pegatina | – | a 0,15 mm como mucho |
| Libreto | 120 mm | 120,0 mm |
| Contraportada | 151 mm, lomos de 6,5 | 151,0 y 6,5 mm |
| PNG a 150, 300 y 600 ppp | 120, 240 y 117 mm | a 0,07 mm como mucho |

### Audio

- Volumen, contraste y pico real coinciden con ffmpeg en cuatro señales (44,1, 48 y 96 kHz).
- Normalizar a −14 LUFS da −14,0 medido con ffmpeg. El limitador respeta el techo de −1 dBTP y
  ninguna muestra se recorta.
- Un WAV de CD llega al disco con las mismas muestras, en Chromium y en Firefox.

### Rendimiento

En [docs/rendimiento.md](docs/rendimiento.md). Frente a la 3.3.0, el tirón más largo al
autoguardar baja de 3,97 a 0,29 s. La memoria se estabiliza al repetir 30 veces cada acción. Los
programas de Windows pesan más (el instalador, de 96 a 122 MB) por la versión nueva de Electron.

### Seguridad

- Sin credenciales, rutas personales ni datos privados en el código, el historial ni los paquetes.
- Ventanas aisladas (`sandbox`, `contextIsolation`, sin `nodeIntegration`), canales que solo
  atienden a la página de la aplicación, rutas y parámetros comprobados, y solo enlaces `https`.
- En el `.exe` están cerradas las puertas de Electron (ejecutar como Node, `NODE_OPTIONS`,
  inspector) y se comprueba la integridad del código.
- Los paquetes de plantillas son solo datos: nunca se ejecutan.
- Sin telemetría. La aplicación se conecta solo para tipografías del catálogo, listas, MusicBrainz y
  actualizaciones.
- Los programas **no llevan firma de pago**. Windows avisa al abrirlos; qué hacer, en
  [docs/problemas.md](docs/problemas.md).

### Pantallas, idiomas y accesibilidad

- 320 × 568, 375 × 667, 390 × 844, 393 × 852, 430 × 932, 768 × 1024, 844 × 390, 1024 × 768,
  1280 × 720, 1366 × 768, 1920 × 1080 y 2560 × 1440.
- Graphite Studio, Analog, Acid Disc, Titanium, Swiss Edition y Pearl; contraste comprobado con
  un test. Castellano, inglés y valenciano, sin textos por traducir.
- Se recorre con el teclado, los controles tienen nombre y el zoom del navegador no se bloquea.
  No se ha probado con una persona que use lector de pantalla.

## Compatibilidad

| | Estado |
|---|---|
| Windows 10 y 11, instalador y portátil | Automática, en el Windows de GitHub Actions. Falta un ordenador de casa |
| Web en Chromium (Chrome) | Automática |
| Web en Edge | Mismo motor que Chrome; no se ha abierto Edge |
| Web en Firefox | Automática en Firefox 153 para Linux; el 3D, pendiente |
| Web en Safari de Mac | Automática con WebKitGTK; falta Safari real |
| iPhone y iPad | Con WebKit y tamaño de iPhone; **falta un aparato real** |
| Android | Tamaños de móvil en Chromium; falta un aparato real |
| Sin conexión | Automática en Chromium |
| macOS y Linux como programa | No soportado: ahí, la web |

## Pruebas físicas

Hechas con esta versión: **ninguna**. Pendientes, con instrucciones en la
[lista](RELEASE-CHECKLIST-4.0.md): imprimir desde un iPhone, calibrar una impresora, imprimir una
pegatina y grabar un CD.

## Limitaciones

- La web no graba discos; guarda los WAV o la imagen para otro programa.
- Sin pausas entre canciones solo si la grabadora admite Disc-At-Once.
- IMAPI2 no escribe CD-Text: para eso, la imagen BIN + CUE con otro programa.
- En la web, de las listas de música solo funciona Deezer; las demás, en el escritorio o pegadas.
- El PDF sale en RGB: no hay CMYK ni PDF/X.
- En iPhone se imprime pasando por el menú del sistema; Safari no deja otra forma exacta.
- Los manuales están solo en castellano.

## Riesgos que quedan

| Riesgo | Qué lo limita |
|---|---|
| Que alguna grabadora real falle | La imagen se comprueba en Windows y, tras grabar, se compara el índice del CD. Queda la salida por WAV o BIN + CUE |
| Que una impresora descoloque la pegatina | Prueba en papel normal y ajuste guardado por impresora |
| Que iOS cambie su menú de compartir | El PDF se puede guardar e imprimir desde Archivos |
| Que un servicio de música cambie | Se puede pegar la lista a mano |

## Recomendación

Publicarla **después** de imprimir la hoja de calibración desde un iPhone y de grabar un CD
regrabable: son lo único esencial que no se puede comprobar sin los aparatos. Si no hay
grabadora a mano, se puede publicar igual: la 3.3.0, que es lo que hay ahora, no graba, imprime
mal en el iPhone y pierde colores en Chrome.
