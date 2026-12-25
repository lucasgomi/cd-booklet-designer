# El audio, del archivo al CD

Todo lo de escuchar, guardar y grabar pasa por el mismo sitio
(`src/renderer/disc-audio.js`), así que lo que se compara en «Sonido» es lo que acaba en
el CD. Los archivos originales sólo se leen.

1. **Descodificar** (`decodeSong`): con el navegador, a la frecuencia original de la
   canción si se conoce; AIFF, con código propio.
2. **Pasar a 44,1 kHz** (`resample` en `src/shared/audio/dsp.js`), sólo si hace falta.
3. **Masterizar** (`master` en `process.js`): recorte → ecualizador → compresor → volumen →
   fundidos → limitador. Sin ajustes no toca ninguna muestra.
4. **16 bits** (`toCdPcm`): con ruido de redondeo sólo si hay que redondear.
5. **Unir las pistas** (`discTracks` y `sectorJoiner`): en sectores de 2352 bytes. Sin
   pausa, lo que no llena el último sector pasa a la canción siguiente, para que un
   directo no haga un chasquido.

Los pasos 2 a 4 van en un proceso aparte (`audio-worker.js`), de canción en canción.
Cancelar lo para de verdad.

## Medidas

`src/shared/audio/measure.js` sigue la norma ITU-R BS.1770 (sonoridad en LUFS y pico real
con sobremuestreo ×4) y EBU Tech 3342 (contraste, LRA). `node scripts/check-audio.mjs` las
compara con las de ffmpeg: coinciden con menos de 0,1 de diferencia.

## Un archivo que ya es de CD

Un WAV o FLAC de 44,1 kHz y 16 bits llega al CD con las mismas muestras. Chrome las
descodifica dividiendo lo positivo entre 32767 y lo negativo entre 32768; `exact16` lo
deshace.

## Lo que cabe

Se cuenta en sectores (75 por segundo) y no en minutos: un CD «de 80» admite 359 847
sectores, 79:57, y cada pista ocupa 4 segundos como poco (`src/shared/disc-image.js`).

## Grabar en Windows

`src/main/burn/imapi-burn.ps1` usa IMAPI2, que viene con Windows. Tiene dos modos:

| Modo | Pausa entre canciones | Cuándo |
|---|---|---|
| Del tirón (Disc-At-Once) | La que se elija, también ninguna | Si la grabadora y el disco lo admiten y la pausa es de menos de 2 s, o si se elige |
| Canción a canción (Track-At-Once) | 2 s como poco: los pone Windows | En los demás casos |

- **Comprobar el CD** lee el índice del disco grabado y mira que estén todas las pistas con
  su duración. No compara el sonido.
- **CD-Text**: IMAPI2 no tiene ninguna función para escribirlo. La imagen BIN + CUE sí lleva
  los títulos, y programas como ImgBurn los graban.

### Qué está probado

| Parte | Cómo |
|---|---|
| Muestras, sectores, `.cue`, reparto y protocolo | Tests automáticos |
| Montaje de la imagen sin pausas con IMAPI2 | `windows-check.yml` en un Windows de GitHub, **sin grabadora** |
| Diálogo de grabar | Navegador, con una grabadora **simulada** |
| Grabar un CD, en cualquiera de los dos modos | **Sin probar en una grabadora real** |
