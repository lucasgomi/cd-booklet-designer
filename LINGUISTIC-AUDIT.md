# Auditoría lingüística de la versión 4.0

Revisión de los textos de Disc Studio en castellano, valenciano e inglés. Los criterios y el
glosario están en [LANGUAGE-GUIDE.md](LANGUAGE-GUIDE.md).

| | |
|---|---|
| Revisión auditada | `1684b6cd0e2795823574a767850a835c801b3254` (4.0.0 publicada) |
| Fecha | 25 de diciembre de 2026 |
| Versiones | Web y Windows |
| Publicación | Ninguna: los cambios están en `main`, sin versión nueva |

## Alcance

Textos de la interfaz, menús, descripciones emergentes, nombres accesibles, avisos y errores;
asistentes de proyecto y de pegatinas; diálogos de sonido y de grabación; textos de las hojas
impresas; descripciones de las plantillas; README, manuales, hoja de ruta e historial.

No se han cambiado formatos de proyecto, identificadores internos ni claves guardadas. Los
nombres de los 889 estilos se consideran nombres propios y no se traducen.

## Problemas encontrados

| Problema | Ejemplo | Corrección |
|---|---|---|
| Tono coloquial | «Todas igual de altas, para no andar con el volumen» | «Todas las canciones con la misma sonoridad» |
| Opciones ambiguas | «Guíame» / «Ya sé lo que hago» | «Guiado» / «Directo» |
| Términos distintos para lo mismo | librito, trasera, folio, ordenador | libreto, contraportada, hoja, equipo |
| Terminología de audio imprecisa | «Volumen», «Contraste», «Saturación» | «Sonoridad», «Rango de sonoridad», «Clipping» |
| Terminología de grabación | «Del tirón (Disc-At-Once)» | «Sin interrupciones (Disc-At-Once)» |
| Referencias físicas ambiguas | arriba, abajo, delante, detrás | borde superior, borde inferior, borde de entrada, dorso |
| Errores con texto interno | «No se pudo exportar: ENOSPC…» | «No se ha podido exportar. No queda espacio libre en el disco.» |
| Restos sin traducir | «Print the roja X…» | «Print the red X…» |

En el diccionario de los paneles hay 971 textos nuevos o reescritos y 954 retirados, sobre 2612.
Se han eliminado 38 claves del armazón que ya no se usaban.

## Errores técnicos encontrados y corregidos

1. **Los títulos del usuario podían traducirse.** Con la aplicación en inglés, una regla del
   traductor convertía «Artistas de Ejemplo» en «Artistas of Ejemplo» en la interfaz. No afectaba
   a los diseños ni a los archivos.
2. **Avisos de varias frases traducidos a medias**, como el resultado de la grabación y las notas
   del diálogo *Grabar CD*.
3. **Textos sin traducir** en inglés y valenciano: color de la X en la prueba de orientación,
   bandas del ecualizador, propuestas de título abreviado, recuento de estilos, «actual» y «sin
   conexión», entre otros.
4. **El asistente indicaba papel A4 en las hojas de tamaño Carta.**
5. **El aviso de impresión de la web pedía una sola cara** también en los libretos a doble cara.
6. **Errores internos en pantalla.** Se sustituyen por una explicación (`errorText`) y el detalle
   técnico se envía a la consola o al registro.
7. El botón «CD 1» de *Grabar* medía 22 px de alto en el móvil; ahora mide 24 px como mínimo.
8. Los porcentajes se escribían «55 %» también en inglés.
9. En *Inicio*, a 320 px y con el tema Analog, un botón sobresalía 12 px por un texto nuevo.

## Comprobaciones automáticas nuevas

- `npm test`: mismas claves en los tres idiomas, sin traducciones vacías y con los mismos huecos;
  claves sin usar; textos del HTML iguales a los del diccionario; vocabulario de la guía; avisos de
  varias frases y mensajes de error.
- `npm run check:screens`: avisa si queda español a la vista en inglés o valenciano, incluidos los
  nombres accesibles, y recorre también *Grabar* con canciones y el diálogo *Sonido*.

## Resultados de las pruebas

| Prueba | Resultado |
|---|---|
| `npm test` | 208 correctas, 0 fallidas y 1 omitida (necesita PowerShell) |
| Textos sin traducir (`scripts/ui-texts.js`) | 0 en inglés y 0 en valenciano |
| Recorrido de la aplicación de escritorio en Linux, con una selección de plantillas | 102 pasos, 0 fallos |
| Firefox, 1366 × 768, tres idiomas y tres temas | 111 pantallas por idioma, sin textos cortados. Un aviso interno de `ResizeObserver`, sin efecto visible |
| WebKitGTK 2.52, 390 × 844, tres idiomas y dos temas | 74 pantallas por idioma, 0 problemas |
| `check:screens`: 12 tamaños (de 320 a 2560 px), 3 idiomas y 6 temas | 9504 comprobaciones, 1 fallo, corregido |
| Repetición con la versión final: 320, 390 y 1366 px, 3 idiomas y 2 temas | 528 comprobaciones, 0 problemas |
| `windows-check.yml` (instalar, actualizar, recorrer y desinstalar) | Correcto en `b6f09ab` |

## Traducciones pendientes de revisión humana

La revisión no la ha hecho una persona especialista. Conviene confirmar:

- **Valenciano**: «llibret», «full adhesiu», «vora d’entrada», «sagnat», «fosa», «sostre» (del
  limitador) y «full de calibratge».
- **Inglés**: «back inlay», «adhesive sheet», «front drawer» y «leading edge».
- La documentación solo está en castellano.

## Limitaciones

- La pasada completa de `check:screens` se hizo antes de los tres últimos ajustes (avisos de varias
  frases, porcentajes y el botón de *Inicio*); después se repitieron los casos afectados.
- El proceso de WebKit se cerró varias veces en el equipo de pruebas, que no tiene tarjeta gráfica,
  al arrancar o al abrir la vista 3D. La pasada indicada terminó. No es una prueba de Safari real.
- Las instrucciones de impresión se han contrastado con el código y las imágenes, no con una
  impresora real. La grabación se ha revisado con una grabadora simulada.
- Los nombres accesibles se han comprobado de forma automática, no con un lector de pantalla.
- Los textos de los diálogos del sistema (Windows, iOS y navegadores) no dependen de la aplicación.
