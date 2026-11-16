import { aWinAnsi } from "./winansi";

export type Linea = {
  id: string;
  tipo: "titulo" | "item" | "parrafo";
  texto: string;
  importante: boolean;
};

const ENTIDADES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  ntilde: "ñ",
  Ntilde: "Ñ",
  uuml: "ü",
  Uuml: "Ü",
  iquest: "¿",
  iexcl: "¡",
  deg: "°",
  ordm: "º",
  ordf: "ª",
  laquo: "«",
  raquo: "»",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  bull: "•",
  times: "×",
  frac12: "½",
  sup2: "²",
  sup3: "³",
};

// Se descartan siempre: llamados a la acción, financiación (ya va al pie) y precios escritos a mano
// en la descripción (el precio vale solo el de Shopify).
const DESCARTAR =
  /whatsapp|consult[aá]|escrib[ií]nos|precalific|https?:|www\.|financi|cuotas|mi maquinaria|santander|u\$s|\busd\b|\bcontado\b|especificaciones pueden variar|sin previo aviso|sujeto a cambios/i;

// Secciones de venta: sus líneas quedan con importante=false (ocultas por defecto en el PDF).
const SECCION_DE_VENTA = /ideal para|por qu[eé]|respaldo|garant[ií]a|beneficio|ventaja|servicio/i;

// Marcas internas: caracteres de control que aWinAnsi elimina solos.
const MARCA_TITULO = String.fromCharCode(1);
const MARCA_ITEM = String.fromCharCode(2);

function decodificar(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (original, entidad: string) => {
    if (entidad.startsWith("#")) {
      const hex = entidad[1] === "x" || entidad[1] === "X";
      const cp = hex
        ? Number.parseInt(entidad.slice(2), 16)
        : Number.parseInt(entidad.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    }
    return ENTIDADES[entidad] ?? original;
  });
}

/**
 * Las fichas técnicas de Shopify vienen como tabla de dos celdas por fila ("Motor" | "Diésel 4
 * cilindros"). Cada fila se junta en una sola línea "Motor: Diésel 4 cilindros" para que el PDF la
 * arme como fila de tabla; si se partieran en dos líneas, la ficha ocuparía el doble.
 */
function juntarFilasDeTabla(html: string): string {
  return html.replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, (fila, interior: string) => {
    const celdas = [...interior.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((c) =>
        c[1]
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter((c) => c.length > 0);
    if (celdas.length !== 2) return fila;
    const [etiqueta, valor] = celdas;
    return `\n${MARCA_ITEM}${etiqueta.replace(/:\s*$/, "")}: ${valor}\n`;
  });
}

export function limpiarDescripcion(html: string): Linea[] {
  if (!html) return [];
  const marcado = juntarFilasDeTabla(html)
    .replace(/<h[1-6]\b[^>]*>/gi, `\n${MARCA_TITULO}`)
    .replace(/<li\b[^>]*>/gi, `\n${MARCA_ITEM}`)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /<\/?(p|div|ul|ol|li|h[1-6]|tr|td|th|table|tbody|thead|section|blockquote)\b[^>]*>/gi,
      "\n",
    )
    .replace(/<[^>]+>/g, "");
  const lineas: Linea[] = [];
  let pendiente: Linea["tipo"] | null = null;
  let enSeccionDeVenta = false;
  for (const cruda of decodificar(marcado).split("\n")) {
    if (cruda.includes(MARCA_TITULO)) pendiente = "titulo";
    else if (cruda.includes(MARCA_ITEM)) pendiente = "item";
    const texto = aWinAnsi(cruda)
      .replace(/^[•·*-]+\s*/, "")
      .trim();
    if (texto.length < 2) continue;
    if (DESCARTAR.test(texto)) {
      pendiente = null;
      continue;
    }
    const tipo = pendiente ?? "parrafo";
    if (tipo === "titulo") enSeccionDeVenta = SECCION_DE_VENTA.test(texto);
    lineas.push({ id: `L${lineas.length + 1}`, tipo, texto, importante: !enSeccionDeVenta });
    pendiente = null;
  }
  return lineas;
}
