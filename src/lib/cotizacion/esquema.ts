import { z } from "zod";

const esquemaDescuento = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("porcentaje"), valor: z.number().gt(0).max(100) }),
  z.object({ tipo: z.literal("monto"), centavos: z.number().int().positive() }),
]);

const esquemaCliente = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("empresa"),
    razonSocial: z.string().max(120),
    rut: z.string().max(20),
    contacto: z.string().trim().max(120).default(""),
    email: z.string().trim().max(120).default(""),
  }),
  z.object({
    tipo: z.literal("persona"),
    nombre: z.string().max(120),
    cedula: z.string().max(15),
    contacto: z.string().trim().max(120).default(""),
    email: z.string().trim().max(120).default(""),
  }),
]);

const esquemaDesgloseIva = z.object({
  etiquetaExento: z.string().trim().min(1).max(40),
  exentoCentavos: z.number().int().nonnegative().max(100_000_000),
  etiquetaConIva: z.string().trim().min(1).max(40),
  conIvaCentavos: z.number().int().nonnegative().max(100_000_000),
});

const esquemaToma = z.object({
  detalle: z.string().trim().min(1).max(120),
  centavos: z.number().int().positive().max(100_000_000),
});

const esquemaFinanciacion = z.object({
  entregaPorcentaje: z.number().min(0).max(100),
  cuotas: z.number().int().min(1).max(60),
});

const esquemaEntrega = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("inmediata") }),
  z.object({ tipo: z.literal("dias"), dias: z.number().int().min(1).max(365) }),
  z.object({ tipo: z.literal("texto"), texto: z.string().trim().min(1).max(80) }),
]);

export const esquemaItem = z.object({
  productoId: z.number().int().positive(),
  cantidad: z.number().int().min(1).max(99),
  descuento: esquemaDescuento.nullable(),
  lineasOcultas: z.array(z.string().max(10)).max(200),
  mostrarFoto: z.boolean(),
  precioVistoCentavos: z.number().int().nonnegative(),
  // Con `default` los borradores guardados antes de esta versión siguen siendo válidos.
  agregados: z.array(z.string().trim().min(1).max(120)).max(6).default([]),
  precioManualCentavos: z.number().int().positive().max(100_000_000).nullable().default(null),
  desgloseIva: esquemaDesgloseIva.nullable().default(null),
  opcion: z.number().int().min(1).max(6).default(1),
});

export const esquemaBorrador = z.object({
  version: z.literal(1),
  tipoDocumento: z.enum(["cotizacion", "proforma"]),
  cliente: esquemaCliente.nullable(),
  items: z.array(esquemaItem).max(20),
  descuentoGeneral: esquemaDescuento.nullable(),
  validezDias: z.number().int().min(1).max(365),
  entrega: esquemaEntrega.nullable(),
  financiacion: esquemaFinanciacion.nullable().default(null),
  tomas: z.array(esquemaToma).max(4).default([]),
  notas: z.array(z.string().trim().min(1).max(200)).max(10),
});

export const esquemaEmisor = z.object({
  sucursal: z.enum(["san-jacinto", "montevideo"]),
  vendedorNombre: z.string().trim().max(60),
  vendedorCelular: z.string().trim().max(30),
});

export const esquemaSolicitudPdf = z.object({
  borrador: esquemaBorrador,
  emisor: esquemaEmisor,
});

export type SolicitudPdf = z.infer<typeof esquemaSolicitudPdf>;
