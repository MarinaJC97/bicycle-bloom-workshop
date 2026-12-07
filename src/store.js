import { makeInitialState, STORAGE_KEY, validateState } from "./model.js";
import { applyCommand, createDraft, updateDraft, reviewDraft, addProposal, updateProposal } from "./commands.js";
import { StorageError, createStorageAdapter } from "./storage.js";
import { migrateToCurrent, parseStored } from "./migrations.js";
import { SEED_STATE } from "./seed.js";

// Hash FNV-1a: nombre estable para la copia de diagnóstico, así los mismos datos corruptos no se copian dos veces.
const fingerprint = text => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
};
const BLOCKING = new Set(["corrupt", "unsupported-version", "migration-failed"]);

/**
 * Estado confirmado = lo que está guardado. Toda operación se calcula sobre una copia y solo se
 * acepta después de escribir y releer el almacenamiento (commit). Si algo falla, el estado confirmado no cambia.
 */
export function createStore({ storage, key = STORAGE_KEY, seed = SEED_STATE } = {}) {
  const io = createStorageAdapter(storage);
  let committed = null, lastRaw = null, writable = false;
  let info = { status: "uninitialized", error: null, quarantineKey: null, backupKey: null, migratedFrom: null };
  const setInfo = (status, extra = {}) => { info = { status, error: null, quarantineKey: null, backupKey: null, migratedFrom: null, ...extra }; return getInfo(); };
  const seedState = () => Array.isArray(seed)
    ? makeInitialState({ requests: structuredClone(seed) })
    : makeInitialState(structuredClone(seed));

  function seedFirstRun() {
    const state = seedState(), serialized = JSON.stringify(state);
    committed = state; writable = true;
    try { io.write(key, serialized); lastRaw = serialized; return setInfo("seeded"); }
    catch (error) { return setInfo("seeded-unsaved", { error }); }
  }

  function quarantine(raw, error) {
    const status = error.code === "UNSUPPORTED_VERSION" ? "unsupported-version" : error.code === "MIGRATION_FAILED" ? "migration-failed" : "corrupt";
    const quarantineKey = `${key}:corrupt:${fingerprint(raw)}`;
    let saved = null;
    try { if (io.read(quarantineKey) !== raw) io.write(quarantineKey, raw); saved = quarantineKey; } catch { /* sin copia de diagnóstico */ }
    return setInfo(status, { error, quarantineKey: saved }); // la clave original NO se toca
  }

  function persistMigration(raw, loaded) {
    const backupKey = `${key}:backup-v${loaded.from}`, serialized = JSON.stringify(loaded.state);
    try {
      if (io.read(backupKey) === null) io.write(backupKey, raw); // el respaldo se escribe antes de reemplazar nada
      io.write(key, serialized);
    } catch (error) { return setInfo("migration-unsaved", { error, migratedFrom: loaded.from }); } // legible, no escribible
    lastRaw = serialized; writable = true;
    return setInfo("migrated", { migratedFrom: loaded.from, backupKey });
  }

  function init() {
    committed = null; lastRaw = null; writable = false;
    let raw;
    try { raw = io.read(key); }
    catch (error) { return setInfo(error.code === "UNAVAILABLE" ? "unavailable" : "read-error", { error }); }
    lastRaw = raw;
    if (raw === null) return seedFirstRun(); // única situación en la que se cargan los registros iniciales
    let loaded;
    try { loaded = migrateToCurrent(parseStored(raw)); } catch (error) { return quarantine(raw, error); }
    committed = loaded.state;
    if (!loaded.migrated) { writable = true; return setInfo("loaded"); }
    return persistMigration(raw, loaded);
  }

  function rollback() {
    try { if (lastRaw === null) io.remove(key); else io.write(key, lastRaw); } catch { /* mejor esfuerzo */ }
  }

  function commit(operation) {
    if (!writable) {
      const code = info.status === "unavailable" ? "UNAVAILABLE" : info.status === "read-error" ? "READ_FAILED" : "BLOCKED";
      throw new StorageError(code, `No se puede guardar: almacenamiento en estado «${info.status}».`, { cause: info.error ?? undefined });
    }
    const working = structuredClone(committed);   // nunca se modifica el estado confirmado
    const out = operation(working);               // validación + reglas de negocio (puede lanzar)
    if (out.state === working) return { ...out, state: structuredClone(committed), persisted: false }; // comando ya aplicado
    validateState(out.state);                     // integridad del nuevo estado antes de guardar
    const serialized = JSON.stringify(out.state);
    if (io.read(key) !== lastRaw)
      throw new StorageError("CONFLICT", "Los datos guardados cambiaron desde otra pestaña o ventana. Recargá para continuar.");
    io.write(key, serialized);
    let echoed;
    try { echoed = io.read(key); }
    catch (cause) { rollback(); throw new StorageError("VERIFY_FAILED", "No se pudo comprobar lo guardado.", { cause }); }
    if (echoed !== serialized) { rollback(); throw new StorageError("VERIFY_FAILED", "Lo guardado no coincide con lo enviado."); }
    committed = out.state; lastRaw = serialized;     // recién aquí se acepta la operación
    return { ...out, state: structuredClone(out.state), persisted: true };
  }

  function startFresh() {
    if (!BLOCKING.has(info.status)) throw new StorageError("BLOCKED", "Solo se puede empezar de cero cuando los datos guardados no son utilizables.");
    if (!info.quarantineKey) throw new StorageError("BLOCKED", "No hay copia de diagnóstico: no se sobrescriben los datos originales.");
    const state = seedState(), serialized = JSON.stringify(state), { quarantineKey } = info;
    io.write(key, serialized); // los datos originales siguen en quarantineKey
    committed = state; lastRaw = serialized; writable = true;
    return setInfo("fresh-start", { quarantineKey });
  }

  const getInfo = () => ({ ...info, writable });
  return {
    init, commit, startFresh, getInfo,
    getState: () => (committed ? structuredClone(committed) : null),
    dispatch: (command, ctx) => commit(s => applyCommand(s, command, ctx)),
    createDraft: (spec, ctx) => commit(s => createDraft(s, spec, ctx)),
    updateDraft: (id, patch, ctx) => commit(s => updateDraft(s, id, patch, ctx)),
    reviewDraft: (id, ctx) => commit(s => reviewDraft(s, id, ctx)),
    addProposal: (proposal, ctx) => commit(s => addProposal(s, proposal, ctx)),
    updateProposal: (id, patch, ctx) => commit(s => updateProposal(s, id, patch, ctx)),
  };
}
