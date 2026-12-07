import { BIKE_RODADOS, SERVICES, isValidCalendarDate, estimateRange } from "./rules.js";

export const STORAGE_KEY = "taller-bicis-demo";
export const V1_SCHEMA = 1;
export const V2_SCHEMA = 2;
export const V3_SCHEMA = 3;
const COLLECTIONS = ["requests", "drafts", "events", "commandsApplied", "proposals"];
const V3_COLLECTIONS = [...COLLECTIONS, "commandsRejected", "actors"];
const REQUEST_STATUSES = new Set(["Recibido", "Archivado"]);
const DRAFT_STATUSES = new Set(["Borrador", "Revisado"]);
const PROPOSAL_STATUSES = new Set(["Pendiente", "Aceptada", "Rechazada", "Migrada"]);

const fail = (message) => { throw new Error(message); };
const nonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isIsoDateTime = (value) => {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  return Boolean(match && isValidCalendarDate(match[1]) && Number(match[2]) <= 23 &&
    Number(match[3]) <= 59 && Number(match[4]) <= 59 && Number.isFinite(Date.parse(value)));
};

export function makeInitialState(seed = {}) {
  const state = {
    schemaVersion: V3_SCHEMA, revision: seed.revision ?? 1,
    requests: seed.requests ?? [], drafts: seed.drafts ?? [], events: seed.events ?? [],
    commandsApplied: seed.commandsApplied ?? [], proposals: seed.proposals ?? [],
    commandsRejected: seed.commandsRejected ?? [], actors: seed.actors ?? [],
  };
  validateState(state);
  return state;
}

function validateRequest(r, i) {
  const w = `Pedido ${i}`;
  if (!isObject(r)) fail(`${w}: registro inválido.`);
  for (const k of ["id", "code", "tipo", "rodado", "servicio", "fecha", "status", "createdAt"])
    if (!nonEmptyString(r[k])) fail(`${w}: campo ${k} incompleto o inválido.`);
  if (!/^P-\d{4,}$/.test(r.code)) fail(`${w}: código de pedido inválido.`);
  if (!BIKE_RODADOS[r.tipo]?.includes(String(r.rodado))) fail(`${w}: tipo o rodado incompatible.`);
  if (!Object.hasOwn(SERVICES, r.servicio)) fail(`${w}: servicio inválido.`);
  if (typeof r.frenosHidraulicos !== "boolean" || typeof r.descripcion !== "string") fail(`${w}: datos de bicicleta inválidos.`);
  if (!isValidCalendarDate(r.fecha)) fail(`${w}: fecha inválida.`);
  if (!REQUEST_STATUSES.has(r.status)) fail(`${w}: estado de pedido no admitido.`);
  if (!isIsoDateTime(r.createdAt)) fail(`${w}: createdAt inválido.`);
  if (r.status === "Archivado" && !isIsoDateTime(r.archivedAt)) fail(`${w}: archivedAt inválido.`);
  if (r.status !== "Archivado" && r.archivedAt !== undefined) fail(`${w}: archivedAt incompatible con estado activo.`);
  if (!isObject(r.range) || !Number.isSafeInteger(r.range.minimum) || !Number.isSafeInteger(r.range.maximum))
    fail(`${w}: rango de precios inválido.`);
  const expected = estimateRange(r.servicio, r.frenosHidraulicos);
  if (r.range.minimum !== expected.minimum || r.range.maximum !== expected.maximum)
    fail(`${w}: rango de precios inconsistente con el servicio.`);
}

function validateDraft(d, i) {
  if (!isObject(d) || !nonEmptyString(d.id)) fail(`Borrador ${i}: id incompleto o inválido.`);
  if (!DRAFT_STATUSES.has(d.status)) fail(`Borrador ${i}: estado inválido.`);
  if (!isObject(d.data)) fail(`Borrador ${i}: data debe ser un objeto.`);
  if (!isIsoDateTime(d.createdAt) || !isIsoDateTime(d.updatedAt)) fail(`Borrador ${i}: fechas inválidas.`);
  if (d.status === "Revisado" && !isIsoDateTime(d.reviewedAt)) fail(`Borrador ${i}: falta reviewedAt.`);
  if (d.requestId !== undefined && !nonEmptyString(d.requestId)) fail(`Borrador ${i}: requestId inválido.`);
  if (d.commandId !== undefined && !nonEmptyString(d.commandId)) fail(`Borrador ${i}: commandId inválido.`);
}
function validateCommandRecord(c, i, strict = false) {
  if (!isObject(c) || !nonEmptyString(c.id) || !isObject(c.command)) fail(`Comando aplicado ${i}: estructura inválida.`);
  if (c.command.id !== c.id || !nonEmptyString(c.command.type) ||
      !Number.isSafeInteger(c.command.expectedRevision) || !isObject(c.command.payload) || !isObject(c.result))
    fail(`Comando aplicado ${i}: comando o resultado inválido.`);
  if (!nonEmptyString(c.result.requestId) || !/^P-\d{4,}$/.test(c.result.code))
    fail(`Comando aplicado ${i}: resultado inválido.`);
  if (strict && (!nonEmptyString(c.type) || c.entity !== "request" || !nonEmptyString(c.actorId) ||
      !isIsoDateTime(c.at) || !Number.isSafeInteger(c.expectedRevision) || !isObject(c.data)))
    fail(`Comando aplicado ${i}: falta trazabilidad explícita (tipo, entidad, actor, instante, revisión o datos).`);
}
function validateRejectedCommand(c, i) {
  if (!isObject(c) || !nonEmptyString(c.id) || !nonEmptyString(c.type) || c.entity !== "request" ||
      !nonEmptyString(c.actorId) || !isIsoDateTime(c.at) || !Number.isSafeInteger(c.expectedRevision) ||
      !isObject(c.data) || !nonEmptyString(c.reason) || c.status !== "Rechazado")
    fail(`Comando rechazado ${i}: trazabilidad incompleta.`);
}
function validateActor(a, i) {
  if (!isObject(a) || !nonEmptyString(a.id) || !nonEmptyString(a.name) || !nonEmptyString(a.kind))
    fail(`Actor ${i}: registro inválido.`);
}
function validateEvent(e, i) {
  if (!isObject(e) || !nonEmptyString(e.id) || !nonEmptyString(e.actor) ||
      !nonEmptyString(e.effect) || !isIsoDateTime(e.at)) fail(`Evento ${i}: estructura o metadatos inválidos.`);
  if (e.before !== null && e.before !== undefined && !nonEmptyString(e.before)) fail(`Evento ${i}: before inválido.`);
  if (e.after !== undefined && !nonEmptyString(e.after)) fail(`Evento ${i}: after inválido.`);
  if (e.requestId !== undefined && !nonEmptyString(e.requestId)) fail(`Evento ${i}: requestId inválido.`);
  if (e.draftId !== undefined && !nonEmptyString(e.draftId)) fail(`Evento ${i}: draftId inválido.`);
  if (e.proposalId !== undefined && !nonEmptyString(e.proposalId)) fail(`Evento ${i}: proposalId inválido.`);
  if (e.reason !== undefined && !nonEmptyString(e.reason)) fail(`Evento ${i}: reason inválido.`);
  if (e.effect === "pedido-ajustado" && !nonEmptyString(e.reason)) fail(`Evento ${i}: un ajuste requiere motivo.`);
  if (e.commandId !== undefined && !nonEmptyString(e.commandId)) fail(`Evento ${i}: commandId inválido.`);
  if (!e.requestId && !e.draftId && !e.proposalId) fail(`Evento ${i}: falta referencia al elemento trazado.`);
}
function validateProposal(p, i, strict = false) {
  if (!isObject(p) || !nonEmptyString(p.id) || !nonEmptyString(p.status)) fail(`Propuesta ${i}: estructura inválida.`);
  if (strict && !PROPOSAL_STATUSES.has(p.status)) fail(`Propuesta ${i}: estado no admitido.`);
  if (p.requestId !== undefined && !nonEmptyString(p.requestId)) fail(`Propuesta ${i}: requestId inválido.`);
  if (p.draftId !== undefined && !nonEmptyString(p.draftId)) fail(`Propuesta ${i}: draftId inválido.`);
  if (!isIsoDateTime(p.createdAt)) fail(`Propuesta ${i}: createdAt inválido.`);
  if (strict && (!nonEmptyString(p.requestId) || !Number.isSafeInteger(p.baseRevision) || p.baseRevision < 1 ||
      p.baseRevision > Number.MAX_SAFE_INTEGER || !isObject(p.changes) || !nonEmptyString(p.reason) || !nonEmptyString(p.createdBy) ||
      !(p.decision === null || isObject(p.decision)) ||
      (p.decidedBy !== null && !nonEmptyString(p.decidedBy))))
    fail(`Propuesta ${i}: falta trazabilidad completa (registro, versión, cambios, motivo, creador o decisión).`);
  if (strict && p.status === "Pendiente" && (p.decision !== null || p.decidedBy !== null))
    fail(`Propuesta ${i}: una propuesta pendiente no puede tener decisión ni decisor.`);
  if (strict && p.status !== "Pendiente" && p.status !== "Migrada" && (!isObject(p.decision) || !nonEmptyString(p.decidedBy)))
    fail(`Propuesta ${i}: una propuesta decidida debe conservar decisión y decisor.`);
  if (strict && p.decision && (p.decision.status !== p.status || !isIsoDateTime(p.decision.at) || !nonEmptyString(p.decision.reason)))
    fail(`Propuesta ${i}: la decisión no coincide con el estado o carece de fecha/motivo.`);
}

export function validateState(s) {
  if (!isObject(s) || ![V1_SCHEMA, V2_SCHEMA, V3_SCHEMA].includes(s.schemaVersion)) fail("Versión de esquema desconocida.");
  if (!Number.isSafeInteger(s.revision) || s.revision < 1) fail("revision debe ser un entero positivo.");
  for (const k of COLLECTIONS) if (!Array.isArray(s[k])) fail(`Colección ausente o inválida: ${k}`);
  if (s.schemaVersion === V3_SCHEMA) for (const k of ["commandsRejected", "actors"]) if (!Array.isArray(s[k])) fail(`Colección ausente o inválida: ${k}`);
  const ids = new Set();
  const allCollections = s.schemaVersion === V3_SCHEMA ? V3_COLLECTIONS : COLLECTIONS;
  for (const collection of allCollections) for (const [i, record] of s[collection].entries()) {
    if (!isObject(record) || !nonEmptyString(record.id)) fail(`Registro sin id válido en ${collection}[${i}].`);
    if (ids.has(record.id)) fail(`Id duplicado: ${record.id}.`);
    ids.add(record.id);
  }
  s.requests.forEach(validateRequest);
  s.drafts.forEach(validateDraft);
  s.commandsApplied.forEach((c, i) => validateCommandRecord(c, i, s.schemaVersion === V3_SCHEMA));
  if (s.schemaVersion === V3_SCHEMA) { s.commandsRejected.forEach(validateRejectedCommand); s.actors.forEach(validateActor); }
  s.events.forEach(validateEvent);
  s.proposals.forEach((p, i) => validateProposal(p, i, s.schemaVersion === V3_SCHEMA));

  const requests = new Map(s.requests.map(x => [x.id, x]));
  const drafts = new Map(s.drafts.map(x => [x.id, x]));
  const commands = new Map(s.commandsApplied.map(x => [x.id, x]));
  const proposals = new Map(s.proposals.map(x => [x.id, x]));
  const codes = new Set();
  for (const r of requests.values()) {
    if (codes.has(r.code)) fail(`Código de pedido duplicado: ${r.code}.`);
    codes.add(r.code);
  }
  for (const d of drafts.values()) {
    if (d.requestId && !requests.has(d.requestId)) fail(`Borrador ${d.id}: pedido inexistente.`);
    if (d.commandId && !commands.has(d.commandId)) fail(`Borrador ${d.id}: comando inexistente.`);
  }
  for (const p of proposals.values()) {
    if (p.requestId && !requests.has(p.requestId)) fail(`Propuesta ${p.id}: pedido inexistente.`);
    if (p.draftId && !drafts.has(p.draftId)) fail(`Propuesta ${p.id}: borrador inexistente.`);
  }
  const eventsByCommand = new Map();
  for (const e of s.events) {
    if (e.requestId && !requests.has(e.requestId)) fail(`Evento ${e.id}: pedido inexistente.`);
    if (e.draftId && !drafts.has(e.draftId)) fail(`Evento ${e.id}: borrador inexistente.`);
    if (e.proposalId && !proposals.has(e.proposalId)) fail(`Evento ${e.id}: propuesta inexistente.`);
    if (e.commandId) {
      if (!commands.has(e.commandId)) fail(`Evento ${e.id}: comando inexistente.`);
      if (eventsByCommand.has(e.commandId)) fail(`Hay más de un evento para el comando ${e.commandId}.`);
      eventsByCommand.set(e.commandId, e);
      const cmd = commands.get(e.commandId);
      if (cmd.result.requestId !== e.requestId) fail(`Evento ${e.id}: referencia de pedido inconsistente con el comando.`);
    }
  }
  for (const c of s.commandsApplied) {
    if (s.schemaVersion === V3_SCHEMA) {
      const ev = eventsByCommand.get(c.id);
      if (ev && (c.actorId !== ev.actor || c.at !== ev.at || c.type !== c.command.type ||
          c.expectedRevision !== c.command.expectedRevision || JSON.stringify(c.data) !== JSON.stringify(c.command.payload)))
        fail(`Comando ${c.id}: metadatos de trazabilidad no coinciden con su evento/comando.`);
    }
    const req = requests.get(c.result.requestId);
    if (!req || req.code !== c.result.code) fail(`Comando ${c.id}: pedido o código de resultado inconsistente.`);
    if (!eventsByCommand.has(c.id)) fail(`Comando ${c.id}: falta su evento asociado.`);
    if (c.command.type === "create-request" && c.command.payload.requestId !== req.id)
      fail(`Comando ${c.id}: requestId del payload inconsistente.`);
    if (c.command.type === "archive-request" && c.command.payload.requestId !== req.id)
      fail(`Comando ${c.id}: requestId del archivo inconsistente.`);
    if (!["create-request", "archive-request"].includes(c.command.type)) fail(`Comando ${c.id}: tipo no admitido.`);
  }
  if (s.schemaVersion === V3_SCHEMA) {
    const rejectedIds = new Set(s.commandsRejected.map(c => c.id));
    for (const id of rejectedIds) if (commands.has(id) || eventsByCommand.has(id)) fail(`Comando rechazado ${id}: no puede estar aplicado ni tener evento.`);
    for (const e of s.events) if (e.actor && !nonEmptyString(e.actor)) fail(`Evento ${e.id}: actor inválido.`);
    const actorIds = new Set(s.actors.map(a => a.id));
    for (const c of [...s.commandsApplied, ...s.commandsRejected]) if (!actorIds.has(c.actorId)) fail(`Comando ${c.id}: actor inexistente.`);
    for (const e of s.events) if (!actorIds.has(e.actor)) fail(`Evento ${e.id}: actor inexistente.`);
    for (const c of s.commandsApplied) if (c.expectedRevision >= s.revision) fail(`Comando ${c.id}: revisión esperada no anterior al estado confirmado.`);
    for (const c of s.commandsRejected) if (c.expectedRevision > s.revision) fail(`Comando rechazado ${c.id}: revisión futura inválida.`);
    for (const p of s.proposals) {
      if (p.baseRevision > s.revision) fail(`Propuesta ${p.id}: versión de partida futura.`);
      if (!actorIds.has(p.createdBy)) fail(`Propuesta ${p.id}: creador inexistente.`);
      if (p.decidedBy !== null && !actorIds.has(p.decidedBy)) fail(`Propuesta ${p.id}: decisor inexistente.`);
    }
  }
  return true;
}

export function migrateV1toV2(v1) {
  if (!isObject(v1) || v1.schemaVersion !== V1_SCHEMA) fail("No es una copia v1 válida.");
  const candidate = {
    schemaVersion: V2_SCHEMA, revision: 1,
    requests: structuredClone(v1.requests ?? []),
    drafts: (v1.drafts ?? []).map(d => ({
      ...structuredClone(d), status: d.status ?? "Borrador", data: d.data ?? {},
      createdAt: d.createdAt ?? "2000-01-01T00:00:00.000Z",
      updatedAt: d.updatedAt ?? d.createdAt ?? "2000-01-01T00:00:00.000Z",
    })),
    events: [], commandsApplied: [],
    proposals: (v1.proposals ?? []).map(p => ({
      ...structuredClone(p), status: p.status ?? "Migrada",
      createdAt: p.createdAt ?? "2000-01-01T00:00:00.000Z",
    })),
  };
  validateState(candidate);
  return candidate;
}
export function migrateV2toV3(v2) {
  if (!isObject(v2) || v2.schemaVersion !== V2_SCHEMA) fail("No es una copia v2 válida.");
  const events = structuredClone(v2.events ?? []);
  const eventByCommand = new Map(events.filter(e => e.commandId).map(e => [e.commandId, e]));
  const actorsById = new Map();
  for (const e of events) if (e.actor) actorsById.set(e.actor, { id: e.actor, name: e.actor, kind: "legacy" });
  const commandsApplied = (v2.commandsApplied ?? []).map(c => {
    const e = eventByCommand.get(c.id);
    const command = c.command;
    const actorId = e?.actor ?? "actor-legacy";
    actorsById.set(actorId, actorsById.get(actorId) ?? { id: actorId, name: actorId, kind: "legacy" });
    return { ...structuredClone(c), type: command.type, entity: "request", actorId,
      at: e?.at ?? "2000-01-01T00:00:00.000Z", expectedRevision: command.expectedRevision,
      data: structuredClone(command.payload) };
  });
  const proposals = (v2.proposals ?? []).map(p => {
    const createdBy = p.createdBy ?? "actor-legacy";
    actorsById.set(createdBy, actorsById.get(createdBy) ?? { id: createdBy, name: createdBy, kind: "legacy" });
    const legacyStatus = p.status ?? "Migrada";
    const status = legacyStatus === "Propuesta" ? "Pendiente" : legacyStatus;
    const hasDecision = status !== "Pendiente" && status !== "Migrada";
    const decidedBy = p.decidedBy ?? (hasDecision ? createdBy : null);
    if (decidedBy) actorsById.set(decidedBy, actorsById.get(decidedBy) ?? { id: decidedBy, name: decidedBy, kind: "legacy" });
    return { ...structuredClone(p), status, baseRevision: p.baseRevision ?? v2.revision ?? 1,
      changes: p.changes ?? { legacyDetail: p.detail ?? "Sin detalle histórico" },
      reason: p.reason ?? p.detail ?? "Propuesta migrada desde esquema anterior.", createdBy,
      decision: p.decision ?? (hasDecision ? { status, at: p.decidedAt ?? p.createdAt ?? "2000-01-01T00:00:00.000Z", reason: p.decisionReason ?? "Decisión histórica migrada." } : null),
      decidedBy };
  });
  const candidate = { ...structuredClone(v2), schemaVersion: V3_SCHEMA,
    commandsApplied, commandsRejected: [], actors: [...actorsById.values()], proposals };
  validateState(candidate);
  return candidate;
}

export function loadState(raw) {
  if (raw == null) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { fail("La copia está truncada o no es JSON válido."); }
  let current = parsed;
  if (current?.schemaVersion === V1_SCHEMA) current = migrateV1toV2(current);
  if (current?.schemaVersion === V2_SCHEMA) current = migrateV2toV3(current);
  validateState(current);
  return current;
}
