import { BIKE_RODADOS, SERVICES, estimateRange, normalizeBikeSelection, validateBikeSelection, validateBringDate } from "./rules.js";
import { applyCommand, createDraft, reviewDraft } from "./commands.js";

export const CATALOG_VERSION = "1";
export const FIELDS = ["tipo", "rodado", "servicio", "frenosHidraulicos", "descripcion", "fecha"];
const emptyData = () => ({ tipo: "", rodado: "", servicio: "", frenosHidraulicos: false, descripcion: "", fecha: "" });

export const defaultClock = {
  now: () => new Date().toISOString(),
  today: () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; },
};
let counter = 0;
export const defaultId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${(counter++).toString(36)}`;

export const rodadosFor = tipo => (Object.hasOwn(BIKE_RODADOS, tipo) ? [...BIKE_RODADOS[tipo]] : []);
// El dominio no restringe servicios por tipo de bicicleta: todos están disponibles para todos los tipos.
export const serviciosFor = () => Object.entries(SERVICES).map(([nombre, base]) => ({ nombre, base }));

export function validateForm(data, today) {
  const errors = {};
  if (!Object.hasOwn(BIKE_RODADOS, data.tipo)) errors.tipo = "Elegí el tipo de bicicleta.";
  else if (!validateBikeSelection(data.tipo, data.rodado).valid) errors.rodado = data.rodado ? "Ese rodado no corresponde al tipo de bici." : "Elegí el rodado.";
  if (!Object.hasOwn(SERVICES, data.servicio)) errors.servicio = "Elegí el servicio que necesitás.";
  if (typeof data.frenosHidraulicos !== "boolean") errors.frenosHidraulicos = "Indicá si tiene frenos hidráulicos.";
  if (typeof data.descripcion !== "string") errors.descripcion = "La descripción debe ser texto.";
  const date = validateBringDate(data.fecha, today);
  if (!date.valid) errors.fecha = date.error;
  return errors;
}

export function createRequestFlow({ store, clock = defaultClock, newId = defaultId }) {
  let step = "form", showErrors = false, busy = false;
  let errors = {}, saveError = null, confirmation = null, draft, ids;

  const fresh = () => {
    draft = { id: `tmp-${newId()}`, data: emptyData(), catalogVersion: CATALOG_VERSION, updatedAt: clock.now() };
    ids = { draft: draft.id, command: `cmd-${newId()}`, request: `req-${newId()}` }; // fijos hasta confirmar: permiten reintentar sin duplicar
    errors = {}; showErrors = false; saveError = null;
  };
  fresh();

  const estimate = () => (Object.hasOwn(SERVICES, draft.data.servicio) ? estimateRange(draft.data.servicio, draft.data.frenosHidraulicos === true) : null);
  const revalidate = () => { errors = showErrors ? validateForm(draft.data, clock.today()) : {}; };

  function setField(name, value) {
    if (!FIELDS.includes(name)) throw new Error(`Campo desconocido: ${name}`);
    if (step !== "form") throw new Error("Solo se puede editar desde el formulario.");
    const data = draft.data;
    if (name === "frenosHidraulicos") data.frenosHidraulicos = value === true || value === "true";
    else data[name] = typeof value === "string" ? value : String(value ?? "");
    if (name === "tipo") data.rodado = Object.hasOwn(BIKE_RODADOS, data.tipo) ? normalizeBikeSelection(data.tipo, data.rodado).rodado : "";
    draft.updatedAt = clock.now();
    saveError = null;
    revalidate();
  }

  function review() {
    if (step !== "form") return { ok: false, error: { code: "WRONG_STEP" } };
    showErrors = true; errors = validateForm(draft.data, clock.today());
    if (Object.keys(errors).length) return { ok: false, errors };
    step = "review"; saveError = null;
    return { ok: true, estimate: estimate() };
  }

  function back() { if (step === "review") { step = "form"; saveError = null; } return getView(); }

  function buildOperation(state) {
    const done = state.commandsApplied.find(c => c.id === ids.command);
    if (done) return { state, result: done.result, duplicate: true };
    const ctx = { today: clock.today(), now: clock.now() }, d = draft.data;
    let s = createDraft(state, { id: ids.draft, data: { ...d, catalogVersion: draft.catalogVersion } }, ctx).state;
    s = reviewDraft(s, ids.draft, ctx).state;
    const r = applyCommand(s, { id: ids.command, type: "create-request", expectedRevision: s.revision,
      payload: { requestId: ids.request, draftId: ids.draft, tipo: d.tipo, rodado: d.rodado, servicio: d.servicio,
        frenosHidraulicos: d.frenosHidraulicos, descripcion: d.descripcion, fecha: d.fecha } }, ctx);
    return { state: r.state, result: r.result, duplicate: false };
  }

  function confirm() {
    if (step === "confirmed") return { ok: true, duplicate: true, confirmation };
    if (step !== "review") return { ok: false, error: { code: "REVIEW_REQUIRED", message: "Primero revisá la solicitud antes de confirmarla." } };
    if (busy) return { ok: false, error: { code: "BUSY", message: "Ya se está confirmando la solicitud." } };
    busy = true;
    try {
      errors = validateForm(draft.data, clock.today());                       // se valida de nuevo al confirmar
      if (Object.keys(errors).length) { step = "form"; showErrors = true; return { ok: false, errors }; }
      const out = store.commit(buildOperation);                               // guarda y relee antes de aceptar
      confirmation = { code: out.result.code, requestId: out.result.requestId, range: out.result.range,
        servicio: draft.data.servicio, fecha: draft.data.fecha };
      step = "confirmed"; fresh();                                            // formulario limpio para una nueva solicitud
      return { ok: true, duplicate: out.duplicate, confirmation };
    } catch (error) {
      saveError = { code: error.code ?? "ERROR", message: error.message };   // se conservan formulario, borrador e ids
      return { ok: false, error: saveError };
    } finally { busy = false; }
  }

  function startNew() { if (step === "confirmed") { step = "form"; confirmation = null; } return getView(); }

  function getView() {
    return {
      step, draft: { ...draft, data: { ...draft.data } }, errors: { ...errors }, saveError, confirmation,
      options: { tipos: Object.keys(BIKE_RODADOS), rodados: rodadosFor(draft.data.tipo), servicios: serviciosFor() },
      estimate: estimate(), storage: store.getInfo(),
    };
  }
  return { setField, review, back, confirm, startNew, getView };
}
