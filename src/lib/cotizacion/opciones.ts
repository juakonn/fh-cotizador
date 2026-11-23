/**
 * Lista y nombres de las opciones de una cotización.
 *
 * La opción 0 es la base: lo que va igual en todas las alternativas y suma en todos los totales
 * (el tractor, la pala, la zorra). De 1 a `MAX_OPCIONES` van las alternativas, de las que el
 * cliente elige una (las tres chirqueras de distinto ancho, por ejemplo).
 */
import { MAX_OPCIONES } from "@/lib/cotizacion/reducer";

/** Qué opciones puede elegir el vendedor: la base, las que ya usó y una nueva. */
export function opcionesParaElegir(usadas: number): number[] {
  const ultima = Math.min(Math.max(usadas, 1) + 1, MAX_OPCIONES);
  return Array.from({ length: ultima + 1 }, (_, n) => n);
}

/** Cómo se lee esa opción en el selector. */
export function etiquetaDeOpcion(numero: number, usadas: number): string {
  if (numero === 0) return "Base (va en todas)";
  return numero > usadas ? `Opción ${numero} (nueva)` : `Opción ${numero}`;
}
