---
description: Convenciones de lectura del catálogo de Shopify y de los scripts
paths:
  - "src/lib/catalogo/**"
  - "scripts/**"
---

- La única fuente es `https://florenciohernandez.com.uy/products.json` (pública, sin clave). Se pide
  con `limit=250&page=N` hasta que una página traiga menos de 250, con tope de 10 páginas, y con
  `next: { revalidate: 300 }`.
- El id de un producto en la app es el **id de la variante** de Shopify. Las variantes con precio 0
  (tutoriales) se descartan.
- `ivaIncluido` sale solo de la etiqueta `iva-incluido` (sin importar mayúsculas). `sospechaIva`
  marca palas frontales, palas cajón, palas niveladoras, retroexcavadoras y chipeadoras sin la etiqueta
  (salvo el tractor que viene con la pala incluida, que queda exento): nunca se infiere el IVA.
- `esTractor` marca los Dong Feng, Iseki, Farmtrac y Landtrac con modelo, dejando afuera palas,
  filtros y repuestos «para» un tractor: de ahí sale la garantía de 1 año del PDF.
- La letra chica de la ficha («las especificaciones pueden variar sin previo aviso») se descarta en
  `limpiarDescripcion`: no aporta nada a una cotización.
- Las fichas técnicas de Shopify son tablas: cada `<tr>` de dos celdas se junta en una sola línea
  «Etiqueta: valor» (`juntarFilasDeTabla`). Partirlas en dos líneas duplicaba el largo de la ficha.
- Las descripciones se limpian con `limpiarDescripcion`: sin emojis, sin enlaces, sin llamados a
  WhatsApp, sin el bloque de financiación (la forma de pago ya va al pie del PDF) y sin precios escritos
  a mano. Las secciones de venta («Ideal para», «Por qué elegirlo», «El respaldo…») salen con
  `importante: false` y arrancan ocultas en la cotización; la ficha técnica queda visible.
- Los tests usan `tests/fixtures/productos-shopify.json` (muestra real del 2026-09-11, con la etiqueta
  `iva-incluido` agregada a las dos "Palas frontales para DF 554"). Nunca se testea contra la web.
- El membrete se edita con `scripts`/sharp cuando cambia un dato del pie (teléfonos): el texto está
  dentro del JPG, no en el código.
- Los scripts son `.mts`, se corren con `tsx` y no importan `src/lib/pdf/**`.
