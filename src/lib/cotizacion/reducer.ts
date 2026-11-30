import type { Producto } from "@/lib/catalogo/normalizar";
import {
  type Borrador,
  type Cliente,
  crearBorradorVacio,
  type Descuento,
  type Entrega,
  type DesgloseIva,
  type Financiacion,
  type TipoDocumento,
} from "./tipos";

export type Accion =
  | {
      tipo: "agregar";
      producto: Producto;
      cantidad: number;
      desgloseIva?: DesgloseIva | null;
      opcion?: number;
    }
  | { tipo: "opcion"; itemId: number; opcion: number }
  | { tipo: "quitar"; itemId: number }
  | { tipo: "cantidad"; itemId: number; cantidad: number }
  | { tipo: "descuentoItem"; itemId: number; descuento: Descuento | null }
  | { tipo: "descuentoGeneral"; descuento: Descuento | null }
  | { tipo: "validez"; dias: number }
  | { tipo: "entrega"; entrega: Entrega | null }
  | { tipo: "financiacion"; financiacion: Financiacion | null }
  | { tipo: "toma"; detalle: string; centavos: number }
  | { tipo: "quitarToma"; indice: number }
  | { tipo: "tipoDocumento"; valor: TipoDocumento }
  | { tipo: "cliente"; cliente: Cliente | null }
  | { tipo: "ocultarLinea"; itemId: number; lineaId: string; oculta: boolean }
  | { tipo: "mostrarFoto"; itemId: number; mostrar: boolean }
  | { tipo: "actualizarPrecio"; productoId: number; precioCentavos: number }
  | { tipo: "precioManual"; itemId: number; centavos: number | null }
  | { tipo: "desgloseIva"; itemId: number; desglose: DesgloseIva | null }
  | { tipo: "agregado"; itemId: number; texto: string; centavos?: number }
  | { tipo: "quitarAgregado"; itemId: number; indice: number }
  | { tipo: "nota"; texto: string }
  | { tipo: "quitarNota"; indice: number }
  | { tipo: "nuevo" }
  | { tipo: "reemplazar"; borrador: Borrador };

const MAX_HISTORIAL = 30;
const MAX_NOTAS = 10;
const MAX_AGREGADOS = 6;
const MAX_TOMAS = 4;
export const MAX_OPCIONES = 6;
// Una cotización no es un catálogo: del producto van a la hoja las primeras líneas de la ficha y el
// resto queda destildado. El vendedor puede sumar las que quiera desde la tarjeta del producto.
const MAX_LINEAS_EN_LA_HOJA = 18;
// Las medidas están al final de la tabla de Shopify: sin esta reserva se las comía el tope.
const MAX_MEDIDAS_EN_LA_HOJA = 5;

// Dato con valor real: una medida, un peso, una potencia, una marca. Se prefieren a las filas que
// solo dicen "Sí" o "Opcional" y a la letra chica del final de la ficha.
const SIN_SUSTANCIA = /^(s[ií]|no|opcional|est[aá]ndar|-|—).?$/i;
const MEDIDA =
  /^(peso|largo|ancho|alto|altura|despeje|medidas?|dimensiones|trocha|trillo|distancia)/i;

function valor(texto: string): string {
  return texto.split(":").slice(1).join(":").trim();
}

function valeLaPena(texto: string): boolean {
  return !SIN_SUSTANCIA.test(valor(texto) || texto.trim());
}

function esMedida(texto: string): boolean {
  return MEDIDA.test(texto.trim()) && valeLaPena(texto);
}

/**
 * De la ficha van a la hoja hasta MAX_LINEAS_EN_LA_HOJA líneas, en el orden de la web. Entran
 * primero los títulos, después las medidas y el peso (con tope propio, que si no se comen la hoja),
 * después el resto de los datos con sustancia y al final las filas que solo dicen "Sí".
 */
function lineasOcultasAlAgregar(producto: Producto): string[] {
  const ocultas = producto.lineas.filter((l) => !l.importante).map((l) => l.id);
  const visibles = producto.lineas.filter((l) => l.importante);
  const titulos = visibles.filter((l) => l.tipo === "titulo");
  const medidas = visibles
    .filter((l) => l.tipo !== "titulo" && esMedida(l.texto))
    .slice(0, MAX_MEDIDAS_EN_LA_HOJA);
  const datos = visibles.filter(
    (l) => l.tipo !== "titulo" && !esMedida(l.texto) && valeLaPena(l.texto),
  );
  const relleno = visibles.filter(
    (l) => l.tipo !== "titulo" && !medidas.includes(l) && !datos.includes(l),
  );
  const elegidas = new Set(
    [...titulos, ...medidas, ...datos, ...relleno].slice(0, MAX_LINEAS_EN_LA_HOJA).map((l) => l.id),
  );
  for (const l of visibles) if (!elegidas.has(l.id)) ocultas.push(l.id);
  return ocultas;
}

function acotar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, Math.round(valor)));
}

export function aplicar(b: Borrador, a: Accion): Borrador {
  switch (a.tipo) {
    case "agregar": {
      // La misma máquina puede repetirse en otra opción: la línea se identifica por producto + opción.
      const opcion = acotar(a.opcion ?? 1, 0, MAX_OPCIONES);
      const existe = b.items.some((i) => i.productoId === a.producto.id && i.opcion === opcion);
      if (existe) {
        return {
          ...b,
          items: b.items.map((i) =>
            i.productoId === a.producto.id && i.opcion === opcion
              ? {
                  ...i,
                  cantidad: acotar(i.cantidad + a.cantidad, 1, 99),
                  precioVistoCentavos: a.producto.precioCentavos,
                }
              : i,
          ),
        };
      }
      return {
        ...b,
        items: [
          ...b.items,
          {
            id: Math.max(0, ...b.items.map((i) => i.id)) + 1,
            productoId: a.producto.id,
            cantidad: acotar(a.cantidad, 1, 99),
            descuento: null,
            lineasOcultas: lineasOcultasAlAgregar(a.producto),
            mostrarFoto: true,
            precioVistoCentavos: a.producto.precioCentavos,
            agregados: [],
            precioManualCentavos: null,
            desgloseIva: a.desgloseIva ?? null,
            opcion,
          },
        ],
      };
    }
    case "quitar":
      return { ...b, items: b.items.filter((i) => i.id !== a.itemId) };
    case "cantidad":
      return {
        ...b,
        items: b.items.map((i) =>
          i.id === a.itemId ? { ...i, cantidad: acotar(a.cantidad, 1, 99) } : i,
        ),
      };
    case "descuentoItem":
      return {
        ...b,
        items: b.items.map((i) => (i.id === a.itemId ? { ...i, descuento: a.descuento } : i)),
      };
    case "descuentoGeneral":
      return { ...b, descuentoGeneral: a.descuento };
    case "validez":
      return { ...b, validezDias: acotar(a.dias, 1, 365) };
    case "entrega":
      return { ...b, entrega: a.entrega };
    case "financiacion":
      return {
        ...b,
        financiacion: a.financiacion
          ? {
              entregaPorcentaje: acotar(a.financiacion.entregaPorcentaje, 0, 100),
              cuotas: acotar(a.financiacion.cuotas, 1, 60),
            }
          : null,
      };
    case "tipoDocumento":
      return { ...b, tipoDocumento: a.valor };
    case "cliente":
      return { ...b, cliente: a.cliente };
    case "ocultarLinea":
      return {
        ...b,
        items: b.items.map((i) => {
          if (i.id !== a.itemId) return i;
          const sin = i.lineasOcultas.filter((id) => id !== a.lineaId);
          return { ...i, lineasOcultas: a.oculta ? [...sin, a.lineaId] : sin };
        }),
      };
    case "mostrarFoto":
      return {
        ...b,
        items: b.items.map((i) => (i.id === a.itemId ? { ...i, mostrarFoto: a.mostrar } : i)),
      };
    case "actualizarPrecio":
      // Viene del aviso de cambio de precio en la web: alcanza a todas las líneas de ese producto.
      return {
        ...b,
        items: b.items.map((i) =>
          i.productoId === a.productoId ? { ...i, precioVistoCentavos: a.precioCentavos } : i,
        ),
      };
    case "precioManual":
      return {
        ...b,
        items: b.items.map((i) =>
          i.id === a.itemId
            ? {
                ...i,
                precioManualCentavos:
                  a.centavos === null ? null : Math.max(1, Math.round(a.centavos)),
              }
            : i,
        ),
      };
    case "opcion":
      return {
        ...b,
        items: b.items.map((i) =>
          i.id === a.itemId ? { ...i, opcion: acotar(a.opcion, 0, MAX_OPCIONES) } : i,
        ),
      };
    case "desgloseIva":
      return {
        ...b,
        items: b.items.map((i) => (i.id === a.itemId ? { ...i, desgloseIva: a.desglose } : i)),
      };
    case "agregado": {
      const texto = a.texto.trim().slice(0, 120);
      if (!texto) return b;
      const centavos = Math.max(0, Math.round(a.centavos ?? 0));
      return {
        ...b,
        items: b.items.map((i) =>
          i.id === a.itemId && i.agregados.length < MAX_AGREGADOS
            ? { ...i, agregados: [...i.agregados, { texto, centavos }] }
            : i,
        ),
      };
    }
    case "quitarAgregado":
      return {
        ...b,
        items: b.items.map((i) =>
          i.id === a.itemId ? { ...i, agregados: i.agregados.filter((_, n) => n !== a.indice) } : i,
        ),
      };
    case "toma": {
      const detalle = a.detalle.trim().slice(0, 120);
      const centavos = Math.round(a.centavos);
      if (!detalle || centavos <= 0 || b.tomas.length >= MAX_TOMAS) return b;
      return { ...b, tomas: [...b.tomas, { detalle, centavos }] };
    }
    case "quitarToma":
      return { ...b, tomas: b.tomas.filter((_, i) => i !== a.indice) };
    case "nota": {
      const texto = a.texto.trim();
      if (!texto || b.notas.length >= MAX_NOTAS) return b;
      return { ...b, notas: [...b.notas, texto.slice(0, 200)] };
    }
    case "quitarNota":
      return { ...b, notas: b.notas.filter((_, i) => i !== a.indice) };
    case "nuevo":
      return crearBorradorVacio();
    case "reemplazar":
      return a.borrador;
  }
}

export type Historial = { actual: Borrador; pasado: Borrador[] };

export function crearHistorial(borrador: Borrador = crearBorradorVacio()): Historial {
  return { actual: borrador, pasado: [] };
}

export function conHistorial(h: Historial, acciones: Accion[]): Historial {
  if (acciones.length === 0) return h;
  const actual = acciones.reduce(aplicar, h.actual);
  return { actual, pasado: [...h.pasado, h.actual].slice(-MAX_HISTORIAL) };
}

export function deshacer(h: Historial): Historial {
  const previo = h.pasado.at(-1);
  if (!previo) return h;
  return { actual: previo, pasado: h.pasado.slice(0, -1) };
}
