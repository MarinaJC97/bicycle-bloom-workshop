import test from "node:test";
import assert from "node:assert/strict";
import { makeInitialState, loadState } from "../src/model.js";
import { createDraft } from "../src/commands.js";
import { saveWithRecovery } from "../src/persistence-contract.js";

const now = "2026-12-01T12:00:00.000Z";
test("guardado correcto confirma nextState", async () => {
  const currentState = makeInitialState();
  const nextState = createDraft(currentState, { id: "d1", data: {} }, { now }).state;
  let stored = null;
  const result = await saveWithRecovery({ currentState, nextState,
    save: async raw => { stored = raw; }, load: async () => stored });
  assert.equal(result.saved, true);
  assert.equal(result.state.revision, 2);
  assert.equal(loadState(stored).drafts[0].id, "d1");
});
test("si falla guardado, recupera última copia persistida y no devuelve cambios no guardados", async () => {
  const currentState = makeInitialState();
  const nextState = createDraft(currentState, { id: "d1", data: {} }, { now }).state;
  const persistedBefore = JSON.stringify(currentState);
  const result = await saveWithRecovery({ currentState, nextState,
    save: async () => { throw new Error("quota"); }, load: async () => persistedBefore });
  assert.equal(result.saved, false);
  assert.equal(result.recovered, true);
  assert.equal(result.state.revision, currentState.revision);
  assert.equal(result.state.drafts.length, 0);
});
test("si fallan guardado y recuperación, conserva snapshot actual en memoria", async () => {
  const currentState = makeInitialState();
  const nextState = createDraft(currentState, { id: "d1", data: {} }, { now }).state;
  const result = await saveWithRecovery({ currentState, nextState,
    save: async () => { throw new Error("write failed"); },
    load: async () => { throw new Error("read failed"); } });
  assert.equal(result.saved, false);
  assert.equal(result.recovered, false);
  assert.equal(result.state, currentState);
  assert.match(result.error.message, /recuperación/);
});
test("no hay adaptador localStorage y el contrato exige save/load inyectados", async () => {
  const state = makeInitialState();
  await assert.rejects(() => saveWithRecovery({ currentState: state, nextState: state }), /save y load/);
});

test("si la copia recuperada está corrupta, conserva el snapshot en memoria", async () => {
  const currentState = makeInitialState();
  const nextState = createDraft(currentState, { id: "d1", data: {} }, { now }).state;
  const result = await saveWithRecovery({ currentState, nextState,
    save: async () => { throw new Error("write failed"); },
    load: async () => "{json truncado" });
  assert.equal(result.saved, false);
  assert.equal(result.recovered, false);
  assert.equal(result.state, currentState);
});

// ---- Paso 2: cierre de revisión técnica ----
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const failingSave = async () => { throw new Error("write failed"); };
const states = () => {
  const currentState = makeInitialState();
  return { currentState, nextState: createDraft(currentState, { id: "d1", data: {} }, { now }).state };
};
test("si no existe copia persistida, no se declara recuperación y se conserva el snapshot", async () => {
  const { currentState, nextState } = states();
  const result = await saveWithRecovery({ currentState, nextState, save: failingSave, load: async () => null });
  assert.equal(result.saved, false);
  assert.equal(result.recovered, false);
  assert.equal(result.state, currentState);
  assert.equal(result.error.message, "write failed");
});
test("copia recuperada con JSON válido pero estructura inválida se descarta", async () => {
  const { currentState, nextState } = states();
  const bad = JSON.parse(JSON.stringify(nextState));
  bad.drafts.push({ ...bad.drafts[0] });
  for (const raw of [JSON.stringify(bad), "", "null", "[]", JSON.stringify({ schemaVersion: 99 })]) {
    const result = await saveWithRecovery({ currentState, nextState, save: failingSave, load: async () => raw });
    assert.equal(result.saved, false, raw);
    assert.equal(result.recovered, false, raw);
    assert.equal(result.state, currentState, raw);
    assert.ok(result.error instanceof AggregateError, raw);
  }
});
test("copia recuperada v1 se migra a v3", async () => {
  const { currentState, nextState } = states();
  const v1 = JSON.stringify({ schemaVersion: 1, requests: [], drafts: [{ id: "legacy" }], proposals: [] });
  const result = await saveWithRecovery({ currentState, nextState, save: failingSave, load: async () => v1 });
  assert.equal(result.recovered, true);
  assert.equal(result.state.schemaVersion, 3);
  assert.equal(result.state.drafts[0].id, "legacy");
});
test("estados de entrada inválidos se rechazan antes de intentar guardar", async () => {
  const { currentState, nextState } = states();
  let called = false;
  const save = async () => { called = true; };
  await assert.rejects(() => saveWithRecovery({ currentState, nextState: { ...nextState, revision: 0 }, save, load: async () => null }), /revision/);
  await assert.rejects(() => saveWithRecovery({ currentState: { ...currentState, drafts: null }, nextState, save, load: async () => null }), /Colección/);
  await assert.rejects(() => saveWithRecovery({ currentState, nextState, save, load: "no" }), /save y load/);
  assert.equal(called, false);
});
test("un guardado que lanza de forma síncrona también se recupera", async () => {
  const { currentState, nextState } = states();
  const persisted = JSON.stringify(currentState);
  const result = await saveWithRecovery({ currentState, nextState, save: () => { throw new Error("sync"); }, load: () => persisted });
  assert.equal(result.saved, false);
  assert.equal(result.recovered, true);
  assert.equal(result.state.drafts.length, 0);
});
test("límites de arquitectura: localStorage solo en storage.js, dominio sin navegador y sin red ni servicios externos", () => {
  // Sustituye al límite del Paso 2 («sin localStorage ni interfaz»), que el Paso 3 levanta a propósito.
  const root = join(fileURLToPath(new URL("..", import.meta.url)));
  const src = join(root, "src");
  const files = [];
  const walk = dir => { for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full); else files.push(full);
  } };
  walk(src);
  const strip = file => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1");
  const ui = file => file.startsWith(join(src, "ui"));
  const browser = /\b(sessionStorage|indexedDB|document\.|window\.|navigator\.|addEventListener)\b/;
  for (const file of files) {
    const code = strip(file);
    if (!ui(file)) assert.doesNotMatch(code, browser, `dominio sin API de navegador: ${file}`);
    if (!file.endsWith("storage.js") || file.endsWith("persistence-contract.js")) assert.doesNotMatch(code, /\blocalStorage\b/, `localStorage solo en storage.js: ${file}`);
    assert.doesNotMatch(code, /\b(fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource)|https?:\/\//, `sin red ni servicios externos: ${file}`);
    assert.doesNotMatch(code, /\b(stripe|mercadopago|paypal|google\.maps|openai|anthropic)\b/i, `sin pagos, mapas ni IA: ${file}`);
  }
  assert.ok(files.some(f => f.endsWith("storage.js")));
});
