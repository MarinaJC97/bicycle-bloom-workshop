import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_KEY, makeInitialState } from "../src/model.js";
import { createStore } from "../src/store.js";
import { StorageError, createStorageAdapter } from "../src/storage.js";
import { SEED_REQUESTS, SEED_STATE } from "../src/seed.js";
import { nextRequestCode } from "../src/rules.js";
import { createMemoryStorage, quotaError, snapshot } from "./helpers-storage.js";
import { validRequest, makeCommand } from "./helpers.js";

const today = "2026-12-01", now = "2026-12-01T12:00:00.000Z";
const boot = (storage, opts = {}) => { const store = createStore({ storage, seed: [validRequest()], ...opts }); store.init(); return store; };
const create = (store, id = "cmd-1", requestId = "req-6") => {
  const s = store.getState();
  return store.dispatch(makeCommand({ id, expectedRevision: s.revision, payload: { ...makeCommand().payload, requestId } }), { today, now });
};
const archive = (store, id, requestId) =>
  store.dispatch({ id, type: "archive-request", expectedRevision: store.getState().revision, payload: { requestId } }, { today, now });
const rejects = (fn, code) => assert.throws(fn, e => e instanceof StorageError && e.code === code, `se esperaba ${code}`);

// ---------- lectura, escritura, recuperación ----------
test("primer arranque: carga los registros iniciales una sola vez y los guarda con la clave propia", () => {
  const storage = createMemoryStorage();
  const store = boot(storage, { seed: SEED_STATE });
  assert.equal(store.getInfo().status, "seeded");
  assert.equal(store.getState().requests.find(r => r.id === "seed-1").code, "P-0005");
  assert.deepEqual(JSON.parse(storage.data.get(STORAGE_KEY)).requests, SEED_REQUESTS);
  const before = snapshot(storage), writesBefore = storage.writes.length;
  const again = boot(storage);
  assert.equal(again.getInfo().status, "loaded");
  assert.equal(again.getState().requests.length, 5);
  assert.equal(snapshot(storage), before);
  assert.equal(storage.writes.length, writesBefore, "recargar no escribe");
});
test("datos existentes no se sobrescriben con los de ejemplo", () => {
  const storage = createMemoryStorage();
  const own = makeInitialState({ requests: [validRequest({ id: "mine", code: "P-0010" })] });
  storage.data.set(STORAGE_KEY, JSON.stringify(own));
  const store = boot(storage);
  assert.deepEqual(store.getState().requests.map(r => r.code), ["P-0010"]);
  assert.equal(storage.writes.length, 0);
});
test("guardar y recuperar el estado completo: pedidos, borradores, propuestas, comandos, eventos y revisión", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  create(store);
  store.createDraft({ id: "d1", data: { nota: "hola" } }, { now });
  store.updateDraft("d1", { nota: "chau" }, { now });
  store.addProposal({ id: "pr1", requestId: "req-6", draftId: "d1", status: "Pendiente" }, { now });
  store.updateProposal("pr1", { status: "Aceptada" }, { now });
  const saved = store.getState();
  const reloaded = boot(storage).getState();
  assert.deepEqual(reloaded, saved);
  assert.equal(reloaded.requests.length, 2);
  assert.equal(reloaded.drafts[0].data.nota, "chau");
  assert.equal(reloaded.proposals[0].status, "Aceptada");
  assert.equal(reloaded.commandsApplied.length, 1);
  assert.equal(reloaded.events.length, 5);
  assert.equal(reloaded.revision, saved.revision);
  assert.equal(JSON.parse(storage.data.get(STORAGE_KEY)).schemaVersion, 3);
});
test("la secuencia P-XXXX se mantiene tras recargar y los códigos archivados no se reutilizan", () => {
  const storage = createMemoryStorage();
  let store = boot(storage);
  assert.equal(create(store, "c1", "r6").result.code, "P-0006");
  assert.equal(archive(store, "a1", "r6").result.code, "P-0006");
  store = boot(storage);
  assert.equal(store.getState().requests.find(r => r.id === "r6").status, "Archivado");
  assert.equal(create(store, "c2", "r7").result.code, "P-0007");
  archive(store, "a2", "r7");
  store = boot(storage);
  assert.equal(nextRequestCode(store.getState().requests), "P-0008");
  assert.equal(create(store, "c3", "r8").result.code, "P-0008");
});
test("los eventos históricos sobreviven a la recarga sin cambios", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  create(store);
  const firstEvent = store.getState().events[0];
  archive(store, "a1", "req-6");
  assert.deepEqual(boot(storage).getState().events[0], firstEvent);
});

// ---------- idempotencia tras recargar ----------
test("repetir un comando ya procesado tras recargar no duplica nada ni escribe", () => {
  const storage = createMemoryStorage();
  const first = create(boot(storage));
  const reloaded = boot(storage);
  const writes = storage.writes.length;
  const cmd = makeCommand({ expectedRevision: 1 });
  const again = reloaded.dispatch(cmd, { today, now });
  assert.equal(again.duplicate, true);
  assert.equal(again.persisted, false);
  assert.equal(again.result.code, first.result.code);
  assert.equal(reloaded.getState().requests.length, 2);
  assert.equal(storage.writes.length, writes);
});
test("mismo id con datos modificados se rechaza también tras recargar", () => {
  const storage = createMemoryStorage();
  create(boot(storage));
  const reloaded = boot(storage);
  const before = snapshot(storage);
  for (const change of [{ payload: { ...makeCommand().payload, fecha: "2026-12-08" } }, { type: "archive-request" }, { extra: 1 }])
    assert.throws(() => reloaded.dispatch({ ...makeCommand({ expectedRevision: 1 }), ...change }, { today, now }), /datos diferentes/);
  assert.equal(snapshot(storage), before);
});

// ---------- guardado atómico ----------
test("si falla la escritura no se confirma nada: estado, revisión, eventos, código y almacenamiento quedan igual", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const stateBefore = store.getState(), rawBefore = snapshot(storage);
  storage.onSet = () => { throw new Error("disco roto"); };
  rejects(() => create(store), "WRITE_FAILED");
  assert.deepEqual(store.getState(), stateBefore);
  assert.equal(store.getState().revision, stateBefore.revision);
  assert.equal(store.getState().events.length, stateBefore.events.length);
  assert.equal(snapshot(storage), rawBefore);
  storage.onSet = null;                       // reintento del mismo comando
  const retry = create(store);
  assert.equal(retry.result.code, "P-0006", "el código no se consumió con el fallo");
  assert.equal(retry.persisted, true);
  assert.equal(store.getState().requests.length, 2);
  assert.equal(store.dispatch(makeCommand(), { today, now }).duplicate, true, "el mismo comando idéntico ya está aplicado");
});
test("cuota excedida: error específico, sin cambios parciales y se puede reintentar", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const stateBefore = store.getState(), rawBefore = snapshot(storage);
  storage.onSet = () => { throw quotaError(); };
  rejects(() => create(store), "QUOTA_EXCEEDED");
  rejects(() => store.createDraft({ id: "d1", data: {} }, { now }), "QUOTA_EXCEEDED");
  assert.deepEqual(store.getState(), stateBefore);
  assert.equal(snapshot(storage), rawBefore);
  storage.onSet = null;
  assert.equal(store.createDraft({ id: "d1", data: {} }, { now }).persisted, true);
});
test("almacenamiento realmente lleno (cuota por tamaño)", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  storage.quota = [...storage.data].reduce((n, [k, v]) => n + k.length + v.length, 0) + 5;
  rejects(() => create(store), "QUOTA_EXCEEDED");
  assert.equal(store.getState().requests.length, 1);
});
test("un fallo de lectura al confirmar no deja cambios y la clave conserva el valor anterior", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const raw = storage.data.get(STORAGE_KEY);
  storage.onGet = () => { throw new Error("lectura rota"); };
  rejects(() => create(store), "READ_FAILED");
  storage.onGet = null;
  assert.equal(storage.data.get(STORAGE_KEY), raw);
  assert.equal(store.getState().revision, 1);
});
test("almacenamiento que acepta y no guarda: se detecta, no se confirma y se restaura", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const raw = storage.data.get(STORAGE_KEY);
  storage.dropWrites = true;
  rejects(() => create(store), "VERIFY_FAILED");
  storage.dropWrites = false;
  assert.equal(storage.data.get(STORAGE_KEY), raw);
  assert.equal(store.getState().revision, 1);
});
test("la escritura que no se puede releer se revierte al valor anterior", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const raw = storage.data.get(STORAGE_KEY);
  let reads = 0;
  storage.onGet = () => { if (++reads === 2) throw new Error("falla al releer"); }; // 1ª lectura: conflicto; 2ª: verificación
  rejects(() => create(store), "VERIFY_FAILED");
  storage.onGet = null;
  assert.equal(storage.data.get(STORAGE_KEY), raw);
  assert.equal(store.getState().revision, 1);
});
test("otra pestaña modificó los datos: conflicto, sin sobrescribir", () => {
  const storage = createMemoryStorage();
  const tabA = boot(storage), tabB = boot(storage);
  create(tabA, "c1", "r6");
  const afterA = storage.data.get(STORAGE_KEY);
  rejects(() => create(tabB, "c2", "r7"), "CONFLICT");
  assert.equal(storage.data.get(STORAGE_KEY), afterA);
  assert.equal(tabB.getState().requests.length, 1);
});
test("errores de negocio no tocan el almacenamiento ni el estado", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const raw = snapshot(storage), writes = storage.writes.length;
  assert.throws(() => store.dispatch(makeCommand({ payload: { ...makeCommand().payload, fecha: "2026-12-06" } }), { today, now }), /domingos/);
  assert.throws(() => store.dispatch(makeCommand({ expectedRevision: 9 }), { today, now }), /desactualizada/);
  assert.equal(snapshot(storage), raw);
  assert.equal(storage.writes.length, writes);
});
test("el estado confirmado no se puede alterar desde fuera", () => {
  const store = boot(createMemoryStorage());
  const s = store.getState();
  s.requests.length = 0; s.revision = 99;
  assert.equal(store.getState().requests.length, 1);
  assert.equal(store.getState().revision, 1);
});

// ---------- disponibilidad y lectura ----------
test("localStorage no disponible: se informa y no se confirma ninguna operación", () => {
  for (const storage of [null, undefined, {}, (() => { const s = createMemoryStorage(); s.onGet = () => { throw Object.assign(new Error("denied"), { name: "SecurityError" }); }; return s; })()]) {
    const store = boot(storage);
    assert.equal(store.getInfo().status, "unavailable");
    assert.equal(store.getInfo().writable, false);
    assert.equal(store.getState(), null);
    rejects(() => store.dispatch(makeCommand(), { today, now }), "UNAVAILABLE");
  }
});
test("error de lectura al iniciar: no se siembra ni se sobrescribe nada", () => {
  const storage = createMemoryStorage();
  storage.data.set(STORAGE_KEY, "contenido valioso");
  storage.onGet = () => { throw new Error("io"); };
  const store = boot(storage);
  assert.equal(store.getInfo().status, "read-error");
  assert.equal(store.getInfo().error.code, "READ_FAILED");
  rejects(() => store.dispatch(makeCommand(), { today, now }), "READ_FAILED");
  assert.equal(storage.data.get(STORAGE_KEY), "contenido valioso");
  assert.equal(storage.writes.length, 0);
});
test("primer arranque con escritura imposible: se informa y las operaciones fallan sin confirmarse", () => {
  const storage = createMemoryStorage();
  storage.onSet = () => { throw quotaError(); };
  const store = boot(storage);
  assert.equal(store.getInfo().status, "seeded-unsaved");
  assert.equal(store.getInfo().error.code, "QUOTA_EXCEEDED");
  rejects(() => create(store), "QUOTA_EXCEEDED");
  assert.equal(store.getState().requests.length, 1);
  assert.equal(storage.data.size, 0);
});
test("adaptador: clasifica errores de Web Storage", () => {
  const mk = err => createStorageAdapter({ getItem() { throw err; }, setItem() { throw err; }, removeItem() { throw err; } });
  assert.equal(createStorageAdapter(null).available, false);
  for (const [err, rc, wc] of [
    [quotaError(), "READ_FAILED", "QUOTA_EXCEEDED"],
    [Object.assign(new Error("x"), { name: "NS_ERROR_DOM_QUOTA_REACHED" }), "READ_FAILED", "QUOTA_EXCEEDED"],
    [Object.assign(new Error("x"), { name: "SecurityError" }), "UNAVAILABLE", "UNAVAILABLE"],
    [new Error("otro"), "READ_FAILED", "WRITE_FAILED"],
  ]) {
    const a = mk(err);
    assert.throws(() => a.read("k"), e => e.code === rc);
    assert.throws(() => a.write("k", "v"), e => e.code === wc);
  }
});

// ---------- datos corruptos ----------
const goodState = () => { const s = makeInitialState({ requests: [validRequest()] }); return JSON.parse(JSON.stringify(s)); };
const corrupt = {
  "JSON inválido": "{no es json",
  "JSON truncado": JSON.stringify(goodState()).slice(0, 80),
  "cadena vacía": "",
  "null": "null",
  "arreglo": "[]",
  "datos incompletos (sin colección)": JSON.stringify((() => { const s = goodState(); delete s.events; return s; })()),
  "datos incompletos (pedido sin tipo)": JSON.stringify((() => { const s = goodState(); delete s.requests[0].tipo; return s; })()),
  "identificadores duplicados": JSON.stringify((() => { const s = goodState(); s.drafts.push({ id: "seed-1", status: "Borrador", data: {}, createdAt: now, updatedAt: now }); return s; })()),
  "referencias inexistentes": JSON.stringify((() => { const s = goodState(); s.proposals.push({ id: "p", status: "x", createdAt: now, requestId: "fantasma" }); return s; })()),
  "incompatible con el esquema (rodado)": JSON.stringify((() => { const s = goodState(); s.requests[0].tipo = "Ruta"; return s; })()),
  "estado inventado": JSON.stringify((() => { const s = goodState(); s.requests[0].status = "Inventado"; return s; })()),
};
test("copias corruptas: se informa, no se sobrescribe el original, se conserva copia de diagnóstico y se bloquea el guardado", () => {
  for (const [name, raw] of Object.entries(corrupt)) {
    const storage = createMemoryStorage();
    storage.data.set(STORAGE_KEY, raw);
    const store = boot(storage), info = store.getInfo();
    assert.equal(info.status, "corrupt", name);
    assert.equal(info.writable, false, name);
    assert.equal(store.getState(), null, name);
    assert.equal(storage.data.get(STORAGE_KEY), raw, `${name}: el original no se toca`);
    assert.equal(storage.data.get(info.quarantineKey), raw, `${name}: copia de diagnóstico idéntica`);
    rejects(() => store.dispatch(makeCommand(), { today, now }), "BLOCKED");
    boot(storage); // arrancar de nuevo no multiplica las copias
    assert.equal([...storage.data.keys()].filter(k => k.includes(":corrupt:")).length, 1, name);
  }
});
test("versiones desconocidas se rechazan sin tocarlas", () => {
  for (const v of [99, 0, -1, 2.5, "2", null, undefined]) {
    const raw = JSON.stringify({ ...goodState(), schemaVersion: v });
    const storage = createMemoryStorage();
    storage.data.set(STORAGE_KEY, raw);
    const store = boot(storage);
    assert.equal(store.getInfo().status, "unsupported-version", String(v));
    assert.equal(storage.data.get(STORAGE_KEY), raw);
    assert.equal(storage.data.get(store.getInfo().quarantineKey), raw);
  }
});
test("empezar de cero solo tras conservar la copia y de forma explícita; el original queda en diagnóstico", () => {
  const storage = createMemoryStorage();
  storage.data.set(STORAGE_KEY, "{roto");
  const store = boot(storage);
  const { quarantineKey } = store.getInfo();
  store.startFresh();
  assert.equal(store.getInfo().status, "fresh-start");
  assert.equal(storage.data.get(quarantineKey), "{roto");
  assert.equal(store.getState().requests[0].code, "P-0005");
  assert.equal(create(store).result.code, "P-0006");
  assert.equal(boot(storage).getInfo().status, "loaded");
  assert.throws(() => store.startFresh(), /utilizables/);
});
test("sin copia de diagnóstico no se sobrescribe el original", () => {
  const storage = createMemoryStorage();
  storage.data.set(STORAGE_KEY, "{roto");
  storage.onSet = () => { throw quotaError(); };
  const store = boot(storage);
  assert.equal(store.getInfo().status, "corrupt");
  assert.equal(store.getInfo().quarantineKey, null);
  rejects(() => store.startFresh(), "BLOCKED");
  assert.equal(storage.data.get(STORAGE_KEY), "{roto");
});

// ---------- migraciones ----------
const v1Raw = () => JSON.stringify({ schemaVersion: 1, requests: [validRequest({ code: "P-0005" }), validRequest({ id: "seed-2", code: "P-0006", status: "Archivado", archivedAt: "2026-12-02T10:00:00.000Z" })],
  drafts: [{ id: "legacy-draft", data: { nota: "vieja" } }], proposals: [{ id: "legacy-prop", requestId: "seed-1" }] });
test("migra v1 a v3 conservando pedidos, códigos, borradores y propuestas; guarda respaldo y no repite la migración", () => {
  const storage = createMemoryStorage();
  const raw = v1Raw();
  storage.data.set(STORAGE_KEY, raw);
  const store = boot(storage), info = store.getInfo(), state = store.getState();
  assert.equal(info.status, "migrated");
  assert.equal(info.migratedFrom, 1);
  assert.equal(state.schemaVersion, 3);
  assert.deepEqual(state.requests.map(r => r.code), ["P-0005", "P-0006"]);
  assert.equal(state.requests[1].status, "Archivado");
  assert.equal(state.drafts[0].id, "legacy-draft");
  assert.equal(state.drafts[0].status, "Borrador");
  assert.equal(state.proposals[0].id, "legacy-prop");
  assert.equal(JSON.parse(storage.data.get(STORAGE_KEY)).schemaVersion, 3);
  assert.equal(storage.data.get(info.backupKey), raw, "respaldo byte a byte de la copia v1");
  // segunda carga: ya es v3, nada cambia
  const writes = storage.writes.length, stored = storage.data.get(STORAGE_KEY);
  const again = boot(storage);
  assert.equal(again.getInfo().status, "loaded");
  assert.deepEqual(again.getState(), state);
  assert.equal(storage.data.get(STORAGE_KEY), stored);
  assert.equal(storage.writes.length, writes);
  // la secuencia continúa sin reutilizar el código archivado
  assert.equal(create(again, "c1", "r7").result.code, "P-0007");
});
test("fallo de migración: original intacto, copia de diagnóstico y guardado bloqueado", () => {
  const storage = createMemoryStorage();
  const bad = JSON.stringify({ schemaVersion: 1, requests: [validRequest(), validRequest({ code: "P-0006" })], drafts: [], proposals: [] });
  storage.data.set(STORAGE_KEY, bad);
  const store = boot(storage);
  assert.equal(store.getInfo().status, "migration-failed");
  assert.equal(storage.data.get(STORAGE_KEY), bad);
  assert.equal(storage.data.get(store.getInfo().quarantineKey), bad);
  assert.equal(store.getState(), null);
  rejects(() => store.dispatch(makeCommand(), { today, now }), "BLOCKED");
});
test("si no se puede guardar el respaldo, no se reemplaza el original: queda legible y sin escritura", () => {
  const storage = createMemoryStorage();
  const raw = v1Raw();
  storage.data.set(STORAGE_KEY, raw);
  storage.onSet = k => { if (k.includes("backup")) throw quotaError(); };
  const store = boot(storage);
  assert.equal(store.getInfo().status, "migration-unsaved");
  assert.equal(store.getInfo().writable, false);
  assert.equal(storage.data.get(STORAGE_KEY), raw);
  assert.equal(store.getState().schemaVersion, 3);
  rejects(() => create(store, "c1", "r9"), "BLOCKED");
  storage.onSet = null;                       // al recargar con espacio, la migración se completa
  assert.equal(boot(storage).getInfo().status, "migrated");
});
test("si falla la escritura del resultado migrado, el original v1 sigue intacto", () => {
  const storage = createMemoryStorage();
  const raw = v1Raw();
  storage.data.set(STORAGE_KEY, raw);
  storage.onSet = k => { if (k === STORAGE_KEY) throw quotaError(); };
  const store = boot(storage);
  assert.equal(store.getInfo().status, "migration-unsaved");
  assert.equal(storage.data.get(STORAGE_KEY), raw);
});

// ---------- el commit se protege por sí mismo, con cualquier operación ----------
test("commit rechaza un estado nuevo con integridad rota y no escribe nada", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const raw = snapshot(storage), writes = storage.writes.length;
  const broken = s => ({ state: { ...s, proposals: [{ id: "p", status: "Pendiente", createdAt: now, requestId: "fantasma", baseRevision: s.revision, changes: {}, reason: "test", createdBy: "actor-demo", decision: null, decidedBy: null }], actors: [...s.actors, {id:"actor-demo",name:"Demo",kind:"synthetic"}] }, result: null });
  assert.throws(() => store.commit(broken), /pedido inexistente/);
  assert.throws(() => store.commit(s => ({ state: { ...s, revision: 0 } })), /revision/);
  assert.equal(snapshot(storage), raw);
  assert.equal(storage.writes.length, writes);
  assert.equal(store.getState().proposals.length, 0);
});
test("una operación que muta su entrada y falla no deja cambios parciales en el estado confirmado", () => {
  const storage = createMemoryStorage();
  const store = boot(storage);
  const before = store.getState();
  assert.throws(() => store.commit(s => { s.requests.length = 0; s.revision = 99; s.events.push({ id: "x" }); throw new Error("falla a mitad"); }), /a mitad/);
  assert.deepEqual(store.getState(), before);
  storage.onSet = () => { throw quotaError(); };      // mutación + fallo de escritura
  rejects(() => store.commit(s => { Object.assign(s.requests[0], { status: "Archivado", archivedAt: now }); return { state: { ...s, revision: s.revision + 1 }, result: null }; }), "QUOTA_EXCEEDED");
  assert.deepEqual(store.getState(), before);
  assert.equal(store.getState().requests[0].status, "Recibido");
});
