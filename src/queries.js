import { nextRequestCode } from "./rules.js";

const codeNumber = r => Number(/^P-(\d+)$/.exec(r.code)?.[1] ?? 0);

// Todo se calcula a partir de los registros guardados; no hay cifras independientes.
export function filterRequests(state, { status = "", servicio = "", tipo = "", desde = "", hasta = "", texto = "" } = {}) {
  const q = texto.trim().toLowerCase();
  return state.requests
    .filter(r => (!status || r.status === status) && (!servicio || r.servicio === servicio) && (!tipo || r.tipo === tipo)
      && (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta)
      && (!q || r.code.toLowerCase().includes(q) || r.descripcion.toLowerCase().includes(q)))
    .sort((a, b) => codeNumber(b) - codeNumber(a));
}

export function summarize(state) {
  const count = key => state.requests.reduce((acc, r) => ({ ...acc, [r[key]]: (acc[r[key]] ?? 0) + 1 }), {});
  return { total: state.requests.length, porEstado: count("status"), porServicio: count("servicio"), proximoCodigo: nextRequestCode(state.requests) };
}

// Conciliación independiente basada en eventos: no sustituye registros; señala discrepancias.
export function reconcile(state) {
  const created = state.events.filter(e => e.effect === "pedido-creado" && e.requestId).length;
  const live = state.requests.length;
  const ids = new Set(state.requests.map(r => r.id));
  const orphanEvents = state.events.filter(e => e.requestId && !ids.has(e.requestId)).map(e => e.id);
  const eventRequestIds = new Set(state.events.filter(e => e.effect === "pedido-creado").map(e => e.requestId));
  const missingCreateEvents = state.requests.filter(r => !eventRequestIds.has(r.id)).map(r => r.id);
  return { requests: live, createEvents: created, orphanEvents, missingCreateEvents,
    reconciled: orphanEvents.length === 0 && missingCreateEvents.length === 0 && live === created };
}
export function exportStateJSON(state) { return JSON.stringify(state, null, 2); }
export function exportRequestsCSV(state) {
  const headers = ["id","code","tipo","rodado","servicio","frenosHidraulicos","descripcion","fecha","minimum","maximum","status","createdAt"];
  const rows = state.requests.map(r => [r.id,r.code,r.tipo,r.rodado,r.servicio,r.frenosHidraulicos,r.descripcion,r.fecha,r.range.minimum,r.range.maximum,r.status,r.createdAt]);
  const quote = v => `"${String(v ?? "").replaceAll('"','""')}"`;
  return [headers.map(quote).join(","), ...rows.map(row => row.map(quote).join(","))].join("\r\n");
}
