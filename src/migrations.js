import { V1_SCHEMA, V2_SCHEMA, V3_SCHEMA, migrateV1toV2, migrateV2toV3, validateState } from "./model.js";
import { StorageError } from "./storage.js";

export const CURRENT_VERSION = V3_SCHEMA;
// Cada paso convierte la versión N en la N+1 sin mutar su entrada. Una versión nueva = un paso nuevo.
const STEPS = { [V1_SCHEMA]: migrateV1toV2, [V2_SCHEMA]: migrateV2toV3 };

export function parseStored(raw) {
  try { return JSON.parse(raw); }
  catch (cause) { throw new StorageError("CORRUPT", "La copia guardada está truncada o no es JSON válido.", { cause }); }
}

export function migrateToCurrent(parsed) {
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed))
    throw new StorageError("CORRUPT", "La copia guardada no tiene estructura de estado.");
  const from = parsed.schemaVersion;
  if (!Number.isInteger(from) || from < 1 || from > CURRENT_VERSION)
    throw new StorageError("UNSUPPORTED_VERSION", `Versión de esquema no soportada: ${JSON.stringify(from)}.`, { details: { from } });
  let data = parsed;
  try {
    for (let version = from; version < CURRENT_VERSION; version++) {
      const step = STEPS[version];
      if (!step) throw new Error(`No hay migración desde la versión ${version}.`);
      data = step(data);
    }
    validateState(data); // el resultado siempre se valida; una copia ya actual no se modifica
  } catch (cause) {
    throw new StorageError(from === CURRENT_VERSION ? "CORRUPT" : "MIGRATION_FAILED",
      from === CURRENT_VERSION ? "La copia guardada es inválida." : `Falló la migración desde la versión ${from}.`, { cause });
  }
  return { state: data, from, migrated: from < CURRENT_VERSION };
}
