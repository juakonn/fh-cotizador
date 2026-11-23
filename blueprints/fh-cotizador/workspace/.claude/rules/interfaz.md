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
- Cada producto tiene un selector «Opción de <título>» (1 a 6, con «Opción n (nueva)» para abrir
  una más) y el buscador uno de «Agregar a la opción», que decide dónde cae lo próximo que se agregue.
  Con dos o más opciones, la barra muestra el total de cada una en vez de un total sumado.
- Las acciones del reducer apuntan al `itemId` de la línea, no al producto: el mismo tractor puede
  estar en varias opciones. `actualizarPrecio` es la excepción (viene del precio de la web y alcanza
  a todas las líneas de ese producto).
- Estados siempre visibles: catálogo que no cargó (mensaje + botón "Reintentar"), búsqueda sin
  resultados ("No hay productos con esa búsqueda"), cotización vacía ("Todavía no agregaste
  productos") y PDF generándose (botón deshabilitado con "Generando…").
