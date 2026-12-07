import { validateBikeSelection, validateBringDate, estimateRange, nextRequestCode } from "./rules.js";
import { validateState } from "./model.js";

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(v => (v === undefined ? "null" : canonical(v))).join(",")}]`;
  // Las propiedades undefined se ignoran: JSON las descarta al guardar, así que un
  // reintento idéntico debe seguir siendo idempotente tras un ciclo guardar/cargar.
  return `{${Object.keys(value).filter(k => value[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
}
function timestamp(value) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || !/^\d{4}-\d{2}-\d{2}T/.test(value))
    throw new Error("Fecha de operación inválida.");
  return value;
}
function eventId(prefix, id) { return `${prefix}-${id}`; }
function withActor(actors = [], actorId) {
  return actors.some(a => a.id === actorId) ? actors : [...actors, { id: actorId, name: actorId, kind: "synthetic" }];
}
function commandRecord(command, result, actorId, at) {
  return { id: command.id, type: command.type, entity: "request", actorId, at,
    expectedRevision: command.expectedRevision, data: structuredClone(command.payload),
    command: structuredClone(command), result };
}

export function applyCommand(state, command, { today, actor = "actor-demo", now = "2026-12-01T12:00:00.000Z" } = {}) {
  validateState(state);
  if (!command || typeof command !== "object" || Array.isArray(command) || typeof command.id !== "string" || !command.id.trim())
    throw new Error("Comando inválido: falta un id válido.");
  const existing = state.commandsApplied.find(c => c.id === command.id);
  if (existing) {
    if (canonical(existing.command) === canonical(command)) return { state, result: existing.result, duplicate: true };
    throw new Error("Id de comando reutilizado con datos diferentes.");
  }
  if (command.expectedRevision !== state.revision) throw new Error("Conflicto: revisión desactualizada.");
  if (!command.payload || typeof command.payload !== "object" || Array.isArray(command.payload)) throw new Error("Payload de comando inválido.");
  if (typeof actor !== "string" || !actor.trim()) throw new Error("Actor inválido.");
  timestamp(now);
  const p = command.payload;

  if (command.type === "create-request") {
    if (typeof p.requestId !== "string" || !p.requestId.trim()) throw new Error("Falta id del pedido.");
    if (state.requests.some(r => r.id === p.requestId)) throw new Error("El id del pedido ya existe.");
    if (p.draftId != null && (typeof p.draftId !== "string" || !p.draftId.trim())) throw new Error("draftId inválido.");
    const sourceDraft = p.draftId == null ? undefined : state.drafts.find(d => d.id === p.draftId);
    if (p.draftId != null && !sourceDraft) throw new Error("Borrador inexistente.");
    if (sourceDraft?.requestId) throw new Error("El borrador ya originó un pedido.");
    const bike = validateBikeSelection(p.tipo, p.rodado);
    if (!bike.valid) throw new Error(bike.error);
    const date = validateBringDate(p.fecha, today);
    if (!date.valid) throw new Error(date.error);
    if (typeof p.frenosHidraulicos !== "boolean") throw new Error("frenosHidraulicos debe ser booleano.");
    if (p.descripcion !== undefined && typeof p.descripcion !== "string") throw new Error("descripcion debe ser texto.");
    const range = estimateRange(p.servicio, p.frenosHidraulicos);
    const request = {
      id: p.requestId, code: nextRequestCode(state.requests), tipo: p.tipo, rodado: String(p.rodado),
      servicio: p.servicio, frenosHidraulicos: p.frenosHidraulicos, descripcion: p.descripcion ?? "",
      fecha: p.fecha, range, status: "Recibido", createdAt: now,
    };
    const result = { requestId: request.id, code: request.code, range };
    const event = { id: eventId("evt", command.id), commandId: command.id, requestId: request.id,
      actor, at: now, before: null, after: "Recibido", effect: "pedido-creado" };
    // Se vincula el borrador de origen con el pedido y el comando; el borrador se conserva.
    const drafts = sourceDraft
      ? state.drafts.map(d => d.id === sourceDraft.id ? { ...d, requestId: request.id, commandId: command.id } : d)
      : state.drafts;
    const next = { ...state, revision: state.revision + 1, requests: [...state.requests, request], drafts,
      actors: withActor(state.actors, actor), events: [...state.events, event],
      commandsApplied: [...state.commandsApplied, commandRecord(command, result, actor, now)] };
    validateState(next);
    return { state: next, result, duplicate: false };
  }

  if (command.type === "archive-request") {
    const request = state.requests.find(r => r.id === p.requestId);
    if (!request) throw new Error("Pedido inexistente.");
    if (request.status === "Archivado") throw new Error("El pedido ya está archivado.");
    const archived = { ...request, status: "Archivado", archivedAt: now };
    const requests = state.requests.map(r => r.id === request.id ? archived : r);
    const result = { requestId: request.id, code: request.code };
    const event = { id: eventId("evt", command.id), commandId: command.id, requestId: request.id,
      actor, at: now, before: request.status, after: "Archivado", effect: "pedido-archivado" };
    const next = { ...state, revision: state.revision + 1, requests, actors: withActor(state.actors, actor),
      events: [...state.events, event], commandsApplied: [...state.commandsApplied, commandRecord(command, result, actor, now)] };
    validateState(next);
    return { state: next, result, duplicate: false };
  }
  throw new Error("Tipo de comando no soportado.");
}

export function createDraft(state, { id, data }, { now = "2026-12-01T12:00:00.000Z", actor = "actor-demo" } = {}) {
  validateState(state); timestamp(now);
  if (typeof id !== "string" || !id.trim() || state.drafts.some(d => d.id === id)) throw new Error("Id de borrador inválido o duplicado.");
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Datos de borrador inválidos.");
  const draft = { id, status: "Borrador", data: structuredClone(data), createdAt: now, updatedAt: now };
  const event = { id: eventId("draft-created", id), draftId: id, actor, at: now, before: null, after: "Borrador", effect: "borrador-creado" };
  const next = { ...state, revision: state.revision + 1, actors: withActor(state.actors, actor),
    drafts: [...state.drafts, draft], events: [...state.events, event] };
  validateState(next); return { state: next, draft };
}
export function updateDraft(state, id, patch, { now = "2026-12-01T12:00:00.000Z", actor = "actor-demo" } = {}) {
  validateState(state); timestamp(now);
  const old = state.drafts.find(d => d.id === id);
  if (!old) throw new Error("Borrador inexistente.");
  if (old.status === "Revisado") throw new Error("No se puede modificar un borrador ya revisado.");
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("Cambios de borrador inválidos.");
  const updated = { ...old, data: { ...old.data, ...structuredClone(patch) }, updatedAt: now };
  const next = { ...state, revision: state.revision + 1, actors: withActor(state.actors, actor),
    drafts: state.drafts.map(d => d.id === id ? updated : d),
    events: [...state.events, { id: eventId("draft-updated", `${id}-${state.revision}`), draftId: id, actor, at: now,
      before: "Borrador", after: "Borrador", effect: "borrador-modificado" }] };
  validateState(next); return { state: next, draft: updated };
}
export function reviewDraft(state, id, { now = "2026-12-01T12:00:00.000Z", actor = "actor-demo" } = {}) {
  validateState(state); timestamp(now);
  const old = state.drafts.find(d => d.id === id);
  if (!old) throw new Error("Borrador inexistente.");
  if (old.status === "Revisado") throw new Error("El borrador ya está revisado.");
  const updated = { ...old, status: "Revisado", reviewedAt: now, updatedAt: now };
  const next = { ...state, revision: state.revision + 1, actors: withActor(state.actors, actor),
    drafts: state.drafts.map(d => d.id === id ? updated : d),
    events: [...state.events, { id: eventId("draft-reviewed", id), draftId: id, actor, at: now,
      before: "Borrador", after: "Revisado", effect: "borrador-revisado" }] };
  validateState(next); return { state: next, draft: updated };
}
export function addProposal(state, proposal, { now = "2026-12-01T12:00:00.000Z", actor = "actor-demo" } = {}) {
  validateState(state); timestamp(now);
  if (!proposal || typeof proposal.id !== "string" || !proposal.id.trim()) throw new Error("Propuesta inválida.");
  if (state.proposals.some(p => p.id === proposal.id)) throw new Error("Id de propuesta duplicado.");
  const status = proposal.status ?? "Pendiente";
  const decision = proposal.decision ?? (status === "Pendiente" ? null : { status, at: now, reason: proposal.decisionReason ?? "Decisión registrada." });
  const record = { ...structuredClone(proposal), status, baseRevision: proposal.baseRevision ?? state.revision,
    changes: structuredClone(proposal.changes ?? (proposal.detail ? { detail: proposal.detail } : {})),
    reason: proposal.reason ?? proposal.detail ?? "Propuesta registrada.", createdBy: proposal.createdBy ?? actor,
    createdAt: now, decision, decidedBy: proposal.decidedBy ?? (status === "Pendiente" ? null : actor) };
  const next = { ...state, revision: state.revision + 1, actors: withActor(withActor(state.actors, actor), record.createdBy),
    proposals: [...state.proposals, record],
    events: [...state.events, { id: eventId("proposal-created", record.id), proposalId: record.id,
      requestId: record.requestId, draftId: record.draftId, actor, at: now, before: null,
      after: record.status, effect: "propuesta-creada" }] };
  validateState(next); return { state: next, proposal: record };
}

export function updateProposal(state, id, patch, { now = "2026-12-01T12:00:00.000Z", actor = "actor-demo" } = {}) {
  validateState(state); timestamp(now);
  const old = state.proposals.find(p => p.id === id);
  if (!old) throw new Error("Propuesta inexistente.");
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("Cambios de propuesta inválidos.");
  for (const key of ["id", "createdAt", "requestId", "draftId", "baseRevision", "changes", "reason", "createdBy", "decision", "decidedBy"])
    if (Object.hasOwn(patch, key)) throw new Error(`No se puede modificar ${key} de una propuesta.`);
  for (const key of Object.keys(patch)) if (!["status", "decisionReason"].includes(key))
    throw new Error(`Campo de decisión no admitido: ${key}.`);
  const updated = { ...old };
  if (Object.hasOwn(patch, "status")) {
    updated.status = patch.status;
    if (patch.status === "Pendiente") { updated.decision = null; updated.decidedBy = null; }
    else { updated.decision = { status: patch.status, at: now, reason: patch.decisionReason ?? "Decisión registrada." }; updated.decidedBy = actor; }
  }
  const next = { ...state, revision: state.revision + 1, actors: withActor(state.actors, actor),
    proposals: state.proposals.map(p => p.id === id ? updated : p),
    events: [...state.events, { id: eventId("proposal-updated", `${id}-${state.revision}`),
      proposalId: id, requestId: old.requestId, draftId: old.draftId, actor, at: now,
      before: old.status, after: updated.status, effect: "propuesta-actualizada",
      ...(patch.decisionReason ? { reason: patch.decisionReason } : {}) }] };
  validateState(next); return { state: next, proposal: updated };
}
