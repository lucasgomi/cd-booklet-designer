# Disc Studio

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/renderer/assets/brand/logo-horizontal.svg">
  <img src="src/renderer/assets/brand/logo-horizontal-light.svg" width="420" alt="Disc Studio: diseña, imprime, graba">
</picture>

**🌐 Versión web (sin instalar, también en el móvil y sin conexión):** https://lucasgomi.github.io/cd-booklet-designer/

**⬇ App para Windows:** https://github.com/lucasgomi/cd-booklet-designer/releases/latest

Diseña, imprime y graba tus propios CDs. Gratis, sin cuentas, sin publicidad y sin
telemetría. Antes se llamaba CD Booklet Designer.

![El espacio Diseñar, con un disco de ejemplo](docs/capturas/disenar.png)

- **Librito** de 120 × 120 mm, con portada, o de 4 a 16 páginas, y la **trasera** de la caja
  con sus lomos.
- **Pegatina del disco**, en hojas de 1, 2 o 3, con un asistente para acertar cómo se mete la
  hoja.
- **CD de audio**: arregla los títulos, iguala el volumen si quieres, reparte en discos y
  convierte a WAV de CD o a imagen BIN + CUE. En Windows, también lo graba.

## Empezar

1. Abre la [versión web](https://lucasgomi.github.io/cd-booklet-designer/) o la
   [app de Windows](https://github.com/lucasgomi/cd-booklet-designer/releases/latest).
2. *Inicio → Proyecto nuevo*: elige el tipo de disco, una plantilla y trae tus canciones
   (audios, un `.cue`, una lista pegada o una búsqueda en MusicBrainz).
3. En *Diseñar*, cambia lo que quieras: colores, letras, fotos, capas. Lo que ves es lo que se
   imprime.
4. En *Imprimir*, haz primero la hoja de calibración y luego la buena, **siempre al 100 %**.
5. En *Grabar*, trae los audios y guarda o graba el CD.

| | |
|---|---|
| ![Imprimir](docs/capturas/imprimir.png) | ![Grabar](docs/capturas/grabar.png) |

## Guías

- [Manual](docs/manual.md): todo, parte por parte.
- [Imprimir y calibrar la impresora](docs/imprimir.md)
- [Plantillas y estilos](docs/plantillas.md)
- [El audio, del archivo al CD](docs/audio.md)
- [Problemas frecuentes](docs/problemas.md)
- [Desarrollo](docs/desarrollo.md): compilar, estructura y publicar.
- [Estado de cada parte](ROADMAP.md)

## Web o Windows

Es la misma app, con los mismos proyectos `.cdbook`.

| | Web | Windows |
|---|---|---|
| Diseñar, imprimir, 3D, colecciones | Sí | Sí |
| Móvil y tableta | Sí | No |
| Sin conexión | Después de la primera visita | Sí |
| Guardar en el mismo archivo | Chrome y Edge; los demás descargan una copia | Sí |
| PDF | Desde el diálogo de imprimir | Directo |
| Convertir canciones | Sí; en carpeta con Chrome y Edge, en ZIP con los demás | Sí |
| Grabar el CD | No: el navegador no puede | Sí |
| Listas por enlace | Deezer; las demás, pegándolas | Spotify, Deezer, Tidal y YouTube |
| Actualizarse | Sola | Sola la instalada; la portable avisa |

La grabación directa todavía **no se ha probado con una grabadora real**: haz la primera con
un CD-R que no te importe.

## Instalar en Windows

En la [página de versiones](https://github.com/lucasgomi/cd-booklet-designer/releases/latest):

- `Disc-Studio-Setup-x.y.z.exe`: instalador. Se actualiza solo y abre los `.cdbook`.
- `Disc-Studio-Portable-x.y.z.exe`: no instala nada.

Los programas no llevan firma de pago, así que Windows puede avisar al abrirlos
([qué hacer](docs/problemas.md#instalar-y-abrir)). Si tenías CD Booklet Designer, se actualiza
a Disc Studio y conserva tus cosas.

La instalada busca versiones nuevas al arrancar y cada 4 horas, las descarga y las instala al
cerrar. También a mano, en *Ayuda → Buscar actualizaciones…*.

## Privacidad

Tus proyectos, imágenes y audios no salen de tu equipo. La app sólo se conecta para descargar
tipografías del catálogo, leer una lista cuando pegas su enlace, buscar en MusicBrainz
cuando pulsas *Buscar* y, en Windows, mirar si hay una versión nueva.

## Compilar

Con Node.js 20 o posterior:

```bash
npm install
npm start          # la app de escritorio
npm run build:web  # la web, en dist-web/
npm run dist:win   # los .exe, en dist/
```

Más en [docs/desarrollo.md](docs/desarrollo.md). Qué cambia en cada versión, en
[CHANGELOG.md](CHANGELOG.md); qué se ha comprobado de la 4.0 y qué no, en
[AUDIT-4.0.md](AUDIT-4.0.md).

## Licencias

- **El código de la app** es MIT (ver `LICENSE`). Las tipografías y
  bibliotecas de terceros tienen sus propias licencias: ver
  `THIRD-PARTY-NOTICES.md`.
- **Tipografías incluidas en la app** (122): licencia SIL Open Font License
  1.1, salvo 7 con Apache 2.0. Ambas permiten redistribuirlas, también
  dentro de una app, siempre que vayan acompañadas de su licencia.
- **Bibliotecas incluidas**: JsBarcode, qrcode-generator, SortableJS,
  html-to-image y Three.js (MIT), y Electron en la app de escritorio. electron-builder
  añade al instalador las licencias de Electron y Chromium.
- `npm install` (`scripts/prepare-vendor.js`) genera
  `src/vendor/THIRD-PARTY-LICENSES.txt` con el texto de todas ellas. Va
  dentro de la app y de la web, y se puede ver en **ⓘ → Acerca de y
  licencias** (en escritorio también en Ayuda).
- **Tipografías que se descargan**: no se redistribuyen, se piden a su
  origen al elegirlas.
  - Las de Google Fonts y Fontsource son libres (OFL, Apache, UFL, CC0…).
  - Las de Fontshare usan la ITF Free Font License o la OFL.
  - Todas se pueden usar gratis para diseñar e imprimir portadas, aunque
    se vendan; lo que no se puede es vender las tipografías en sí.
  - El explorador muestra el origen y la licencia de cada una.
