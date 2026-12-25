# El audio, del archivo al CD

La escucha, la conversión y la grabación usan el mismo procesamiento
(`src/renderer/disc-audio.js`): lo que se compara en «Sonido» es lo que se graba en el CD.
El procesamiento es opcional y no destructivo: los archivos originales solo se leen.

1. **Descodificar** (`decodeSong`): con el navegador, a la frecuencia original de la
   canción si se conoce; los AIFF, con código propio.
2. **Convertir a 44,1 kHz** (`resample` en `src/shared/audio/dsp.js`), solo si es necesario.
3. **Procesar** (`master` en `process.js`): recorte → ecualizador → compresor → ganancia →
   fundidos → limitador. Sin ajustes, no modifica ninguna muestra.
4. **Convertir a 16 bits** (`toCdPcm`): con *dither* solo si hay que redondear.
5. **Unir las pistas** (`discTracks` y `sectorJoiner`): en sectores de 2352 bytes. Sin
   pausa, las muestras que no completan el último sector pasan a la canción siguiente, para
   evitar chasquidos en los directos.

Los pasos 2 a 4 se ejecutan en un proceso aparte (`audio-worker.js`), canción a canción.
Al cancelar, el proceso se detiene.

## Medidas

`src/shared/audio/measure.js` sigue la norma ITU-R BS.1770 (sonoridad en LUFS y pico real
con sobremuestreo ×4) y EBU Tech 3342 (rango de sonoridad, LRA). `node scripts/check-audio.mjs` las
compara con las de ffmpeg: la diferencia es inferior a 0,1.

| Medida | Unidad | Qué indica |
|---|---|---|
| Sonoridad | LUFS | El nivel percibido de la canción completa |
| Pico real | dBTP | El máximo de la señal reconstruida, también entre muestras |
| Rango de sonoridad | LU | La diferencia entre las partes de menor y de mayor sonoridad |
| Clipping | — | Muestras consecutivas en el máximo digital (0 dBFS) |

La **normalización** iguala la sonoridad (LUFS), no el pico. El **limitador** mantiene el pico
real por debajo del techo elegido.

## Archivos con calidad de CD

Un WAV o FLAC de 44,1 kHz y 16 bits llega al CD con las mismas muestras. Chrome las
descodifica dividiendo lo positivo entre 32767 y lo negativo entre 32768; `exact16` lo
deshace.

## Capacidad

Se calcula en sectores (75 por segundo): un CD de 80 minutos admite 359 847
sectores, 79:57, y cada pista ocupa 4 segundos como mínimo (`src/shared/disc-image.js`).

## Grabar en Windows

`src/main/burn/imapi-burn.ps1` usa IMAPI2, que viene con Windows. Tiene dos modos:

| Modo | Pausa entre canciones | Cuándo |
|---|---|---|
| Sin interrupciones (Disc-At-Once) | La elegida, incluida ninguna | Si la grabadora y el disco lo admiten y la pausa es de menos de 2 s, o si se elige |
| Pista a pista (Track-At-Once) | 2 s como mínimo, añadidos por Windows | En los demás casos |

- **La verificación** lee el índice del disco grabado y comprueba que contiene todas las pistas
  con su duración. No compara el audio.
- **CD-Text**: IMAPI2 no tiene ninguna función para escribirlo. La imagen BIN + CUE sí lleva
  los títulos, y programas como ImgBurn los graban.

### Qué se ha comprobado

| Parte | Cómo |
|---|---|
| Muestras, sectores, `.cue`, reparto y protocolo | Pruebas automáticas |
| Montaje de la imagen sin pausas con IMAPI2 | `windows-check.yml` en Windows (GitHub Actions), **sin grabadora** |
| Diálogo de grabar | Navegador, con una grabadora **simulada** |
| Grabar un CD, en cualquiera de los dos modos | **No verificado con una grabadora real** |
