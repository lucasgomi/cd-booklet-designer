# Lista para publicar la 4.0

## Hecho

- [x] Versión 4.0.0 en `package.json` y `package-lock.json`.
- [x] `npm ci`, `npm test` y web compilada en un clon limpio.
- [x] Instalador y portátil compilados y probados en Windows («Comprobar en Windows», con el
      número 3.99.0 para probar la actualización). No se guardan: los definitivos los compila
      `build.yml` al publicar.
- [x] Ninguna incidencia P0 ni P1 abierta ([AUDIT-4.0.md](AUDIT-4.0.md)).
- [x] 0 vulnerabilidades en lo que se distribuye.
- [x] Manuales, licencias, CHANGELOG y ROADMAP al día.
- [x] Notas de la versión (abajo).

## Solo lo puedes hacer tú

Unos 20 minutos, con la 4.0.0 ya publicada. Lo que falle sale en una 4.0.1.

1. **iPhone con papel normal.** Imprimir → Hoja de calibración. En el menú que sale, «Imprimir».
   La regla de 150 mm tiene que medir 150 mm y no puede faltar ningún borde del dibujo.
2. **Pegatina.** Imprimir pegatinas → «Guiado» → la prueba de orientación en papel normal. Ponla al
   trasluz sobre la hoja adhesiva: las X tienen que caer en las esquinas. Después, una pegatina.
3. **Ordenador.** Imprime una carátula desde Chrome sin tocar «Gráficos de fondo»: los colores de
   fondo tienen que salir. Cuadrado de 120 mm.
4. **CD** (Windows y grabadora; mejor un CD-RW). Grabar → tres canciones → «Pausa entre canciones: sin pausa» →
   Grabar CD. Escúchalo en un equipo de música: orden, principio y final de cada canción, y sin
   chasquidos entre ellas.
5. **Instalar encima** de la 3.3.0 en tu ordenador: los proyectos tienen que seguir ahí.

Si algo falla: qué aparato, qué paso y una foto.

## Publicada el 25 de diciembre de 2026

- [x] Aprobación expresa del autor.
- [x] Lanzar `build.yml` sobre `main` con `release: v4.0.0`. Crea la etiqueta, sube los `.exe` y
      publica la web, todo a la vez.
- [x] La web enseña la 4.0.0 en ordenador y móvil, sin errores; los `.exe` se descargan y el
      instalador coincide con `latest.yml`.
- [ ] Ver en un ordenador con la 3.3.0 instalada que ofrece actualizarse.
- [ ] Pegar las notas de abajo en la publicación de GitHub (salió con el texto automático).
- [x] Fecha en `CHANGELOG.md`.

**Si sale mal**: las versiones anteriores siguen en GitHub y se pueden instalar encima. Lo normal
es publicar una 4.0.1 con el arreglo, no borrar la 4.0.0.

## Notas de la versión

> **Disc Studio 4.0**
>
> - **Grabar CD en Windows funciona por fin**, sin pausas si tu grabadora puede. También crea
>   imágenes BIN + CUE.
> - **Sonido**: iguala el volumen de las canciones, ecualiza y recorta silencios, sin tocar tus
>   archivos.
> - **Imprimir**: en iPhone sale a tamaño real y en Chrome, Edge y Firefox ya no se pierden los
>   colores de fondo.
> - Colecciones de varios discos, retoque de fotos, plantillas para compartir y ocho plantillas
>   nuevas que dibujan cada disco de forma distinta.
> - Toda la aplicación en castellano, inglés y valenciano. Tus proyectos de siempre se abren igual.
>
> Windows puede avisar al instalar porque el programa no lleva firma de pago. Los cambios, en
> [CHANGELOG.md](CHANGELOG.md).
