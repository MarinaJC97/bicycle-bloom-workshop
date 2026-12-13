import { useEffect, useRef } from "react";
import { Button } from "./Button.jsx";
import { rangeText, dateText } from "../../copy.js";
import { CheckIcon } from "./icons.jsx";
import { serviceLabel } from "../serviceLabels.js";

export function ConfirmationStep({ view, onNew, request }) {
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const confirmation = view.confirmation;
  if (!confirmation) return null;

  return (
    <section aria-labelledby="h-step" className="ticket overflow-hidden p-0">
      <div className="hazard-rule h-2" aria-hidden="true" />
      <div className="p-5 sm:p-7 lg:p-8">
        <p className="flex items-center gap-2 text-[0.85rem] font-semibold text-shop-ink/60">
          <span className="grid size-6 place-items-center rounded-full bg-shop-ink text-white">
            <CheckIcon className="size-4" />
          </span>
          Solicitud guardada
        </p>
        <h2 id="h-step" tabIndex={-1} data-autofocus ref={headingRef} className="mt-2 text-[1.9rem] sm:text-[2.3rem]">
          ¡Listo! Tu solicitud quedó guardada en este navegador
        </h2>

        <div className="mt-6 rounded-[4px] border-2 border-dashed border-shop-ink/35 bg-shop-bg p-5">
          <p className="cell-label">Código de solicitud</p>
          <p className="mt-1 font-display text-[3rem] font-bold leading-none tracking-[0.02em] sm:text-[3.6rem]">
            {confirmation.code}
          </p>
          <p className="mt-2 text-[0.9rem] text-shop-ink/70">Guardá este código como referencia. Los datos se guardan únicamente en este navegador y no se envían al taller. No se reserva una cita real.</p>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          {[
            ["Estado", request?.status ?? "Recibido"],
            ["Precio estimado", rangeText(confirmation.range)],
            ["Bicicleta", request ? `${request.tipo}, rodado ${request.rodado}` : "—"],
            ["Servicio", serviceLabel(confirmation.servicio)],
            ["Frenos hidráulicos", request ? (request.frenosHidraulicos ? "Sí" : "No") : "—"],
            ["Día de entrega", dateText(confirmation.fecha)],
            ["Descripción", request?.descripcion?.trim() || "Sin descripción"],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="cell-label">{label}</dt>
              <dd className="m-0 mt-1 break-words text-[1.05rem] font-semibold" data-confirm={label}>
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-5 max-w-[54ch] text-[0.9rem] text-shop-ink/65">
          Es un rango orientativo: el precio definitivo lo determina el taller después de revisar la bicicleta.
        </p>

        <Button variant="primary" onClick={onNew} className="mt-6 w-full sm:w-auto">
          Hacer otra solicitud
        </Button>
      </div>
    </section>
  );
}
