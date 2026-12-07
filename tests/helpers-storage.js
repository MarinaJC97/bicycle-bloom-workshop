// Almacenamiento simulado con la forma de Web Storage y fallos inyectables. No toca datos reales del navegador.
export const quotaError = () => Object.assign(new Error("The quota has been exceeded."), { name: "QuotaExceededError", code: 22 });

export function createMemoryStorage({ quota = Infinity } = {}) {
  const data = new Map();
  const api = {
    data, quota, writes: [],
    onGet: null, onSet: null, onRemove: null,   // (key, value) => lanzar para simular fallo
    dropWrites: false,                          // simula un almacenamiento que acepta y no guarda
    getItem(k) { api.onGet?.(k); return data.has(k) ? data.get(k) : null; },
    setItem(k, v) {
      api.onSet?.(k, v);
      const used = [...data].reduce((n, [kk, vv]) => (kk === k ? n : n + kk.length + vv.length), 0);
      if (used + k.length + String(v).length > api.quota) throw quotaError();
      api.writes.push(k);
      if (!api.dropWrites) data.set(k, String(v));
    },
    removeItem(k) { api.onRemove?.(k); data.delete(k); },
  };
  return api;
}
export const snapshot = storage => JSON.stringify([...storage.data]);
