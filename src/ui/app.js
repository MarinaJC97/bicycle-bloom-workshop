import { createStore } from "../store.js";
import { getDefaultStorage } from "../storage.js";
import { createRequestFlow, serviciosFor } from "../request-flow.js";
import { BIKE_RODADOS } from "../rules.js";
import { filterRequests, summarize } from "../queries.js";
import { renderApp, renderPanel, rodadoOptions } from "./render.js";

const root = document.getElementById("app");
const store = createStore({ storage: getDefaultStorage() });
store.init();                                  // recupera el estado guardado al iniciar
const flow = createRequestFlow({ store });
let filters = { status: "", tipo: "", servicio: "", desde: "", hasta: "", texto: "" };

function panelHtml() {
  const state = store.getState();
  if (!state) return "";
  return renderPanel({ requests: filterRequests(state, filters), summary: summarize(state), filters, options: { tipos: Object.keys(BIKE_RODADOS), servicios: serviciosFor() } });
}
function render(focusSelector = "[data-autofocus]") {
  root.innerHTML = renderApp(flow.getView(), panelHtml());
  root.querySelector(focusSelector)?.focus();
}
// Actualiza mensajes de error sin repintar (así un clic en un botón no se pierde al salir de un campo).
function syncErrors() {
  const { errors } = flow.getView();
  for (const f of ["tipo", "rodado", "servicio", "descripcion", "fecha"]) {
    const msg = document.getElementById(`e-${f}`), input = document.getElementById(`f-${f}`);
    if (msg) msg.textContent = errors[f] ?? "";
    if (input) { if (errors[f]) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid"); }
  }
}
// Al cambiar el tipo solo se actualiza el rodado: repintar todo rompería la búsqueda por teclado del <select>.
function syncRodado() {
  const v = flow.getView(), sel = document.getElementById("f-rodado");
  if (!sel) return;
  sel.innerHTML = rodadoOptions(v);
  sel.disabled = v.options.rodados.length === 0;
}
const refreshPanel = () => { const p = document.getElementById("panel"); if (p) p.innerHTML = panelHtml(); };

root.addEventListener("change", e => {
  const field = e.target.dataset?.field;
  if (field) {
    flow.setField(field, e.target.type === "checkbox" ? e.target.checked : e.target.value);
    if (field === "tipo") syncRodado();
    syncErrors();
  }
  if (e.target.dataset?.filter) { filters = { ...filters, [e.target.dataset.filter]: e.target.value }; refreshPanel(); }
});
root.addEventListener("input", e => {
  if (e.target.dataset?.field === "descripcion") flow.setField("descripcion", e.target.value);
  if (e.target.dataset?.filter === "texto") { filters = { ...filters, texto: e.target.value }; refreshPanel(); }
});
root.addEventListener("submit", e => { e.preventDefault(); const r = flow.review(); render(r.ok ? "[data-autofocus]" : "[aria-invalid='true']"); });
root.addEventListener("click", e => {
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (action === "back") { flow.back(); render(); }
  else if (action === "confirm") { const btn = e.target.closest("button"); btn.disabled = true; flow.confirm(); render(); }
  else if (action === "new") { flow.startNew(); render(); }
  else if (action === "fresh") { try { store.startFresh(); } catch { /* el aviso sigue visible */ } render(); }
});
render(null);
