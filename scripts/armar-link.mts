/**
 * Arma un link que abre la app con una cotización ya cargada, para pasársela al vendedor por
 * WhatsApp o mail. Se usa para preparar combos desde acá: el vendedor lo abre, revisa y genera el PDF.
 *
 * Uso:
 *   npm run link -- "554 g3 + chirquera 1,60" "404 g2 + rotovador 150"
 *
 * Cada argumento es una opción de la cotización; adentro, los productos van separados por "+".
 * Cada producto se busca en el catálogo de la web por texto, igual que el buscador de la app.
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

for (const [indice, pedido] of pedidos.entries()) {
  const opcion = indice + 1;
  for (const parte of pedido.split("+").map((p) => p.trim())) {
    if (!parte) continue;
    const cantidad = Number(parte.match(/^(\d+)\s*x\s*/i)?.[1] ?? 1);
    const consulta = parte.replace(/^\d+\s*x\s*/i, "");
    const candidatos = buscarProductos(consulta, catalogo);
    const producto = candidatos[0]?.producto;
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
    console.log(`Opción ${opcion}: ${cantidad} x ${producto.titulo} (${formatearUSD(producto.precioCentavos)})`);
  }
}

const calculo = calcularTotales(borrador, catalogo);
if (calculo.ok) {
  for (const o of calculo.totales.opciones) {
    console.log(`  Total opción ${o.numero}: ${formatearUSD(o.totalCentavos)}`);
  }
}

console.log("\nLink para abrir la cotización en la app:");
console.log(`${APP}/?borrador=${aBase64Url(JSON.stringify(borrador))}`);
