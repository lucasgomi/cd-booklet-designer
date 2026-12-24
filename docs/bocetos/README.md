# Bocetos de la interfaz

Tres direcciones para el rediseño. La A es la que está en la app; la B y la C
son capas de estilo que se ponen encima (sólo cambian tokens y unos pocos
componentes), así que cualquiera se puede probar sin tocar nada más.

- **A · Plancha de corte** (en la app): bandeja verde ahumada, la vista previa
  sobre una plancha de corte con cuadrícula en mm, cian de imprenta para lo
  activo y botón principal «de papel». Tema claro y oscuro.
- **B · Fanzine riso** (`b-fanzine-riso.css`): papel blanco, tinta negra,
  rosa flúor y amarillo, bordes gruesos y sombras duras.
- **C · Iridiscente** (`c-iridiscente.css`): azul noche, paneles de cristal y
  el arcoíris de la cara grabada del CD como acento. Títulos en Unbounded.

Para probar una: añade su CSS después de `app.css` en `src/renderer/index.html`.

![Comparativa](comparativa.png)
