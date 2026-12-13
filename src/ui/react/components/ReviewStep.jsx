import { useEffect, useRef } from "react";
import { Button } from "./Button.jsx";
import { dateText, rangeText } from "../../copy.js";
import { serviceLabel } from "../serviceLabels.js";

export function ReviewStep({ view, onBack, onConfirm, busy }) {
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const data = view.draft.data;
  const rows = [
    ["Bicicleta", `${data.tipo}, rodado ${data.rodado}`],
    ["Servicio", serviceLabel(data.servicio)],
    ["Frenos hidráulicos", data.frenosHidraulicos ? "Sí" : "No"],
    ["Descripción", data.descripcion.trim() || "Sin descripción"],
    ["Día de entrega", dateText(data.fecha)],
    ["Precio estimado", view.estimate ? rangeText(view.estimate) : "—"],
  ];

  return (
    <section aria-labelledby="h-step" className="ticket p-5 sm:p-7 lg:p-8">
      <h2 id="h-step" tabIndex={-1} data-autofocus ref={headingRef} className="text-[1.9rem] sm:text-[2.15rem]">
        Revisá tu solicitud
      </h2>
      <p className="mt-1.5 text-[0.95rem] text-shop-ink/65">
        Si algo está mal, volvé y corregilo. Al confirmar se guarda la solicitud en este navegador. No se envía al taller ni se reserva una cita real.
      </p>

      <dl className="mt-6 divide-y divide-shop-ink/12 border-y border-shop-ink/12">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt className="cell-label sm:pt-0.5">{label}</dt>
            <dd className="m-0 text-[1.02rem] break-words">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 rounded-[3px] border-l-4 border-shop-yellow bg-shop-bg px-4 py-3 text-[0.9rem] text-shop-ink/75">
        El precio es orientativo. El precio definitivo lo determina el taller después de revisar la bicicleta.
      </div>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <Button onClick={onBack} className="sm:order-1">
          Volver
        </Button>
        <Button variant="primary" onClick={onConfirm} disabled={busy} className="sm:order-2">
          {busy ? "Confirmando…" : "Confirmar solicitud"}
        </Button>
      </div>
    </section>
  );
}
