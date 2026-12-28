# Desarrollo

Necesitas Node.js 20 o posterior.

```bash
npm install        # también prepara tipografías y librerías en src/vendor
npm start          # abre la aplicación
npm test           # pruebas unitarias
npm run smoke      # prueba de la aplicación completa: capturas, PDF y PNG en smoke-out/
npm run check:screens   # la web en 12 tamaños, 3 idiomas y 13 temas: qué se sale o se corta
npm run dist:win   # instalador y portable para Windows en dist/
node scripts/make-icons.js   # regenera los iconos PNG a partir del logo SVG
```

`npm run check:screens` necesita la web compilada (`npm run build:web`) y Playwright. Acepta
`--sizes 390x844,1366x768 --langs es --themes graphite`. `node scripts/check-audio.mjs`
compara las medidas de sonido con ffmpeg.

En GitHub, **Comprobar en Windows** (`windows-check.yml`) compila el instalador y la
portátil, mira lo que llevan dentro (`scripts/check-package.mjs`), actualiza encima de la
última versión publicada, recorre la aplicación instalada y la desinstala. También monta una imagen
de CD con IMAPI2, sin grabadora. Salta al tocar `src/main` o las dependencias, y a mano.

## Estructura

```
src/main/        proceso principal de Electron (archivos, exportación, .cue)
src/renderer/    interfaz del editor (paneles, vista previa, stickers)
src/print/       página que se usa para generar el PDF y el PNG
src/shared/      motor común: modelo, maquetación, textos, códigos
src/shared/templates/   una plantilla por archivo
src/web/         puente window.api de la web y Service Worker (sw.js)
src/renderer/brand/     logo (SVG) e iconos de la aplicación y de la PWA
```

Traducciones: `src/renderer/i18n.js` (`t('clave')` en JS, `data-i18n` en el
HTML) para el armazón; los paneles se escriben en español y se traducen por su
propio texto con `src/shared/i18n/en.js` y `ca.js`. `node scripts/ui-texts.js` dice
qué falta.

## Añadir una plantilla nueva

1. Crea `src/shared/templates/mi-plantilla.js` exportando un objeto con:
   - `id`, `name` y `description`;
   - `defaults`: los valores iniciales de sus ajustes;
   - `presets` (opcional): estilos de un clic, `[{ name, style }]`. Además
     recibe sola unos cuantos de la biblioteca (`src/shared/style-library.js`);
   - `category` (opcional): el grupo en el que aparece en la interfaz;
   - `decorations` (opcional): `[{ key, label }]` con los adornos que se pueden
     ocultar; píntalos con `deco(s, key, elemento)` de `common.js`;
   - `controls`: las secciones y controles del panel de ajustes, con tipos
     `color`, `opacity`, `number`, `font`, `toggle`, `text`, `textarea` y
     `select`. La interfaz se genera sola a partir de ellos;
   - `render(ctx)`: devuelve el elemento del panel de 120 × 120 mm. `ctx`
     trae `style`, `tracks` (ya numeradas y formateadas), `values` (los
     campos `{…}`), `asset()` para las imágenes y `h()` para crear
     elementos. Marca los títulos con la clase `fit` y la lista con
     `fit-v` para recibir los avisos de «no cabe».
2. Regístrala en `src/shared/templates/index.js`.

Para ver un ejemplo, consulta `header-list.js` y `ticket.js`.

Las plantillas sencillas se escriben más cortas con `template()` de
`templates/factory.js`: declaras los colores y las letras
(`colors: [[clave, etiqueta, valor]]`, `fonts: [[etiqueta, prefijo, familia,
grosor, tamaño]]`) y la fábrica crea los valores por defecto, los
controles, las columnas automáticas y dos estilos. Trae también
`photoBox()`, `bgPhoto()` y `photoList()` para las fotos. Mira
`basicas.js`, `foto.js`, `collage.js`, `experimentales.js` y `generativas.js`.

## Publicar una versión de prueba

**Actions → Versión de prueba → Run workflow**, con un número como `v4.2.0-beta.1`. La web se publica en
`/beta/` sin tocar la normal, y en Windows sale como *prerelease*, que solo reciben quienes activan las
versiones de prueba en *Ajustes*. Si una versión de prueba cambia la base de datos local, al volver a la
estable puede que esta no se abra: exporta antes los proyectos.

## Publicar una versión

Para que funcione, el repositorio tiene que ser **público**: la aplicación lee las
releases sin iniciar sesión.

Para publicar una versión nueva: **Actions → Disc Studio → Run
workflow** y escribe la versión (por ejemplo `v1.2.0`). El flujo compila en
Windows, pone ese número de versión y sube los `.exe`, `latest.yml` y los
`.blockmap` que usa el actualizador.

En la misma ejecución se publica la web con ese número. `package.json` solo da el número
al compilar sin etiqueta.
