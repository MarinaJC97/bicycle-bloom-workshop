import { useEffect, useRef } from "react";
import { Button } from "./Button.jsx";
import { rangeText, dateText } from "../../copy.js";
import { CheckIcon } from "./icons.jsx";

export function ConfirmationStep({ view, onNew }) {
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
          ¡Listo, recibimos tu solicitud!
        </h2>

        <div className="mt-6 rounded-[4px] border-2 border-dashed border-shop-ink/35 bg-shop-bg p-5">
          <p className="cell-label">Tu código de turno</p>
          <p className="mt-1 font-display text-[3rem] font-bold leading-none tracking-[0.02em] sm:text-[3.6rem]">
            {confirmation.code}
          </p>
          <p className="mt-2 text-[0.9rem] text-shop-ink/70">Guardalo para consultarnos.</p>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="cell-label">Precio estimado</p>
            <p className="mt-1 text-[1.15rem] font-semibold">{rangeText(confirmation.range)}</p>
          </div>
          <div>
            <p className="cell-label">Día de entrega</p>
            <p className="mt-1 text-[1.15rem]">{dateText(confirmation.fecha)}</p>
          </div>
        </div>

        <p className="mt-5 max-w-[54ch] text-[0.9rem] text-shop-ink/65">
          Es un precio orientativo: el taller define el precio definitivo después de revisar la bicicleta.
        </p>

        <Button variant="primary" onClick={onNew} className="mt-6 w-full sm:w-auto">
          Hacer otra solicitud
        </Button>
      </div>
    </section>
  );
}
