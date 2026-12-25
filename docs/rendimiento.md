# Rendimiento: medidas

Medido en Chromium sobre la versión web, en la máquina de desarrollo. Los bloqueos
(«tareas largas») están tomados con la CPU frenada ×4, que se parece a un móvil o a un
portátil viejo. No son medidas en aparatos reales.

Proyecto pesado: 99 canciones, 60 capas y 10 fotos de 2400 × 2400 (28 MB).

| Qué | 3.3.0 | Ahora |
|---|---|---|
| Bloqueo más largo al autoguardar | 3 970 ms | 289 ms |
| Bloqueo más largo al cambiar de plantilla | 3 342 ms | 766 ms |
| Bloqueo más largo al abrir | 2 918 ms | 642 ms |
| Leer la lista de 8 proyectos con fotos (sin frenar) | 506 ms | 1 ms |
| Miniatura del proyecto (sin frenar) | 238 ms | 131 ms la primera, 8 ms las siguientes |

Qué se ha cambiado:

- **Fichas aparte** (`cards` en IndexedDB): la lista de proyectos ya no lee los proyectos
  enteros. Se leía en cada autoguardado y al arrancar.
- **Miniatura del proyecto**: la hoja se dibuja tal cual, con las fotos reducidas, en vez
  de copiar los estilos calculados de cada elemento con html-to-image.
- **Miniaturas de la galería**: por turnos de unos 10 ms, no todas en el mismo momento.

Mirado y dejado como estaba:

- **Fugas**: abriendo proyectos, cambiando de espacio y de parte 30 veces, los nodos y la
  memoria se estabilizan. Todas las `createObjectURL` tienen su `revokeObjectURL`.
- **Precarga de módulos** (`modulepreload`): con HTTP/2, 60 ms de latencia y 10 Mb/s la
  primera carga no mejora (1,40 s contra 1,38 s): manda el peso, no las peticiones. Las
  siguientes salen de la caché.
- **Escribir**: unos 45 ms por cambio con 99 canciones, dos fotogramas incluidos.
