# Disc Studio

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/renderer/assets/brand/logo-horizontal.svg">
  <img src="src/renderer/assets/brand/logo-horizontal-light.svg" width="420" alt="Disc Studio: diseña, imprime, graba">
</picture>

**🌐 Versión web (sin instalar, también en el móvil y sin conexión):** https://lucasgomi.github.io/cd-booklet-designer/

**⬇ Aplicación para Windows:** https://github.com/lucasgomi/cd-booklet-designer/releases/latest

Diseña, imprime y graba CD. Gratis, sin cuentas, sin publicidad y sin
telemetría. Nombre anterior: CD Booklet Designer.

![El espacio Diseñar, con un disco de ejemplo](docs/capturas/disenar.png)

- **Libreto** de 120 × 120 mm, con portada, o de 4 a 16 páginas, y **contraportada** con lomos.
- **Pegatina del disco**, en hojas de 1, 2 o 3 unidades, con un asistente que determina cómo
  colocar la hoja en la impresora.
- **CD de audio**: edición de títulos, normalización de la sonoridad opcional, reparto en
  discos y conversión a WAV de CD o a imagen BIN + CUE. En Windows, también graba el disco.

## Empezar

1. Abre la [versión web](https://lucasgomi.github.io/cd-booklet-designer/) o la
   [aplicación de Windows](https://github.com/lucasgomi/cd-booklet-designer/releases/latest).
2. *Inicio → Proyecto nuevo*: elige el tipo de disco y una plantilla, y añade las canciones
   (archivos de audio, un `.cue`, una lista pegada o una búsqueda en MusicBrainz).
3. En *Diseñar*, modifica los colores, las tipografías, las fotos y las capas.
4. En *Imprimir*, imprime primero la hoja de calibración y después el diseño, **siempre al
   100 %**.
5. En *Grabar*, añade los archivos de audio y convierte o graba el CD.

| | |
|---|---|
| ![Imprimir](docs/capturas/imprimir.png) | ![Grabar](docs/capturas/grabar.png) |

## Guías

- [Manual](docs/manual.md)
- [Imprimir y calibrar la impresora](docs/imprimir.md)
- [Plantillas y estilos](docs/plantillas.md)
- [Procesamiento del audio](docs/audio.md)
- [Problemas frecuentes](docs/problemas.md)
- [Desarrollo](docs/desarrollo.md): compilación, estructura y publicación
- [Guía de estilo lingüístico](LANGUAGE-GUIDE.md)
- [Estado de cada parte](ROADMAP.md)

## Web o Windows

Las dos versiones comparten funciones y proyectos (`.cdbook`), con estas diferencias:

| | Web | Windows |
|---|---|---|
| Diseñar, imprimir, 3D, colecciones | Sí | Sí |
| Móvil y tableta | Sí | No |
| Sin conexión | Después de la primera visita | Sí |
| Guardar en el mismo archivo | En Chrome y Edge; los demás descargan una copia | Sí |
| PDF | Desde el diálogo de impresión | Directo |
| Convertir canciones | Sí: carpeta en Chrome y Edge, ZIP en los demás | Sí |
| Grabar el CD | No: el navegador no tiene acceso a la grabadora | Sí |
| Importar listas por enlace | Deezer; las demás, como texto | Spotify, Deezer, Tidal y YouTube |
| Actualización | Automática | Automática con el instalador; la versión portátil avisa |

La grabación directa **no se ha verificado con una grabadora real**. Haz la primera prueba con
un CD-R de prueba.

## Instalar en Windows

En la [página de versiones](https://github.com/lucasgomi/cd-booklet-designer/releases/latest):

- `Disc-Studio-Setup-x.y.z.exe`: instalador. Se actualiza automáticamente y asocia los archivos `.cdbook`.
- `Disc-Studio-Portable-x.y.z.exe`: no requiere instalación.

Los programas no llevan firma digital de pago y Windows puede mostrar un aviso al abrirlos
([más información](docs/problemas.md#instalar-y-abrir)). Las instalaciones de CD Booklet
Designer se actualizan a Disc Studio y conservan los proyectos.

La versión instalada busca actualizaciones al iniciarse y cada 4 horas, las descarga y las
instala al cerrar. También se pueden buscar en
*Ajustes → Buscar actualizaciones*.

## Privacidad

Los proyectos, las imágenes y los archivos de audio permanecen en el equipo. La aplicación solo
se conecta para descargar tipografías del catálogo, leer las listas cuyo enlace pegues, buscar
en MusicBrainz al pulsar *Buscar* y comprobar si hay una versión nueva.

## Compilar

Con Node.js 20 o posterior:

```bash
npm install
npm start          # aplicación de escritorio
npm run build:web  # versión web, en dist-web/
npm run dist:win   # ejecutables de Windows, en dist/
```

Más información en [docs/desarrollo.md](docs/desarrollo.md). Cambios de cada versión:
[CHANGELOG.md](CHANGELOG.md). Comprobaciones de la 4.0: [AUDIT-4.0.md](AUDIT-4.0.md).

## Licencias

- **El código de la aplicación** es MIT (consulta `LICENSE`). Las tipografías y
  bibliotecas de terceros tienen sus propias licencias: consulta
  `THIRD-PARTY-NOTICES.md`.
- **Tipografías incluidas en la aplicación** (122): licencia SIL Open Font License
  1.1, salvo 7 con Apache 2.0. Ambas permiten redistribuirlas, también
  dentro de una aplicación, siempre que vayan acompañadas de su licencia.
- **Bibliotecas incluidas**: JsBarcode, qrcode-generator, SortableJS,
  html-to-image y Three.js (MIT), y Electron en la aplicación de escritorio. electron-builder
  añade al instalador las licencias de Electron y Chromium.
- `npm install` (`scripts/prepare-vendor.js`) genera
  `src/vendor/THIRD-PARTY-LICENSES.txt` con el texto de todas ellas. Se
  incluye en las dos versiones y se consulta en **ⓘ → Acerca de y
  licencias** (en escritorio también en Ayuda).
- **Tipografías que se descargan**: no se redistribuyen: se descargan de su
  origen al elegirlas.
  - Las de Google Fonts y Fontsource son libres (OFL, Apache, UFL, CC0…).
  - Las de Fontshare usan la ITF Free Font License o la OFL.
  - Todas permiten diseñar e imprimir portadas gratis, incluso para
    venderlas; lo que no permiten es vender las propias tipografías.
  - El explorador muestra el origen y la licencia de cada una.
