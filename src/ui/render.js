// Funciones puras: reciben datos y devuelven HTML. Todo texto del usuario pasa por esc().
// Los textos y el formato viven en copy.js para que React y esta vista compartan la misma fuente.
import { esc, money, rangeText, dateText, MESSAGES, STATUS_TEXT } from "./copy.js";
export { esc, money, rangeText, dateText, MESSAGES, STATUS_TEXT };

const gear = `<svg class="ico" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" stroke-width="7" stroke-dasharray="5.2 4.7"/><circle cx="20" cy="20" r="10" fill="currentColor"/><circle cx="20" cy="20" r="4" fill="#ffd400"/></svg>`;
const wrench = `<svg class="ico" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M28 4a9 9 0 0 0-8 12L5 31a3 3 0 0 0 4 4l15-15a9 9 0 0 0 12-8l-6 3-4-4 3-6z" fill="currentColor"/></svg>`;

const field = (id, label, control, error) =>
  `<div class="field"><label for="f-${id}">${label}</label>${control}<p class="err" id="e-${id}">${error ? esc(error) : ""}</p></div>`;
const aria = (id, errors) => `aria-describedby="e-${id}"${errors[id] ? ' aria-invalid="true"' : ""}`;
const options = (items, current, placeholder) =>
  `<option value="">${placeholder}</option>` + items.map(i => `<option value="${esc(i.value)}"${i.value === current ? " selected" : ""}>${esc(i.label)}</option>`).join("");

export const rodadoOptions = v => options(v.options.rodados.map(r => ({ value: r, label: r })), v.draft.data.rodado, v.options.rodados.length ? "Elegí el rodado" : "Primero elegí el tipo");

function renderForm(v) {
  const d = v.draft.data, e = v.errors, o = v.options;
  return `<form data-form novalidate aria-labelledby="h-step"><h2 id="h-step" tabindex="-1" data-autofocus>Contanos qué necesita tu bici</h2>
${field("tipo", "Tipo de bicicleta", `<select id="f-tipo" data-field="tipo" ${aria("tipo", e)}>${options(o.tipos.map(t => ({ value: t, label: t })), d.tipo, "Elegí un tipo")}</select>`, e.tipo)}
${field("rodado", "Rodado", `<select id="f-rodado" data-field="rodado" ${aria("rodado", e)}${o.rodados.length ? "" : " disabled"}>${rodadoOptions(v)}</select>`, e.rodado)}
${field("servicio", "Servicio", `<select id="f-servicio" data-field="servicio" ${aria("servicio", e)}>${options(o.servicios.map(s => ({ value: s.nombre, label: s.nombre })), d.servicio, "Elegí un servicio")}</select>`, e.servicio)}
<div class="field check"><input type="checkbox" id="f-frenosHidraulicos" data-field="frenosHidraulicos"${d.frenosHidraulicos ? " checked" : ""}><label for="f-frenosHidraulicos">Tiene frenos hidráulicos</label></div>
${field("descripcion", "Contanos qué le pasa (opcional)", `<textarea id="f-descripcion" data-field="descripcion" rows="3" ${aria("descripcion", e)}>${esc(d.descripcion)}</textarea>`, e.descripcion)}
${field("fecha", "Día en que la vas a traer", `<input type="date" id="f-fecha" data-field="fecha" value="${esc(d.fecha)}" ${aria("fecha", e)}>`, e.fecha)}
<button type="submit" class="btn primary" data-action="review">Revisar solicitud</button></form>`;
}

function renderReview(v) {
  const d = v.draft.data;
  const rows = [["Bicicleta", `${d.tipo}, rodado ${d.rodado}`], ["Servicio", d.servicio], ["Frenos hidráulicos", d.frenosHidraulicos ? "Sí" : "No"],
    ["Descripción", d.descripcion.trim() || "Sin descripción"], ["Día de entrega", dateText(d.fecha)], ["Precio estimado", v.estimate ? rangeText(v.estimate) : "—"]];
  return `<section aria-labelledby="h-step"><h2 id="h-step" tabindex="-1" data-autofocus>Revisá tu solicitud</h2>
<dl class="review">${rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join("")}</dl>
<p class="note">El precio es orientativo. El taller define el precio final después de revisar la bici.</p>
<div class="actions"><button type="button" class="btn" data-action="back">Volver</button><button type="button" class="btn primary" data-action="confirm">Confirmar solicitud</button></div></section>`;
}

function renderConfirmed(v) {
  const c = v.confirmation;
  return `<section aria-labelledby="h-step" class="ok"><h2 id="h-step" tabindex="-1" data-autofocus>¡Listo, recibimos tu solicitud!</h2>
<p>Tu código es <strong class="code">${esc(c.code)}</strong>. Guardalo para consultarnos.</p>
<p>Precio estimado: <strong>${rangeText(c.range)}</strong></p>
<p class="note">Es un precio orientativo: el taller define el precio definitivo después de revisar la bicicleta.</p>
<button type="button" class="btn primary" data-action="new">Hacer otra solicitud</button></section>`;
}

export function renderPanel({ requests, summary, filters, options }) {
  const sel = (name, label, items) => `<label>${label}<select data-filter="${name}"><option value="">Todos</option>${items.map(i => `<option${i === filters[name] ? " selected" : ""}>${esc(i)}</option>`).join("")}</select></label>`;
  const estados = Object.keys(summary.porEstado);
  return `<h2>Solicitudes guardadas</h2>
<p class="summary">${summary.total} en total · ${estados.map(s => `${esc(s)}: ${summary.porEstado[s]}`).join(" · ")} · próximo código: ${esc(summary.proximoCodigo)}</p>
<div class="filters">${sel("status", "Estado", estados)}${sel("tipo", "Tipo", options.tipos)}${sel("servicio", "Servicio", options.servicios.map(s => s.nombre))}
<label>Desde<input type="date" data-filter="desde" value="${esc(filters.desde)}"></label><label>Hasta<input type="date" data-filter="hasta" value="${esc(filters.hasta)}"></label>
<label>Buscar<input type="search" data-filter="texto" value="${esc(filters.texto)}" placeholder="Código o descripción"></label></div>
<p aria-live="polite" class="count">${requests.length} resultado${requests.length === 1 ? "" : "s"}</p>
<div class="scroll"><table><thead><tr><th>Código</th><th>Bici</th><th>Servicio</th><th>Día</th><th>Estimado</th><th>Estado</th></tr></thead><tbody>${requests.map(r =>
  `<tr><td>${esc(r.code)}</td><td>${esc(r.tipo)} ${esc(r.rodado)}</td><td>${esc(r.servicio)}${r.frenosHidraulicos ? " (frenos hid.)" : ""}</td><td>${dateText(r.fecha)}</td><td>${rangeText(r.range)}</td><td>${esc(r.status)}</td></tr>`).join("") || `<tr><td colspan="6">No hay solicitudes con esos filtros.</td></tr>`}</tbody></table></div>`;
}

export function renderApp(v, panel) {
  const st = v.storage, blocked = !st.writable && st.status !== "uninitialized";
  const banner = STATUS_TEXT[st.status]
    ? `<div class="banner" role="alert"><p>${esc(STATUS_TEXT[st.status])}</p>${["corrupt", "unsupported-version", "migration-failed"].includes(st.status) && st.quarantineKey ? `<button type="button" class="btn" data-action="fresh">Empezar de cero (el original queda guardado aparte)</button>` : ""}</div>` : "";
  const saveErr = v.saveError ? `<div class="banner" role="alert"><p>${esc(MESSAGES[v.saveError.code] ?? "No se pudo confirmar la solicitud.")} Tus datos siguen acá y podés reintentar.</p></div>` : "";
  const main = blocked && v.step === "form" ? "" : v.step === "review" ? renderReview(v) : v.step === "confirmed" ? renderConfirmed(v) : renderForm(v);
  return `<header class="top"><a class="skip" href="#main">Ir al contenido</a><span class="logo">${gear}${wrench}<b>Taller de Bicis</b></span></header>
<main id="main"><div id="status" aria-live="polite">${banner}${saveErr}</div><div id="step">${main}</div>${panel ? `<section id="panel" class="panel">${panel}</section>` : ""}</main>`;
}
