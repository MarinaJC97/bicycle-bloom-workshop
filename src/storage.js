// Adaptador de almacenamiento. Recibe un objeto con la forma de Web Storage (getItem/setItem/removeItem),
// de modo que las pruebas usan un almacenamiento simulado y el navegador usa localStorage.
export class StorageError extends Error {
  constructor(code, message, { cause, details } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = "StorageError";
    this.code = code;
    this.details = details ?? null;
  }
}

const isQuota = e => Boolean(e) && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014);
const isDenied = e => Boolean(e) && (e.name === "SecurityError" || e.code === 18);

// Acceder a localStorage puede lanzar (cookies bloqueadas, modo privado): se captura aquí.
export function getDefaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function createStorageAdapter(storage) {
  const usable = Boolean(storage) && ["getItem", "setItem", "removeItem"].every(f => typeof storage[f] === "function");
  const need = () => {
    if (!usable) throw new StorageError("UNAVAILABLE", "El almacenamiento del navegador no está disponible.");
  };
  return {
    get available() { return usable; },
    read(key) {
      need();
      try { const v = storage.getItem(key); return v === undefined ? null : v; }
      catch (cause) {
        throw new StorageError(isDenied(cause) ? "UNAVAILABLE" : "READ_FAILED", "No se pudo leer el almacenamiento.", { cause });
      }
    },
    write(key, value) {
      need();
      try { storage.setItem(key, value); }
      catch (cause) {
        if (isQuota(cause)) throw new StorageError("QUOTA_EXCEEDED", "El almacenamiento está lleno.", { cause });
        throw new StorageError(isDenied(cause) ? "UNAVAILABLE" : "WRITE_FAILED", "No se pudo escribir en el almacenamiento.", { cause });
      }
    },
    remove(key) {
      need();
      try { storage.removeItem(key); }
      catch (cause) { throw new StorageError("WRITE_FAILED", "No se pudo borrar del almacenamiento.", { cause }); }
    },
  };
}
