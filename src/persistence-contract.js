import { validateState, loadState } from "./model.js";

/**
 * Contract-only helper for Paso 2. save/load are injected functions; this module
 * deliberately does not implement localStorage or any browser adapter.
 * A failed write must never return the uncommitted nextState as if it were saved.
 */
export async function saveWithRecovery({ currentState, nextState, save, load }) {
  validateState(currentState);
  validateState(nextState);
  if (typeof save !== "function" || typeof load !== "function") throw new Error("Se requieren funciones save y load.");
  try {
    await save(JSON.stringify(nextState));
    return { saved: true, state: nextState, recovered: false, error: null };
  } catch (saveError) {
    try {
      const raw = await load();
      // Sin copia persistida no hay nada que recuperar: se conserva el snapshot en memoria.
      if (raw == null) return { saved: false, state: currentState, recovered: false, error: saveError };
      const recovered = loadState(raw);
      validateState(recovered);
      return { saved: false, state: recovered, recovered: true, error: saveError };
    } catch (recoveryError) {
      return { saved: false, state: currentState, recovered: false, error: new AggregateError([saveError, recoveryError], "Falló el guardado y también la recuperación.") };
    }
  }
}
