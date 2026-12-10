import { EMPTY_FILTERS } from "../../copy.js";
import { dateText, rangeText } from "../../copy.js";
import { serviceLabel } from "../serviceLabels.js";

function FilterSelect({ name, label, value, options, onChange, labelOf = option => option }) {
  return (
    <label className="flex flex-col gap-1 text-[0.8rem] font-semibold text-shop-ink/70">
      {label}
      <select
        data-filter={name}
        value={value}
        onChange={event => onChange(name, event.target.value)}
        className="min-h-10 rounded-[3px] border border-shop-ink/30 bg-white px-2 py-1.5 font-sans text-[0.9rem] font-normal text-shop-ink"
      >
        <option value="">Todos</option>
        {options.map(option => (
          <option key={option} value={option}>
            {labelOf(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function FilterDate({ name, label, value, onChange }) {
  return (
    <label className="flex flex-col gap-1 text-[0.8rem] font-semibold text-shop-ink/70">
      {label}
      <input
        type="date"
        data-filter={name}
        value={value}
        onChange={event => onChange(name, event.target.value)}
        className="min-h-10 rounded-[3px] border border-shop-ink/30 bg-white px-2 py-1.5 font-sans text-[0.9rem] font-normal text-shop-ink"
      />
    </label>
  );
}

export function RequestsPanel({ requests, summary, filters, options, onChange, onClear }) {
  const estados = Object.keys(summary.porEstado);
  const hasFilters = Object.entries(filters).some(([key, value]) => key !== "texto" && value !== "");
  const countText = `${requests.length} resultado${requests.length === 1 ? "" : "s"}`;

  return (
    <section className="ticket p-5 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[1.55rem] sm:text-[1.75rem]">Solicitudes guardadas</h2>
        <p className="summary text-[0.85rem] text-shop-ink/65">
          {summary.total} en total · {estados.map(estado => `${estado}: ${summary.porEstado[estado]}`).join(" · ")} · próximo
          código: <b className="font-semibold text-shop-ink">{summary.proximoCodigo}</b>
        </p>
      </div>

      <div className="filters mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <FilterSelect name="status" label="Estado" value={filters.status} options={estados} onChange={onChange} />
        <FilterSelect name="tipo" label="Tipo" value={filters.tipo} options={options.tipos} onChange={onChange} />
        <FilterSelect
          name="servicio"
          label="Servicio"
          value={filters.servicio}
          options={options.servicios.map(servicio => servicio.nombre)}
          labelOf={serviceLabel}
          onChange={onChange}
        />
        <FilterDate name="desde" label="Desde" value={filters.desde} onChange={onChange} />
        <FilterDate name="hasta" label="Hasta" value={filters.hasta} onChange={onChange} />
        <label className="col-span-2 flex flex-col gap-1 text-[0.8rem] font-semibold text-shop-ink/70 sm:col-span-3 lg:col-span-1">
          Buscar
          <input
            type="search"
            data-filter="texto"
            value={filters.texto}
            onChange={event => onChange("texto", event.target.value)}
            placeholder="Código o descripción"
            className="min-h-10 w-full rounded-[3px] border border-shop-ink/30 bg-white px-2 py-1.5 font-sans text-[0.9rem] font-normal text-shop-ink placeholder:text-shop-ink/40"
          />
        </label>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p aria-live="polite" className="count text-[0.85rem] font-semibold text-shop-ink/70">
          {countText}
        </p>
        {hasFilters || filters.texto ? (
          <button
            type="button"
            onClick={() => onClear(EMPTY_FILTERS)}
            className="text-[0.8rem] font-semibold text-shop-blue underline decoration-shop-blue/40 underline-offset-2 hover:decoration-shop-blue"
          >
            Limpiar filtros
          </button>
        ) : null}
      </div>

      <div className="-mx-5 mt-2 overflow-x-auto sm:-mx-6 lg:mx-0">
        <table className="w-full min-w-0 border-collapse text-left text-[0.9rem]">
          <thead className="hidden lg:table-header-group">
            <tr className="bg-shop-ink text-shop-yellow">
              {["Código", "Bici", "Servicio", "Día", "Estimado", "Estado"].map(title => (
                <th key={title} scope="col" className="whitespace-nowrap px-3 py-2 font-display text-[0.9rem] font-semibold">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-shop-ink/55">
                  No hay solicitudes con esos filtros.
                </td>
              </tr>
            ) : (
              requests.map(request => (
                <tr
                  key={request.id}
                  className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-shop-ink/12 px-4 py-3 lg:table-row lg:border-b lg:px-3 lg:py-2.5"
                >
                  <td className="font-display text-[1.05rem] font-semibold lg:whitespace-nowrap">
                    <span className="cell-label lg:hidden">Código </span>
                    {request.code}
                  </td>
                  <td className="text-right lg:table-cell lg:text-left lg:whitespace-nowrap">
                    <span className="cell-label lg:hidden">Bici </span>
                    {request.tipo} {request.rodado}
                  </td>
                  <td className="col-span-2 lg:table-cell lg:whitespace-nowrap">
                    <span className="cell-label lg:hidden">Servicio </span>
                    {serviceLabel(request.servicio)}
                    {request.frenosHidraulicos ? <span className="text-shop-ink/55"> (frenos hid.)</span> : null}
                  </td>
                  <td className="col-span-2 lg:table-cell lg:whitespace-nowrap">
                    <span className="cell-label lg:hidden">Día </span>
                    {dateText(request.fecha)}
                  </td>
                  <td className="col-span-2 lg:table-cell lg:whitespace-nowrap">
                    <span className="cell-label lg:hidden">Estimado </span>
                    {rangeText(request.range)}
                  </td>
                  <td className="col-span-2 lg:table-cell lg:whitespace-nowrap">
                    <span
                      className={`inline-block rounded-[2px] px-2 py-0.5 text-[0.78rem] font-semibold ${
                        request.status === "Archivado" ? "bg-shop-ink/10 text-shop-ink/60" : "bg-shop-yellow/35 text-shop-ink"
                      }`}
                    >
                      {request.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
