import test from "node:test";
import assert from "node:assert/strict";
import { makeInitialState, migrateV1toV2, migrateV2toV3, loadState, validateState } from "../src/model.js";
import { applyCommand, createDraft, updateDraft, reviewDraft, addProposal, updateProposal } from "../src/commands.js";
import { validRequest, makeCommand } from "./helpers.js";

const today = "2026-12-01";
const now = "2026-12-01T12:00:00.000Z";
const baseState = () => makeInitialState({ requests: [validRequest()] });

test("comando repetido idéntico es idempotente y cambios de cualquier campo se rechazan", () => {
  const first = applyCommand(baseState(), makeCommand(), { today, now });
  assert.equal(applyCommand(first.state, makeCommand(), { today, now }).duplicate, true);
  for (const change of [{ type: "otro" }, { expectedRevision: 2 }, { payload: { ...makeCommand().payload, descripcion: "otra" } }, { extra: 1 }])
    assert.throws(() => applyCommand(first.state, { ...makeCommand(), ...change }, { today, now }), /datos diferentes/);
});
test("comando con propiedades reordenadas sigue siendo idéntico", () => {
  const first = applyCommand(baseState(), makeCommand(), { today, now });
  const reordered = { payload: { fecha: "2026-12-07", frenosHidraulicos: true, servicio: "Puesta a punto", rodado: "29", tipo: "Montaña", requestId: "req-6" }, expectedRevision: 1, type: "create-request", id: "cmd-1" };
  assert.equal(applyCommand(first.state, reordered, { today, now }).duplicate, true);
});
test("comando rechaza revisión obsoleta, bicicleta, datos incompletos y fecha incorrecta", () => {
  assert.throws(() => applyCommand(baseState(), makeCommand({ expectedRevision: 0 }), { today, now }), /desactualizada/);
  assert.throws(() => applyCommand(baseState(), makeCommand({ payload: { ...makeCommand().payload, tipo: "Ruta", rodado: "29" } }), { today, now }), /incompatible/);
  assert.throws(() => applyCommand(baseState(), makeCommand({ payload: { ...makeCommand().payload, frenosHidraulicos: "sí" } }), { today, now }), /booleano/);
  assert.throws(() => applyCommand(baseState(), makeCommand({ payload: { ...makeCommand().payload, fecha: "2026-02-31" } }), { today, now }), /fecha/i);
});
test("crear, modificar y revisar borradores no consume códigos P", () => {
  const initial = baseState();
  const created = createDraft(initial, { id: "draft-1", data: { tipo: "Urbana", nota: "primera" } }, { now });
  assert.equal(created.state.requests.length, 1);
  assert.equal(created.state.drafts.length, 1);
  assert.equal(created.state.requests[0].code, "P-0005");
  const updated = updateDraft(created.state, "draft-1", { nota: "actualizada" }, { now: "2026-12-01T13:00:00.000Z" });
  assert.equal(updated.draft.data.nota, "actualizada");
  const reviewed = reviewDraft(updated.state, "draft-1", { now: "2026-12-01T14:00:00.000Z" });
  assert.equal(reviewed.draft.status, "Revisado");
  assert.equal(reviewed.state.requests.length, 1);
  assert.throws(() => updateDraft(reviewed.state, "draft-1", { nota: "tarde" }, { now }), /revisado/);
  assert.throws(() => reviewDraft(reviewed.state, "draft-1", { now }), /ya está revisado/);
});
test("archivar conserva antecedentes y no reutiliza códigos", () => {
  const state = baseState();
  const create = applyCommand(state, makeCommand(), { today, now });
  const beforeEvents = structuredClone(create.state.events);
  const archiveCommand = { id: "cmd-archive-1", type: "archive-request", expectedRevision: create.state.revision, payload: { requestId: "req-6" } };
  const archived = applyCommand(create.state, archiveCommand, { today, now: "2026-12-02T12:00:00.000Z" });
  assert.equal(archived.state.requests.find(r => r.id === "req-6").status, "Archivado");
  assert.equal(archived.state.requests.find(r => r.id === "req-6").code, "P-0006");
  assert.deepEqual(archived.state.events.slice(0, beforeEvents.length), beforeEvents);
  assert.equal(archived.state.requests[0].code, "P-0005");
  const next = applyCommand(archived.state, makeCommand({ id: "cmd-2", expectedRevision: archived.state.revision, payload: { ...makeCommand().payload, requestId: "req-7" } }), { today, now });
  assert.equal(next.result.code, "P-0007");
  assert.equal(applyCommand(archived.state, archiveCommand, { today, now }).duplicate, true);
  const archiveAgain = { id: "cmd-archive-2", type: "archive-request", expectedRevision: next.state.revision, payload: { requestId: "req-6" } };
  assert.throws(() => applyCommand(next.state, archiveAgain, { today, now }), /ya está archivado/);
});
test("propuestas y eventos mantienen trazabilidad sin alterar antecedentes", () => {
  const state = baseState();
  const draft = createDraft(state, { id: "draft-1", data: { nota: "origen" } }, { now });
  const previousEvents = structuredClone(draft.state.events);
  const proposal = addProposal(draft.state, { id: "proposal-1", requestId: "seed-1", draftId: "draft-1", status: "Pendiente", detail: "oferta" }, { now: "2026-12-01T13:00:00.000Z" });
  assert.equal(proposal.state.proposals[0].requestId, "seed-1");
  assert.equal(proposal.state.events.at(-1).proposalId, "proposal-1");
  assert.deepEqual(proposal.state.events.slice(0, previousEvents.length), previousEvents);
  const changed = updateProposal(proposal.state, "proposal-1", { status: "Aceptada", decisionReason: "confirmada" }, { now: "2026-12-01T14:00:00.000Z" });
  assert.equal(changed.proposal.status, "Aceptada");
  assert.equal(changed.state.events.at(-1).before, "Pendiente");
  assert.equal(changed.state.events.at(-1).after, "Aceptada");
  assert.deepEqual(changed.state.events.slice(0, proposal.state.events.length), proposal.state.events);
  assert.deepEqual(changed.state.drafts[0].data, { nota: "origen" });
  assert.equal(validateState(changed.state), true);
  assert.throws(() => updateProposal(changed.state, "proposal-1", { requestId: "other" }, { now }), /No se puede modificar requestId/);
  assert.throws(() => addProposal(proposal.state, { id: "proposal-2", requestId: "missing" }, { now }), /pedido inexistente/);
});
test("validación de referencias y estructura inválidas", () => {
  const state = baseState();
  state.drafts.push({ id: "draft-1", status: "Borrador", data: {}, createdAt: now, updatedAt: now, requestId: "missing" });
  assert.throws(() => validateState(state), /pedido inexistente/);
  const invalid = baseState();
  invalid.requests[0].status = "Inventado";
  assert.throws(() => validateState(invalid), /estado de pedido/);
  const dup = baseState();
  dup.drafts.push({ id: "seed-1", status: "Borrador", data: {}, createdAt: now, updatedAt: now });
  assert.throws(() => validateState(dup), /Id duplicado/);
});
test("migraciones rechazan JSON roto, IDs duplicados, referencias y estructuras inválidas", () => {
  assert.throws(() => loadState("{"), /JSON/);
  const duplicate = { schemaVersion: 1, requests: [validRequest(), validRequest({ code: "P-0006" })], drafts: [], proposals: [] };
  assert.throws(() => migrateV1toV2(duplicate), /Id duplicado/);
  const reference = { schemaVersion: 1, requests: [validRequest()], drafts: [], proposals: [{ id: "p1", requestId: "missing" }] };
  assert.throws(() => migrateV1toV2(reference), /pedido inexistente/);
  const malformed = { schemaVersion: 1, requests: [{ id: "r1" }], drafts: [], proposals: [] };
  assert.throws(() => migrateV1toV2(malformed), /campo/);
  const good = migrateV1toV2({ schemaVersion: 1, requests: [validRequest()], drafts: [{ id: "legacy-draft" }], proposals: [{ id: "legacy-proposal" }] });
  assert.equal(good.schemaVersion, 2);
  assert.equal(good.requests[0].id, "seed-1");
  assert.equal(good.drafts[0].status, "Borrador");
  assert.deepEqual(good.drafts[0].data, {});
  assert.equal(good.proposals[0].status, "Migrada");
});

// ---- Paso 2: cierre de revisión técnica ----
test("idempotencia se mantiene tras guardar y recargar (propiedades undefined)", () => {
  const cmd = makeCommand({ payload: { ...makeCommand().payload, descripcion: undefined } });
  const first = applyCommand(baseState(), cmd, { today, now });
  const reloaded = loadState(JSON.stringify(first.state));
  assert.equal(applyCommand(reloaded, cmd, { today, now }).duplicate, true);
  assert.equal(applyCommand(reloaded, makeCommand(), { today, now }).duplicate, true);
  assert.throws(() => applyCommand(reloaded, { ...cmd, payload: { ...cmd.payload, descripcion: "otra" } }, { today, now }), /datos diferentes/);
});
test("crear pedido desde un borrador lo vincula, conserva el borrador y no lo convierte dos veces", () => {
  const withDraft = createDraft(baseState(), { id: "draft-1", data: { nota: "x" } }, { now }).state;
  const cmd = makeCommand({ expectedRevision: withDraft.revision, payload: { ...makeCommand().payload, draftId: "draft-1" } });
  const created = applyCommand(withDraft, cmd, { today, now });
  const draft = created.state.drafts[0];
  assert.equal(draft.requestId, "req-6");
  assert.equal(draft.commandId, "cmd-1");
  assert.equal(draft.status, "Borrador");
  assert.deepEqual(draft.data, { nota: "x" });
  assert.equal(created.result.code, "P-0006");
  assert.equal(validateState(loadState(JSON.stringify(created.state))), true);
  const again = makeCommand({ id: "cmd-2", expectedRevision: created.state.revision, payload: { ...cmd.payload, requestId: "req-7" } });
  assert.throws(() => applyCommand(created.state, again, { today, now }), /ya originó un pedido/);
  assert.throws(() => applyCommand(withDraft, makeCommand({ expectedRevision: withDraft.revision, payload: { ...cmd.payload, draftId: "nope" } }), { today, now }), /Borrador inexistente/);
  assert.throws(() => applyCommand(withDraft, makeCommand({ expectedRevision: withDraft.revision, payload: { ...cmd.payload, draftId: 7 } }), { today, now }), /draftId inválido/);
});
test("las operaciones fallidas no alteran el estado de entrada y los borradores no consumen código", () => {
  const s = baseState();
  const snapshot = JSON.stringify(s);
  assert.throws(() => createDraft(s, { id: "seed-1", data: {} }, { now }));
  assert.throws(() => updateDraft(s, "nope", {}, { now }), /inexistente/);
  assert.throws(() => reviewDraft(s, "nope", { now }), /inexistente/);
  assert.throws(() => applyCommand(s, makeCommand({ payload: { ...makeCommand().payload, tipo: "Ruta", rodado: "29" } }), { today, now }));
  assert.equal(JSON.stringify(s), snapshot);
  let st = s;
  for (let i = 1; i <= 3; i++) st = createDraft(st, { id: `d${i}`, data: {} }, { now }).state;
  st = reviewDraft(updateDraft(st, "d1", { a: 1 }, { now }).state, "d1", { now }).state;
  assert.equal(applyCommand(st, makeCommand({ expectedRevision: st.revision }), { today, now }).result.code, "P-0006");
});
test("los eventos históricos conservan su contenido al cambiar el estado del pedido y tras recargar", () => {
  const created = applyCommand(baseState(), makeCommand(), { today, now });
  const archived = applyCommand(created.state, { id: "cmd-a", type: "archive-request", expectedRevision: created.state.revision, payload: { requestId: "req-6" } }, { today, now: "2026-12-02T10:00:00.000Z" });
  const [creation, archive] = loadState(JSON.stringify(archived.state)).events;
  assert.deepEqual(creation, { id: "evt-cmd-1", commandId: "cmd-1", requestId: "req-6", actor: "actor-demo", at: now, before: null, after: "Recibido", effect: "pedido-creado" });
  assert.deepEqual(archive, { id: "evt-cmd-a", commandId: "cmd-a", requestId: "req-6", actor: "actor-demo", at: "2026-12-02T10:00:00.000Z", before: "Recibido", after: "Archivado", effect: "pedido-archivado" });
  assert.equal(archived.state.requests[1].status, "Archivado");
  assert.equal(archived.state.requests[1].archivedAt, "2026-12-02T10:00:00.000Z");
});
test("archivar el pedido con el código más alto no libera su código", () => {
  const archived = applyCommand(baseState(), { id: "cmd-a", type: "archive-request", expectedRevision: 1, payload: { requestId: "seed-1" } }, { today, now });
  const reloaded = loadState(JSON.stringify(archived.state));
  const next = applyCommand(reloaded, makeCommand({ expectedRevision: reloaded.revision }), { today, now });
  assert.equal(next.result.code, "P-0006");
  assert.throws(() => applyCommand(reloaded, { id: "cmd-x", type: "archive-request", expectedRevision: reloaded.revision, payload: { requestId: "ghost" } }, { today, now }), /inexistente/);
});
test("referencias cruzadas entre pedidos, borradores, propuestas, comandos y eventos se validan", () => {
  const created = applyCommand(baseState(), makeCommand(), { today, now }).state;
  const clone = () => structuredClone(created);
  const cases = [
    [s => { s.events[0].requestId = "ghost"; }, /pedido inexistente/],
    [s => { s.events[0].commandId = "ghost"; }, /comando inexistente/],
    [s => { s.events[0].requestId = "seed-1"; }, /inconsistente con el comando/],
    [s => { s.commandsApplied[0].result.code = "P-0099"; }, /inconsistente/],
    [s => { s.events.pop(); }, /falta su evento/],
    [s => { s.events.push({ ...s.events[0], id: "evt-dup" }); }, /más de un evento/],
    [s => { s.proposals.push({ id: "p1", status: "Pendiente", createdAt: now, requestId: "seed-1", draftId: "ghost", baseRevision: 1, changes: {}, reason: "test", createdBy: "actor-demo", decision: null, decidedBy: null }); }, /borrador inexistente/],
    [s => { s.proposals.push({ id: "p1", status: "Pendiente", createdAt: now, requestId: "ghost", baseRevision: 1, changes: {}, reason: "test", createdBy: "actor-demo", decision: null, decidedBy: null }); }, /pedido inexistente/],
    [s => { s.drafts.push({ id: "d1", status: "Borrador", data: {}, createdAt: now, updatedAt: now, commandId: "ghost" }); }, /comando inexistente/],
    [s => { s.events.push({ id: "e2", actor: "a", at: now, effect: "x" }); }, /falta referencia/],
    [s => { s.requests.push({ ...s.requests[0], id: "dup-code" }); }, /Código de pedido duplicado/],
  ];
  for (const [mutate, expected] of cases) { const s = clone(); mutate(s); assert.throws(() => validateState(s), expected); }
  assert.equal(validateState(created), true);
});

test("migración v2→v3 completa metadatos de trazabilidad sin volver a ejecutar comandos",()=>{
  const applied = applyCommand(baseState(), makeCommand(), { today, now });
  const v2 = structuredClone(applied.state);
  v2.schemaVersion = 2;
  delete v2.actors; delete v2.commandsRejected;
  v2.commandsApplied = v2.commandsApplied.map(({id,command,result})=>({id,command,result}));
  v2.proposals = [
    { id: "legacy-proposal", requestId: "seed-1", status: "Pendiente", createdAt: now },
    { id: "legacy-approved", requestId: "seed-1", status: "Aceptada", createdAt: now },
  ];
  const migrated = migrateV2toV3(v2);
  assert.equal(migrated.schemaVersion,3);
  assert.equal(migrated.commandsApplied.length,1);
  assert.equal(migrated.commandsApplied[0].actorId,"actor-demo");
  assert.equal(migrated.commandsApplied[0].expectedRevision,1);
  assert.equal(migrated.commandsApplied[0].data.requestId,"req-6");
  assert.equal(migrated.events.length,1);
  assert.equal(migrated.proposals[0].baseRevision,v2.revision);
  assert.equal(migrated.proposals[0].createdBy,"actor-legacy");
  assert.equal(migrated.proposals[1].decision.status,"Aceptada");
  assert.equal(migrated.proposals[1].decidedBy,"actor-legacy");
  assert.equal(validateState(migrated),true);
});
