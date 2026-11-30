---
description: Convenciones de la interfaz del cotizador
paths:
  - "src/components/**"
  - "src/app/**/*.tsx"
---

- Mobile-first: se usa sobre todo desde el celular. Controles de al menos 44px de alto, un solo
  camino de columna, ancho máximo `max-w-2xl`.
- Colores solo con los tokens de `@theme` (`bg-marino`, `text-texto-suave`, `border-borde`…). Nada de
  hex sueltos en componentes.
- Todo el estado de la cotización pasa por `conHistorial`/`deshacer` de `src/lib/cotizacion/reducer.ts`.
  Un pedido del intérprete es un solo paso de Deshacer.
- El borrador se guarda en localStorage (`guardarBorrador`) en cada cambio y se recupera al abrir. Los
  campos agregados después de la v1 (`agregados`, `precioManualCentavos`, `desgloseIva`,
  `financiacion`, `tomas`, `contacto`) tienen `default` en el esquema para que un borrador viejo siga
  abriendo.
- Al agregar un producto, el buscador propone el reparto de IVA con `sugerirDesgloseIva(producto,
  catalogo)`: la pala de ese modelo marca la parte con IVA y el resto queda exento. El vendedor lo
  edita o lo saca desde la tarjeta del ítem.
- Los nombres accesibles de la tabla "Contrato de la interfaz" del blueprint son un contrato con
  `tests/e2e/cotizacion.spec.ts`: no se cambian sin cambiar el test en el mismo commit.
- Los componentes nunca importan `src/lib/pdf/**`, `src/lib/catalogo/shopify.ts` ni
  `src/lib/acceso.ts`.
- «Mail al cliente» descarga el PDF y abre el correo del vendedor con `armarMail` (enlace `mailto:`).
  No manda nada por su cuenta: el PDF se adjunta a mano, porque un `mailto:` no lleva archivos.
- Cada producto tiene un selector «Opción de <título>» y el buscador uno de «Agregar a la opción»,
  que decide dónde cae lo próximo que se agregue. Las dos listas salen de `opcionesParaElegir` y
  `etiquetaDeOpcion` (`src/lib/cotizacion/opciones.ts`): «Base (va en todas)», las opciones ya usadas
  y una «Opción n (nueva)», hasta `MAX_OPCIONES`.
- La opción 0 es la base: lo que va igual en todas las alternativas (el tractor, la pala, la zorra) y
  suma en todos los totales. De 1 a 6 van las alternativas, de las que el cliente elige una. Con dos o
  más alternativas, la barra muestra la base aparte y el total de cada opción —ya con la base dentro—
  en vez de un total sumado.
- «Agregar al detalle de <título>» lleva un precio opcional al lado («Precio del agregado de
  <título>»): con precio, el agregado suma al importe de esa línea y el PDF lo escribe con su
  importe; sin precio, es solo una línea más de la ficha. El campo se vacía después de agregar.
- Las acciones del reducer apuntan al `itemId` de la línea, no al producto: el mismo tractor puede
  estar en varias opciones. `actualizarPrecio` es la excepción (viene del precio de la web y alcanza
  a todas las líneas de ese producto).
- Estados siempre visibles: catálogo que no cargó (mensaje + botón "Reintentar"), búsqueda sin
  resultados ("No hay productos con esa búsqueda"), cotización vacía ("Todavía no agregaste
  productos") y PDF generándose (botón deshabilitado con "Generando…").
