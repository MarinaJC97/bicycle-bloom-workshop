import { useEffect, useRef } from "react";
import { Field, Select, TextArea, DateInput, Checkbox } from "./Fields.jsx";
import { SubmitButton } from "./Button.jsx";
import { money } from "../../copy.js";
import { serviceLabel, serviceUnit, HOURS_TEXT } from "../serviceLabels.js";

// Estimación en vivo a partir de la tarifa base del catálogo, solo como referencia.
function startingPrice(servicios, servicio) {
  const found = servicios.find(item => item.nombre === servicio);
  return found ? `${money(found.base)}${serviceUnit(servicio) ? ` ${serviceUnit(servicio)}` : ""}` : null;
}

export function RequestForm({ view, onSubmit, onFieldChange, focusError }) {
  const { draft, errors, options } = view;
  const data = draft.data;
  const headingRef = useRef(null);

  // Al montar o al cambiar de paso, el título recibe el foco (igual que la vista anterior).
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!focusError) return;
    const firstInvalid = ["tipo", "rodado", "servicio", "descripcion", "fecha"].find(name => errors[name]);
    if (firstInvalid) document.getElementById(`f-${firstInvalid}`)?.focus();
  }, [errors, focusError]);

  const errorProps = name => ({ invalid: Boolean(errors[name]), describedBy: `e-${name}` });
  const from = startingPrice(options.servicios, data.servicio);

  return (
    <form
      noValidate
      aria-labelledby="h-step"
      onSubmit={event => {
        event.preventDefault();
        onSubmit();
      }}
      className="ticket p-5 sm:p-7 lg:p-8"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="h-step" tabIndex={-1} data-autofocus ref={headingRef} className="text-[1.9rem] sm:text-[2.15rem]">
            Contanos qué necesita tu bici
          </h2>
          <p className="mt-1.5 max-w-[46ch] text-[0.95rem] text-shop-ink/65">
            Revisá los datos antes de confirmar la solicitud. No se guarda nada hasta que la confirmes; no se envía al taller.
          </p>
        </div>
        {from ? (
          <p className="rounded-[3px] bg-shop-bg px-3 py-2 text-[0.85rem] text-shop-ink/70">
            Desde <b className="font-sans text-shop-ink">{from}</b>
            <span className="mt-1 block">Tarifa base orientativa, no el presupuesto completo.</span>
          </p>
        ) : null}
      </div>

      <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        <Field id="tipo" label="Tipo de bicicleta" error={errors.tipo}>
          <Select
            id="tipo"
            value={data.tipo}
            onChange={value => onFieldChange("tipo", value)}
            options={options.tipos.map(tipo => ({ value: tipo, label: tipo }))}
            placeholder="Elegí un tipo"
            {...errorProps("tipo")}
          />
        </Field>

        <Field id="rodado" label="Rodado" error={errors.rodado}>
          <Select
            id="rodado"
            value={data.rodado}
            onChange={value => onFieldChange("rodado", value)}
            options={options.rodados.map(rodado => ({ value: rodado, label: rodado }))}
            placeholder={options.rodados.length ? "Elegí el rodado" : "Primero elegí el tipo"}
            disabled={options.rodados.length === 0}
            {...errorProps("rodado")}
          />
        </Field>

        <Field id="servicio" label="Servicio" error={errors.servicio} className="sm:col-span-2">
          <Select
            id="servicio"
            value={data.servicio}
            onChange={value => onFieldChange("servicio", value)}
            options={options.servicios.map(servicio => ({
              value: servicio.nombre,
              label: `${serviceLabel(servicio.nombre)} · ${money(servicio.base)}${serviceUnit(servicio.nombre) ? ` ${serviceUnit(servicio.nombre)}` : ""}`,
            }))}
            placeholder="Elegí un servicio"
            {...errorProps("servicio")}
          />
        </Field>

        <div className="sm:col-span-2">
          <Checkbox
            id="frenosHidraulicos"
            label="Tiene frenos hidráulicos"
            checked={data.frenosHidraulicos}
            onChange={checked => onFieldChange("frenosHidraulicos", checked)}
          />
          {errors.frenosHidraulicos ? (
            <p id="e-frenosHidraulicos" className="mt-1 text-[0.85rem] text-shop-error">
              {errors.frenosHidraulicos}
            </p>
          ) : null}
        </div>

        <Field id="descripcion" label="Contanos qué le pasa (opcional)" error={errors.descripcion} className="sm:col-span-2">
          <TextArea
            id="descripcion"
            value={data.descripcion}
            onChange={value => onFieldChange("descripcion", value)}
            {...errorProps("descripcion")}
          />
        </Field>

        <Field id="fecha" label="Día en que la vas a traer" error={errors.fecha} className="sm:col-span-2 sm:max-w-[19rem]">
          <DateInput id="fecha" value={data.fecha} onChange={value => onFieldChange("fecha", value)} {...errorProps("fecha")} />
          <p className="mt-1 text-[0.82rem] text-shop-ink/60">Horarios informativos: {HOURS_TEXT.charAt(0).toLowerCase() + HOURS_TEXT.slice(1)} Los domingos está cerrado.</p>
        </Field>
      </div>

      <div className="mt-4 flex justify-end border-t border-shop-ink/10 pt-5">
        <SubmitButton className="w-full sm:w-auto">Revisar solicitud</SubmitButton>
      </div>
    </form>
  );
}
