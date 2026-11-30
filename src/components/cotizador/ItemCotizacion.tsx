"use client";

import { useId, useState } from "react";
import type { Producto } from "@/lib/catalogo/normalizar";
import { etiquetaDeOpcion, opcionesParaElegir } from "@/lib/cotizacion/opciones";
import type { Accion } from "@/lib/cotizacion/reducer";
import type { DesgloseIva, Item } from "@/lib/cotizacion/tipos";
import { formatearUSD } from "@/lib/dinero/formato";
import { BOTON, CAMPO, CampoNumero, SelectorDescuento, TARJETA } from "./campos";

export function ItemCotizacion({
  item,
  producto,
  opciones,
  despachar,
}: {
  item: Item;
  producto: Producto | undefined;
  opciones: number;
  despachar: (acciones: Accion[]) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const [agregado, setAgregado] = useState("");
  const [precioAgregado, setPrecioAgregado] = useState("");
  const idAgregado = useId();
  const idPrecioAgregado = useId();
  const id = item.id;

  if (!producto) {
    return (
      <article className={TARJETA}>
        <p className="text-error">Este producto ya no está en la web.</p>
        <button
          type="button"
          className={`${BOTON} mt-2`}
          onClick={() => despachar([{ tipo: "quitar", itemId: id }])}
        >
          Quitar producto
        </button>
      </article>
    );
  }

  const titulo = producto.titulo;
  const lineas = producto.lineas;
  const visibles = lineas.filter((l) => !item.lineasOcultas.includes(l.id)).length;
  const precioCentavos = item.precioManualCentavos ?? producto.precioCentavos;
  const agregarDetalle = () => {
    if (!agregado.trim()) return;
    // Un precio en blanco o en 0 deja el agregado como texto suelto en la ficha.
    const dolares = Number(precioAgregado.replace(",", "."));
    const centavos = Number.isFinite(dolares) && dolares > 0 ? Math.round(dolares * 100) : 0;
    despachar([{ tipo: "agregado", itemId: id, texto: agregado, centavos }]);
    setAgregado("");
    setPrecioAgregado("");
  };

  return (
    <article className={`${TARJETA} flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-marino">{titulo}</h2>
          <p className="text-texto-suave">
            {`${formatearUSD(precioCentavos)} · ${producto.ivaIncluido ? "IVA incluido" : "Exento de IVA"}`}
          </p>
          {item.precioManualCentavos !== null ? (
            <p className="text-texto-suave">
              {`Precio puesto a mano (en la web: ${formatearUSD(producto.precioCentavos)})`}
            </p>
          ) : null}
          {producto.sospechaIva ? <p className="text-error">Revisar IVA en Shopify</p> : null}
        </div>
        <button
          type="button"
          aria-label={`Quitar ${titulo}`}
          className={`${BOTON} shrink-0 text-error`}
          onClick={() => despachar([{ tipo: "quitar", itemId: id }])}
        >
          Quitar
        </button>
      </div>

      <label className="flex min-h-11 items-center gap-2">
        <span className="text-sm font-medium">Opción</span>
        <select
          aria-label={`Opción de ${titulo}`}
          value={item.opcion}
          onChange={(e) =>
            despachar([{ tipo: "opcion", itemId: id, opcion: Number(e.target.value) }])
          }
          className={CAMPO}
        >
          {opcionesParaElegir(opciones).map((n) => (
            <option key={n} value={n}>
              {etiquetaDeOpcion(n, opciones)}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">Cantidad</span>
        <button
          type="button"
          aria-label={`Menos uno ${titulo}`}
          className={`${BOTON} w-11 px-0`}
          disabled={item.cantidad <= 1}
          onClick={() => despachar([{ tipo: "cantidad", itemId: id, cantidad: item.cantidad - 1 }])}
        >
          −
        </button>
        <span className="min-w-8 text-center text-lg font-semibold">{item.cantidad}</span>
        <button
          type="button"
          aria-label={`Más uno ${titulo}`}
          className={`${BOTON} w-11 px-0`}
          disabled={item.cantidad >= 99}
          onClick={() => despachar([{ tipo: "cantidad", itemId: id, cantidad: item.cantidad + 1 }])}
        >
          +
        </button>
      </div>

      <div className="flex items-end gap-2">
        <div className="flex-1">
          <CampoNumero
            etiqueta={`Precio de ${titulo}`}
            valor={precioCentavos / 100}
            minimo={1}
            maximo={1_000_000}
            alConfirmar={(usd) =>
              despachar([{ tipo: "precioManual", itemId: id, centavos: Math.round(usd * 100) }])
            }
          />
        </div>
        {item.precioManualCentavos !== null ? (
          <button
            type="button"
            aria-label={`Usar el precio de la web de ${titulo}`}
            className={`${BOTON} shrink-0`}
            onClick={() => despachar([{ tipo: "precioManual", itemId: id, centavos: null }])}
          >
            Precio de la web
          </button>
        ) : null}
      </div>

      {item.desgloseIva ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Reparto del IVA</legend>
          <div className="flex gap-2">
            <div className="flex-1">
              <CampoNumero
                etiqueta={`${item.desgloseIva.etiquetaExento} exento (U$S)`}
                valor={item.desgloseIva.exentoCentavos / 100}
                minimo={0}
                maximo={1_000_000}
                alConfirmar={(usd) =>
                  despachar([
                    {
                      tipo: "desgloseIva",
                      itemId: id,
                      desglose: {
                        ...(item.desgloseIva as DesgloseIva),
                        exentoCentavos: Math.round(usd * 100),
                      },
                    },
                  ])
                }
              />
            </div>
            <div className="flex-1">
              <CampoNumero
                etiqueta={`${item.desgloseIva.etiquetaConIva} con IVA (U$S)`}
                valor={item.desgloseIva.conIvaCentavos / 100}
                minimo={0}
                maximo={1_000_000}
                alConfirmar={(usd) =>
                  despachar([
                    {
                      tipo: "desgloseIva",
                      itemId: id,
                      desglose: {
                        ...(item.desgloseIva as DesgloseIva),
                        conIvaCentavos: Math.round(usd * 100),
                      },
                    },
                  ])
                }
              />
            </div>
          </div>
          {item.desgloseIva.exentoCentavos + item.desgloseIva.conIvaCentavos !== precioCentavos ? (
            <p className="text-error">
              {`Las dos partes suman ${formatearUSD(item.desgloseIva.exentoCentavos + item.desgloseIva.conIvaCentavos)} y el precio es ${formatearUSD(precioCentavos)}.`}
            </p>
          ) : null}
          <button
            type="button"
            aria-label={`Quitar el reparto del IVA de ${titulo}`}
            className={`${BOTON} w-fit`}
            onClick={() => despachar([{ tipo: "desgloseIva", itemId: id, desglose: null }])}
          >
            Sin reparto
          </button>
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-2">
        <label htmlFor={idAgregado} className="text-sm font-medium">
          {`Agregar al detalle de ${titulo}`}
        </label>
        <input
          id={idAgregado}
          type="text"
          maxLength={120}
          placeholder="Ej.: extensible de 3.000 m3"
          value={agregado}
          onChange={(e) => setAgregado(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") agregarDetalle();
          }}
          className={CAMPO}
        />
        <div className="flex gap-2">
          <input
            id={idPrecioAgregado}
            type="number"
            inputMode="decimal"
            min={0}
            step={1}
            aria-label={`Precio del agregado de ${titulo}`}
            placeholder="Precio en U$S (opcional)"
            value={precioAgregado}
            onChange={(e) => setPrecioAgregado(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") agregarDetalle();
            }}
            className={CAMPO}
          />
          <button type="button" className={`${BOTON} shrink-0`} onClick={agregarDetalle}>
            Agregar
          </button>
        </div>
        <p className="text-sm text-texto-suave">
          Con precio suma al importe de este producto. Sin precio queda como un detalle en la ficha.
        </p>
        {item.agregados.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {item.agregados.map((ag, i) => (
              <li
                key={`${ag.texto}-${ag.centavos}-${item.agregados.slice(0, i).filter((x) => x.texto === ag.texto).length}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span>
                    {ag.centavos > 0
                      ? `• ${ag.texto} · ${formatearUSD(ag.centavos)}`
                      : `• ${ag.texto}`}
                  </span>
                  <button
                    type="button"
                    aria-label={`Quitar detalle ${i + 1} de ${titulo}`}
                    className={`${BOTON} shrink-0`}
                    onClick={() => despachar([{ tipo: "quitarAgregado", itemId: id, indice: i }])}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <SelectorDescuento
        nombre={`Descuento de ${titulo}`}
        descuento={item.descuento}
        alCambiar={(descuento) => despachar([{ tipo: "descuentoItem", itemId: id, descuento }])}
      />

      <label className="flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          aria-label={`Mostrar foto de ${titulo}`}
          checked={item.mostrarFoto}
          disabled={!producto.imagenUrl}
          onChange={(e) =>
            despachar([{ tipo: "mostrarFoto", itemId: id, mostrar: e.target.checked }])
          }
        />
        {producto.imagenUrl ? "Foto en el PDF" : "Sin foto en la web"}
      </label>

      {lineas.length > 0 ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-label={`Descripción de ${titulo}`}
            aria-expanded={abierta}
            className={`${BOTON} text-left`}
            onClick={() => setAbierta(!abierta)}
          >
            {`${abierta ? "▾" : "▸"} Descripción (${visibles} de ${lineas.length} líneas en el PDF)`}
          </button>
          {abierta ? (
            <>
              <button
                type="button"
                aria-label={`Ocultar toda la descripción de ${titulo}`}
                className={BOTON}
                onClick={() =>
                  despachar(
                    lineas.map((l) => ({
                      tipo: "ocultarLinea" as const,
                      itemId: id,
                      lineaId: l.id,
                      oculta: true,
                    })),
                  )
                }
              >
                Ocultar toda la descripción
              </button>
              <ul className="flex flex-col gap-1">
                {lineas.map((l) => (
                  <li key={l.id}>
                    <label className="flex min-h-11 items-start gap-2 py-1">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={!item.lineasOcultas.includes(l.id)}
                        onChange={(e) =>
                          despachar([
                            {
                              tipo: "ocultarLinea",
                              itemId: id,
                              lineaId: l.id,
                              oculta: !e.target.checked,
                            },
                          ])
                        }
                      />
                      <span className={l.tipo === "titulo" ? "font-semibold" : ""}>{l.texto}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
