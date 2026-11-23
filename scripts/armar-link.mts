/**
 * Arma un link que abre la app con una cotización ya cargada, para pasársela al vendedor por
 * WhatsApp o mail. Se usa para preparar combos desde acá: el vendedor lo abre, revisa y genera el PDF.
 *
 * Uso:
 *   npm run link -- "base: 554 g3 + pala 554" "chirquera 1,50" "chirquera 1,60"
 *
 * Cada argumento es una opción de la cotización; adentro, los productos van separados por "+".
 * El argumento que empieza con "base:" va en todas las opciones y suma en todos los totales.
 * Cada producto se busca en el catálogo de la web por texto, igual que el buscador de la app.
 * Para dejarle una nota a un producto se escribe entre paréntesis: "chipeadora bx 42 (sin stock)".
 * En lugar del texto se puede poner el id de variante de Shopify, para no depender de la búsqueda.
 */
import { obtenerCatalogo } from "@/lib/catalogo/shopify";
import { calcularTotales } from "@/lib/cotizacion/calculo";
import { sugerirDesgloseIva } from "@/lib/cotizacion/desgloseIva";
import { aplicar } from "@/lib/cotizacion/reducer";
import { type Borrador, crearBorradorVacio } from "@/lib/cotizacion/tipos";
import { formatearUSD } from "@/lib/dinero/formato";
import { buscarProductos } from "@/lib/interprete/buscar";

const APP = process.env.APP_URL ?? "https://fh-cotizador-joaquin6.vercel.app";

function aBase64Url(texto: string): string {
  return Buffer.from(texto, "utf8").toString("base64url");
}

const pedidos = process.argv.slice(2).filter((a) => a.trim().length > 0);
if (pedidos.length === 0) {
  console.error('Decime qué va en cada opción. Ej: npm run link -- "554 g3 + chirquera 1,60"');
  process.exit(2);
}

const catalogo = await obtenerCatalogo();
let borrador: Borrador = crearBorradorVacio();

let alternativas = 0;
for (const pedido of pedidos) {
  const esBase = /^base\s*:/i.test(pedido);
  const opcion = esBase ? 0 : ++alternativas;
  const items = pedido.replace(/^base\s*:/i, "").split("+");
  for (const parte of items.map((p) => p.trim())) {
    if (!parte) continue;
    const cantidad = Number(parte.match(/^(\d+)\s*x\s*/i)?.[1] ?? 1);
    const nota = parte.match(/\(([^)]+)\)/)?.[1]?.trim() ?? "";
    const consulta = parte
      .replace(/\([^)]*\)/g, "")
      .replace(/^\d+\s*x\s*/i, "")
      .trim();
    // Un número largo y solo es el id de variante de Shopify: elige ese producto sin buscar.
    const porId = /^\d{8,}$/.test(consulta)
      ? catalogo.find((p) => p.id === Number(consulta))
      : undefined;
    const producto = porId ?? buscarProductos(consulta, catalogo)[0]?.producto;
    if (!producto) {
      console.error(`No encontré «${consulta}» en el catálogo.`);
      process.exit(1);
    }
    borrador = aplicar(borrador, {
      tipo: "agregar",
      producto,
      cantidad,
      desgloseIva: sugerirDesgloseIva(producto, catalogo),
      opcion,
    });
    if (nota) {
      const ultimo = borrador.items[borrador.items.length - 1];
      if (ultimo)
        borrador = aplicar(borrador, { tipo: "agregado", itemId: ultimo.id, texto: nota });
    }
    const donde = esBase ? "Base" : `Opción ${opcion}`;
    const precio = formatearUSD(producto.precioCentavos);
    console.log(
      `${donde}: ${cantidad} x ${producto.titulo} (${precio})${nota ? ` — ${nota}` : ""}`,
    );
  }
}

const calculo = calcularTotales(borrador, catalogo);
if (calculo.ok) {
  if (calculo.totales.baseCentavos > 0) {
    console.log(`  Base (va en todas): ${formatearUSD(calculo.totales.baseCentavos)}`);
  }
  for (const o of calculo.totales.opciones) {
    console.log(`  Total con opción ${o.numero}: ${formatearUSD(o.totalCentavos)}`);
  }
  if (calculo.totales.opciones.length === 0) {
    console.log(`  Total: ${formatearUSD(calculo.totales.totalCentavos)}`);
  }
}

console.log("\nLink para abrir la cotización en la app:");
console.log(`${APP}/?borrador=${aBase64Url(JSON.stringify(borrador))}`);
