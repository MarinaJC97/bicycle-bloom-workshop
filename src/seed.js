import { estimateRange } from "./rules.js";

// Escenario sintético de demostración. Los cinco comandos aplicados explican el estado
// inicial; no se vuelven a ejecutar al iniciar. El sexto queda en el registro de rechazos
// y deliberadamente no tiene evento de dominio.
const ACTORS = Object.freeze([
  Object.freeze({ id: "actor-taller", name: "Operador del taller (demo)", kind: "synthetic" }),
  Object.freeze({ id: "actor-revisor", name: "Revisor del taller (demo)", kind: "synthetic" }),
]);

const REQUESTS = [
  { id: "history-1", code: "P-0001", tipo: "Urbana", rodado: "28", servicio: "Mantenimiento básico", frenosHidraulicos: false, descripcion: "Ajuste general de uso urbano", fecha: "2026-12-02", createdAt: "2026-11-26T09:00:00.000Z" },
  { id: "history-2", code: "P-0002", tipo: "Ruta", rodado: "700c", servicio: "Centrado de rueda", frenosHidraulicos: false, descripcion: "Revisión de rueda delantera", fecha: "2026-12-03", createdAt: "2026-11-27T10:00:00.000Z" },
  { id: "history-3", code: "P-0003", tipo: "Gravel", rodado: "700c", servicio: "Purgado de frenos hidráulicos", frenosHidraulicos: true, descripcion: "Revisión de frenos", fecha: "2026-12-04", createdAt: "2026-11-28T11:00:00.000Z" },
  { id: "history-4", code: "P-0004", tipo: "Montaña", rodado: "27.5", servicio: "Armado de bici nueva", frenosHidraulicos: false, descripcion: "Armado inicial", fecha: "2026-12-05", createdAt: "2026-11-29T12:00:00.000Z" },
  // Se conserva literalmente el registro original P-0005.
  { id: "seed-1", code: "P-0005", tipo: "Montaña", rodado: "29", servicio: "Puesta a punto", frenosHidraulicos: true, descripcion: "Revisión general", fecha: "2026-12-07", createdAt: "2026-12-01T12:00:00.000Z" },
].map(r => Object.freeze({ ...r, range: estimateRange(r.servicio, r.frenosHidraulicos), status: "Recibido" }));

const APPLIED = REQUESTS.map((request, index) => {
  const id = `seed-command-${String(index + 1).padStart(2, "0")}`;
  const at = request.createdAt;
  const expectedRevision = index + 1;
  const payload = {
    requestId: request.id, tipo: request.tipo, rodado: request.rodado, servicio: request.servicio,
    frenosHidraulicos: request.frenosHidraulicos, descripcion: request.descripcion, fecha: request.fecha,
  };
  const command = { id, type: "create-request", expectedRevision, payload };
  return Object.freeze({
    id, type: "create-request", entity: "request", actorId: "actor-taller", at,
    expectedRevision, data: payload, command,
    result: { requestId: request.id, code: request.code, range: request.range },
  });
});

const EVENTS = APPLIED.map((command, index) => Object.freeze({
  id: `evt-${command.id}`, commandId: command.id, requestId: command.result.requestId,
  actor: command.actorId, at: command.at, before: null, after: "Recibido", effect: "pedido-creado",
}));

export const SEED_REQUESTS = Object.freeze(REQUESTS);
export const SEED_STATE = Object.freeze({
  revision: 6,
  requests: SEED_REQUESTS,
  drafts: Object.freeze([]),
  events: Object.freeze(EVENTS),
  commandsApplied: Object.freeze(APPLIED),
  commandsRejected: Object.freeze([Object.freeze({
    id: "seed-command-06", type: "create-request", entity: "request", actorId: "actor-revisor",
    at: "2026-12-01T15:00:00.000Z", expectedRevision: 6,
    data: { requestId: "seed-rejected-request", tipo: "Ruta", rodado: "29", servicio: "Puesta a punto", frenosHidraulicos: false, fecha: "2026-12-08" },
    status: "Rechazado", reason: "Rodado incompatible: Ruta requiere 700c.",
  })]),
  actors: ACTORS,
  proposals: Object.freeze([
    Object.freeze({ id: "seed-proposal-pending", requestId: "seed-1", baseRevision: 6,
      changes: { descripcion: "Añadir observación del cliente" }, reason: "Solicitud de aclaración antes de la recepción.",
      createdBy: "actor-taller", status: "Pendiente", createdAt: "2026-12-01T13:00:00.000Z", decision: null, decidedBy: null }),
    Object.freeze({ id: "seed-proposal-rejected", requestId: "history-4", baseRevision: 6,
      changes: { servicio: "Puesta a punto" }, reason: "Propuesta de cambio de servicio solicitada para demostración.",
      createdBy: "actor-taller", status: "Rechazada", createdAt: "2026-12-01T14:00:00.000Z",
      decision: { status: "Rechazada", at: "2026-12-01T14:30:00.000Z", reason: "Se mantiene el servicio originalmente solicitado." },
      decidedBy: "actor-revisor" }),
  ]),
});
