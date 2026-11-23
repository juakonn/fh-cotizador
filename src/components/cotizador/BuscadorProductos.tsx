"use client";

import { useId, useMemo, useState } from "react";
import type { Producto } from "@/lib/catalogo/normalizar";
import { sugerirDesgloseIva } from "@/lib/cotizacion/desgloseIva";
import { type Accion, MAX_OPCIONES } from "@/lib/cotizacion/reducer";
import { formatearUSD } from "@/lib/dinero/formato";
import { buscarProductos } from "@/lib/interprete/buscar";
import { CAMPO, TARJETA } from "./campos";

export function BuscadorProductos({
  catalogo,
  enBorrador,
  opciones,
  despachar,
}: {
  catalogo: Producto[];
  enBorrador: Producto[];
  opciones: number;
  despachar: (acciones: Accion[]) => void;
}) {
  const id = useId();
  const idOpcion = useId();
  const [consulta, setConsulta] = useState("");
  const [opcion, setOpcion] = useState(1);
  const resultados = useMemo(
    () =>
      consulta.trim().length >= 2
        ? buscarProductos(consulta, catalogo, { enBorrador }).slice(0, 8)
        : [],
    [consulta, catalogo, enBorrador],
  );

  return (
    <section className={TARJETA}>
      <label htmlFor={id} className="mb-2 block text-lg font-semibold text-marino">
        Productos
      </label>
      <input
        id={id}
        type="search"
        aria-label="Buscar producto"
        placeholder="Buscar producto (ej. farmtrac 6050, pala, rotativa)"
        value={consulta}
        onChange={(e) => setConsulta(e.target.value)}
        className={CAMPO}
      />
      {enBorrador.length > 0 ? (
        <label className="mt-2 flex min-h-11 items-center gap-2">
          <span className="shrink-0 text-sm font-medium">Agregar a</span>
          <select
            id={idOpcion}
            aria-label="Agregar a la opción"
            value={opcion}
            onChange={(e) => setOpcion(Number(e.target.value))}
            className={CAMPO}
          >
            {Array.from({ length: Math.min(opciones + 1, MAX_OPCIONES) }, (_, n) => n + 1).map(
              (n) => (
                <option key={n} value={n}>
                  {n > opciones ? `Opción ${n} (nueva)` : `Opción ${n}`}
                </option>
              ),
            )}
          </select>
        </label>
      ) : null}
      {consulta.trim().length >= 2 ? (
        resultados.length > 0 ? (
          <ul className="mt-2 flex flex-col gap-1">
            {resultados.map(({ producto }) => (
              <li key={producto.id}>
                <button
                  type="button"
                  onClick={() => {
                    despachar([
                      {
                        tipo: "agregar",
                        producto,
                        cantidad: 1,
                        desgloseIva: sugerirDesgloseIva(producto, catalogo),
                        opcion,
                      },
                    ]);
                    setConsulta("");
                  }}
                  className="min-h-11 w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-fondo"
                >
                  {`${producto.titulo} · ${formatearUSD(producto.precioCentavos)}`}
                  {producto.sospechaIva ? <span className="text-error"> · Revisar IVA</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-texto-suave">No hay productos con esa búsqueda</p>
        )
      ) : null}
    </section>
  );
}
