import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizarCatalogo, type Producto } from "@/lib/catalogo/normalizar";
import {
  type Almacen,
  CLAVE_BORRADOR,
  guardarBorrador,
  guardarEmisor,
  leerBorrador,
  leerEmisor,
} from "@/lib/cotizacion/persistencia";
import { aplicar, conHistorial, crearHistorial, deshacer } from "@/lib/cotizacion/reducer";
import { crearBorradorVacio, crearEmisorPorDefecto } from "@/lib/cotizacion/tipos";

const catalogo = normalizarCatalogo(
  JSON.parse(readFileSync("tests/fixtures/productos-shopify.json", "utf8")),
);

function producto(id: number): Producto {
  const p = catalogo.find((x) => x.id === id);
  if (!p) throw new Error(`falta el producto ${id} en el fixture`);
  return p;
}

const FARMTRAC = producto(50605744423200);
const PALA = producto(50404913873184);

function almacenFalso(): Almacen {
  const datos = new Map<string, string>();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => {
      datos.set(clave, valor);
    },
    removeItem: (clave) => {
      datos.delete(clave);
    },
  };
}

describe("aplicar", () => {
  it("agregar dos veces el mismo producto suma la cantidad y guarda el precio visto", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: PALA, cantidad: 1 });
    b = aplicar(b, { tipo: "agregar", producto: PALA, cantidad: 1 });
    expect(b.items).toEqual([
      {
        id: 1,
        productoId: PALA.id,
        cantidad: 2,
        descuento: null,
        lineasOcultas: [],
        mostrarFoto: true,
        precioVistoCentavos: 730000,
        agregados: [],
        precioManualCentavos: null,
        desgloseIva: null,
        opcion: 1,
      },
    ]);
  });
  it("acota la cantidad a 1–99 y la validez a 1–365, y quita productos", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "cantidad", itemId: 1, cantidad: 500 });
    expect(b.items[0].cantidad).toBe(99);
    b = aplicar(b, { tipo: "validez", dias: 0 });
    expect(b.validezDias).toBe(1);
    b = aplicar(b, { tipo: "quitar", itemId: 1 });
    expect(b.items).toEqual([]);
  });
  it("oculta y vuelve a mostrar una línea de la descripción sin duplicarla", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    const deVenta = FARMTRAC.lineas.filter((l) => !l.importante).map((l) => l.id);
    expect(deVenta).toEqual(["L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10", "L26", "L27"]);
    // Arrancan ocultas las secciones de venta y lo que no entra en la hoja (tope de 20 líneas).
    const alAgregar = b.items[0].lineasOcultas;
    const visibles = FARMTRAC.lineas.filter((l) => l.importante && !alAgregar.includes(l.id));
    expect(visibles.length).toBeLessThanOrEqual(18);
    expect(visibles.length).toBeGreaterThan(8);
    for (const id of deVenta) expect(alAgregar).toContain(id);
    // Las medidas y el peso entran aunque estén al final de la ficha.
    expect(visibles.some((l) => /capacidad de 1.530 kg/i.test(l.texto))).toBe(true);
    const ocultar = { tipo: "ocultarLinea", itemId: 1, lineaId: "L12" } as const;
    b = aplicar(b, { ...ocultar, oculta: true });
    b = aplicar(b, { ...ocultar, oculta: true });
    expect(b.items[0].lineasOcultas).toEqual([...alAgregar, "L12"]);
    b = aplicar(b, { ...ocultar, oculta: false });
    expect(b.items[0].lineasOcultas).toEqual(alAgregar);
  });
  it("actualizarPrecio acepta el precio nuevo de la web", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "actualizarPrecio", productoId: FARMTRAC.id, precioCentavos: 1850000 });
    expect(b.items[0].precioVistoCentavos).toBe(1850000);
  });
  it("nuevo vuelve al borrador vacío", () => {
    const b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    expect(aplicar(b, { tipo: "nuevo" })).toEqual(crearBorradorVacio());
  });
});

describe("historial", () => {
  it("varias acciones juntas se deshacen de una sola vez", () => {
    const h1 = conHistorial(crearHistorial(), [
      { tipo: "agregar", producto: FARMTRAC, cantidad: 1 },
      { tipo: "validez", dias: 15 },
    ]);
    expect(h1.actual.validezDias).toBe(15);
    const h2 = deshacer(h1);
    expect(h2.actual).toEqual(crearBorradorVacio());
    expect(deshacer(h2)).toEqual(h2);
  });
  it("guarda como máximo 30 pasos", () => {
    let h = crearHistorial();
    for (let dias = 1; dias <= 40; dias++) h = conHistorial(h, [{ tipo: "validez", dias }]);
    expect(h.pasado).toHaveLength(30);
    expect(h.actual.validezDias).toBe(40);
  });
});

describe("persistencia", () => {
  it("guarda y lee el borrador", () => {
    const almacen = almacenFalso();
    const b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    guardarBorrador(almacen, b);
    expect(leerBorrador(almacen)).toEqual(b);
  });
  it("ignora un borrador corrupto o de otra versión", () => {
    const almacen = almacenFalso();
    almacen.setItem(CLAVE_BORRADOR, "{no es json");
    expect(leerBorrador(almacen)).toBeNull();
    almacen.setItem(CLAVE_BORRADOR, JSON.stringify({ version: 2 }));
    expect(leerBorrador(almacen)).toBeNull();
  });
  it("el emisor arranca con valores por defecto y se puede cambiar", () => {
    const almacen = almacenFalso();
    expect(leerEmisor(almacen)).toEqual(crearEmisorPorDefecto());
    guardarEmisor(almacen, {
      sucursal: "montevideo",
      vendedorNombre: "Ana",
      vendedorCelular: "099 123 456",
    });
    expect(leerEmisor(almacen).sucursal).toBe("montevideo");
  });
});

describe("precio a mano y detalles escritos", () => {
  it("cambia el precio del ítem y vuelve al de la web", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "precioManual", itemId: 1, centavos: 1650000 });
    expect(b.items[0].precioManualCentavos).toBe(1650000);
    b = aplicar(b, { tipo: "precioManual", itemId: 1, centavos: null });
    expect(b.items[0].precioManualCentavos).toBeNull();
  });
  it("suma detalles escritos, ignora los vacíos, corta en 6 y los saca por posición", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "agregado", itemId: 1, texto: "  Plato con cadenas  " });
    b = aplicar(b, { tipo: "agregado", itemId: 1, texto: "   " });
    expect(b.items[0].agregados).toEqual([{ texto: "Plato con cadenas", centavos: 0 }]);
    for (let i = 0; i < 8; i++) {
      b = aplicar(b, { tipo: "agregado", itemId: 1, texto: `extra ${i}` });
    }
    expect(b.items[0].agregados.length).toBe(6);
    b = aplicar(b, { tipo: "quitarAgregado", itemId: 1, indice: 0 });
    expect(b.items[0].agregados[0]?.texto).toBe("extra 0");
  });
  it("un agregado puede llevar precio, y un precio negativo queda en cero", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "agregado", itemId: 1, texto: "Extensible", centavos: 70000 });
    b = aplicar(b, { tipo: "agregado", itemId: 1, texto: "Regalo", centavos: -500 });
    expect(b.items[0].agregados).toEqual([
      { texto: "Extensible", centavos: 70000 },
      { texto: "Regalo", centavos: 0 },
    ]);
  });
});

describe("toma de máquinas", () => {
  it("agrega tomas con valor, ignora las vacías o sin precio y las quita por posición", () => {
    let b = crearBorradorVacio();
    b = aplicar(b, { tipo: "toma", detalle: "  Tractor Ford 5000  ", centavos: 500000 });
    b = aplicar(b, { tipo: "toma", detalle: "   ", centavos: 100000 });
    b = aplicar(b, { tipo: "toma", detalle: "Sin valor", centavos: 0 });
    expect(b.tomas).toEqual([{ detalle: "Tractor Ford 5000", centavos: 500000 }]);
    b = aplicar(b, { tipo: "toma", detalle: "Rastra", centavos: 90000 });
    b = aplicar(b, { tipo: "quitarToma", indice: 0 });
    expect(b.tomas).toEqual([{ detalle: "Rastra", centavos: 90000 }]);
  });
});

describe("el mismo producto en varias opciones", () => {
  it("agregado en otra opción abre una línea nueva, no suma cantidad", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "agregar", producto: FARMTRAC, cantidad: 1, opcion: 2 });
    expect(b.items).toHaveLength(2);
    expect(b.items.map((i) => [i.id, i.productoId, i.opcion, i.cantidad])).toEqual([
      [1, FARMTRAC.id, 1, 1],
      [2, FARMTRAC.id, 2, 1],
    ]);
    // En la misma opción sí suma.
    b = aplicar(b, { tipo: "agregar", producto: FARMTRAC, cantidad: 1, opcion: 2 });
    expect(b.items).toHaveLength(2);
    expect(b.items[1].cantidad).toBe(2);
  });
  it("cada línea se edita y se quita por separado", () => {
    let b = aplicar(crearBorradorVacio(), { tipo: "agregar", producto: FARMTRAC, cantidad: 1 });
    b = aplicar(b, { tipo: "agregar", producto: FARMTRAC, cantidad: 1, opcion: 2 });
    b = aplicar(b, { tipo: "precioManual", itemId: 2, centavos: 1650000 });
    expect(b.items[0].precioManualCentavos).toBeNull();
    expect(b.items[1].precioManualCentavos).toBe(1650000);
    b = aplicar(b, { tipo: "quitar", itemId: 1 });
    expect(b.items.map((i) => i.id)).toEqual([2]);
  });
});
