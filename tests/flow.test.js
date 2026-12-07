import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_KEY, makeInitialState } from "../src/model.js";
import { createStore } from "../src/store.js";
import { createRequestFlow, validateForm, rodadosFor, serviciosFor, CATALOG_VERSION } from "../src/request-flow.js";
import { SERVICES, BIKE_RODADOS, estimateRange } from "../src/rules.js";
import { filterRequests, summarize } from "../src/queries.js";
import { renderApp, renderPanel, esc, money, rangeText } from "../src/ui/render.js";
import { createMemoryStorage, quotaError, snapshot } from "./helpers-storage.js";
import { validRequest } from "./helpers.js";

const mkClock = (today = "2026-12-01") => ({ today: () => today, now: () => `${today}T12:00:00.000Z`, set(d) { today = d; } });
let seq = 0;
const mkEnv = (storage = createMemoryStorage(), clock = mkClock()) => {
  const store = createStore({ storage, seed: [validRequest()] }); store.init();
  return { storage, clock, store, flow: createRequestFlow({ store, clock, newId: () => `t${++seq}` }) };
};
const fill = (flow, over = {}) => {
  const data = { tipo: "Montaña", rodado: "29", servicio: "Puesta a punto", frenosHidraulicos: true, descripcion: "Frena mal", fecha: "2026-12-07", ...over };
  for (const [k, v] of Object.entries(data)) flow.setField(k, v);
  return data;
};
const stored = storage => JSON.parse(storage.data.get(STORAGE_KEY));

test("1. solicitud válida: del formulario a la confirmación con código, datos, rango y estado Recibido", () => {
  const { flow, store, storage } = mkEnv();
  assert.equal(flow.getView().step, "form");
  fill(flow);
  assert.equal(flow.review().ok, true);
  const res = flow.confirm();
  assert.equal(res.ok, true);
  assert.equal(res.confirmation.code, "P-0006");
  assert.deepEqual(res.confirmation.range, { minimum: 48000, maximum: 67000 });
  const req = stored(storage).requests.find(r => r.code === "P-0006");
  assert.deepEqual({ tipo: req.tipo, rodado: req.rodado, servicio: req.servicio, frenos: req.frenosHidraulicos, desc: req.descripcion, fecha: req.fecha, status: req.status },
    { tipo: "Montaña", rodado: "29", servicio: "Puesta a punto", frenos: true, desc: "Frena mal", fecha: "2026-12-07", status: "Recibido" });
  assert.deepEqual(req.range, { minimum: 48000, maximum: 67000 });
  const s = store.getState();                      // el borrador queda registrado, revisado, vinculado y con versión de catálogo
  assert.equal(s.drafts.length, 1);
  assert.equal(s.drafts[0].status, "Revisado");
  assert.equal(s.drafts[0].requestId, req.id);
  assert.equal(s.drafts[0].data.catalogVersion, CATALOG_VERSION);
  assert.ok(s.drafts[0].id.startsWith("tmp-"));
  assert.equal(flow.getView().step, "confirmed");
});
test("2. la revisión es obligatoria: no se puede confirmar desde el formulario ni con datos incompletos", () => {
  const { flow, storage, store } = mkEnv();
  const raw = snapshot(storage);
  fill(flow);
  const res = flow.confirm();                      // sin pasar por la revisión
  assert.equal(res.ok, false);
  assert.equal(res.error.code, "REVIEW_REQUIRED");
  assert.equal(flow.getView().step, "form");
  assert.equal(flow.review().ok, true);
  assert.equal(flow.getView().step, "review");
  assert.throws(() => flow.setField("fecha", "2026-12-08"), /formulario/, "en revisión no se edita");
  assert.equal(snapshot(storage), raw);
  assert.equal(store.getState().requests.length, 1);
});
test("3. volver al formulario conserva todos los datos", () => {
  const { flow } = mkEnv();
  const data = fill(flow);
  const before = flow.getView().draft;
  flow.review(); flow.back();
  const after = flow.getView();
  assert.equal(after.step, "form");
  assert.deepEqual(after.draft.data, data);
  assert.equal(after.draft.id, before.id);
  flow.review(); flow.back(); flow.review();
  assert.equal(flow.confirm().ok, true);
});
test("4. cambiar el tipo elimina selecciones incompatibles y revalida", () => {
  const { flow } = mkEnv();
  fill(flow);                                       // Montaña / 29
  flow.setField("tipo", "Urbana");
  assert.equal(flow.getView().draft.data.rodado, "", "29 no existe en Urbana");
  assert.deepEqual(flow.getView().options.rodados, ["26", "28", "700c"]);
  flow.setField("rodado", "28");
  flow.setField("tipo", "Montaña");
  assert.equal(flow.getView().draft.data.rodado, "", "28 no existe en Montaña");
  flow.setField("rodado", "26");
  flow.setField("tipo", "Urbana");                  // 26 es válido en ambos: se conserva
  assert.equal(flow.getView().draft.data.rodado, "26");
  flow.setField("tipo", "Ruta");
  assert.equal(flow.getView().draft.data.rodado, "700c", "Ruta solo admite 700c");
  flow.setField("tipo", "");
  assert.equal(flow.getView().draft.data.rodado, "");
  assert.deepEqual(flow.getView().options.rodados, []);
  for (const t of Object.keys(BIKE_RODADOS)) assert.deepEqual(rodadosFor(t), BIKE_RODADOS[t]);
  flow.setField("tipo", "Gravel"); flow.setField("servicio", "Centrado de rueda"); flow.setField("fecha", "2026-12-06");
  assert.equal(flow.review().ok, false);            // domingo: intento fallido
  // tras un intento fallido, los errores se revalidan al cambiar el tipo
  flow.setField("tipo", "Montaña");
  assert.equal(flow.getView().errors.rodado, "Elegí el rodado.");
  assert.ok(flow.getView().errors.fecha, "el error de fecha sigue vigente");
  assert.equal(validateForm({ ...flow.getView().draft.data, tipo: "Ruta", rodado: "29" }, "2026-12-01").rodado, "Ese rodado no corresponde al tipo de bici.");
  assert.equal(serviciosFor().length, Object.keys(SERVICES).length);
});
test("5. la solicitud recibe el siguiente código correlativo y los archivados no se reutilizan", () => {
  const { flow, store } = mkEnv();
  const codes = [];
  for (let i = 0; i < 2; i++) { fill(flow); flow.review(); codes.push(flow.confirm().confirmation.code); flow.startNew(); }
  assert.deepEqual(codes, ["P-0006", "P-0007"]);
  const s = store.getState();
  store.dispatch({ id: "arch-1", type: "archive-request", expectedRevision: s.revision, payload: { requestId: s.requests.find(r => r.code === "P-0007").id } },
    { today: "2026-12-01", now: "2026-12-02T10:00:00.000Z" });
  fill(flow); flow.review();
  assert.equal(flow.confirm().confirmation.code, "P-0008");
});
test("6. el formulario queda limpio tras confirmar y se puede iniciar otra solicitud", () => {
  const { flow } = mkEnv();
  fill(flow); flow.review();
  const oldId = flow.getView().draft.id;
  flow.confirm();
  const v = flow.getView();
  assert.deepEqual(v.draft.data, { tipo: "", rodado: "", servicio: "", frenosHidraulicos: false, descripcion: "", fecha: "" });
  assert.notEqual(v.draft.id, oldId);
  assert.equal(v.confirmation.code, "P-0006");
  assert.deepEqual(v.errors, {});
  assert.equal(flow.startNew().step, "form");
  assert.equal(flow.getView().confirmation, null);
  assert.deepEqual(flow.getView().draft.data.tipo, "");
});
test("7. la solicitud sigue existiendo tras recargar y no se vuelven a ejecutar comandos", () => {
  const storage = createMemoryStorage();
  const a = mkEnv(storage);
  fill(a.flow); a.flow.review(); a.flow.confirm();
  const raw = storage.data.get(STORAGE_KEY), writes = storage.writes.length;
  const b = mkEnv(storage);                         // "recarga": almacén y controlador nuevos sobre el mismo almacenamiento
  assert.equal(b.store.getInfo().status, "loaded");
  assert.deepEqual(b.store.getState().requests.map(r => r.code), ["P-0005", "P-0006"]);
  assert.equal(b.store.getState().commandsApplied.length, 1);
  assert.equal(storage.data.get(STORAGE_KEY), raw);
  assert.equal(storage.writes.length, writes, "cargar no escribe ni reejecuta nada");
  fill(b.flow); b.flow.review();
  assert.equal(b.flow.confirm().confirmation.code, "P-0007");
});
test("8. una solicitud inválida no se confirma", () => {
  const cases = [
    { over: { tipo: "" }, field: "tipo" }, { over: { tipo: "Ruta", rodado: "29" }, field: "rodado" }, { over: { servicio: "" }, field: "servicio" },
    { over: { servicio: "Lavado" }, field: "servicio" }, { over: { fecha: "" }, field: "fecha" }, { over: { fecha: "2026-02-31" }, field: "fecha" },
    { over: { fecha: "2026-12-06" }, field: "fecha" }, { over: { fecha: "2026-12-01" }, field: "fecha" }, { over: { fecha: "07/12/2026" }, field: "fecha" },
  ];
  for (const { over, field } of cases) {
    const { flow, storage } = mkEnv(), raw = snapshot(storage);
    fill(flow, over);
    const r = flow.review();
    assert.equal(r.ok, false, JSON.stringify(over));
    assert.ok(r.errors[field], `${field} ${JSON.stringify(over)}`);
    assert.equal(flow.getView().step, "form");
    assert.equal(flow.confirm().ok, false);
    assert.equal(snapshot(storage), raw);
  }
  // se revalida al confirmar: si pasó el día elegido mientras tanto, no se guarda
  const { flow, clock, storage } = mkEnv(), raw = snapshot(storage);
  fill(flow); flow.review(); clock.set("2026-12-07");
  const res = flow.confirm();
  assert.equal(res.ok, false);
  assert.ok(res.errors.fecha);
  assert.equal(flow.getView().step, "form");
  assert.equal(snapshot(storage), raw);
});
test("9. doble clic o envío repetido no genera dos solicitudes", () => {
  const { flow, store, storage } = mkEnv();
  fill(flow); flow.review();
  const first = flow.confirm(), second = flow.confirm(), third = flow.confirm();
  assert.equal(first.ok, true); assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true); assert.equal(third.duplicate, true);
  assert.equal(second.confirmation.code, "P-0006");
  assert.equal(store.getState().requests.length, 2);
  assert.equal(stored(storage).requests.length, 2);
  assert.equal(store.getState().commandsApplied.length, 1);
  // enviar tras recargar el mismo comando tampoco duplica: se reutiliza el id del flujo
  const cmd = store.getState().commandsApplied[0].command;
  const reloaded = mkEnv(storage).store;
  assert.equal(reloaded.dispatch(cmd, { today: "2026-12-01", now: "2026-12-01T12:00:00.000Z" }).duplicate, true);
  assert.equal(reloaded.getState().requests.length, 2);
});
test("10. un fallo de persistencia conserva borrador y formulario, no consume el correlativo y permite reintentar sin duplicar", () => {
  for (const failure of [() => { throw quotaError(); }, () => { throw new Error("io"); }]) {
    const { flow, store, storage } = mkEnv(), raw = snapshot(storage), before = store.getState();
    const data = fill(flow); flow.review();
    const draftId = flow.getView().draft.id;
    storage.onSet = failure;
    const res = flow.confirm();
    assert.equal(res.ok, false);
    assert.ok(["QUOTA_EXCEEDED", "WRITE_FAILED"].includes(res.error.code));
    const v = flow.getView();
    assert.equal(v.step, "review", "no se muestra confirmación falsa");
    assert.equal(v.confirmation, null);
    assert.deepEqual(v.draft.data, data);
    assert.equal(v.draft.id, draftId);
    assert.deepEqual(store.getState(), before);
    assert.equal(store.getState().revision, before.revision);
    assert.equal(snapshot(storage), raw);
    assert.match(renderApp(v, ""), /role="alert"/);
    storage.onSet = null;
    const retry = flow.confirm();                   // misma operación
    assert.equal(retry.ok, true);
    assert.equal(retry.confirmation.code, "P-0006", "el correlativo no se había consumido");
    assert.equal(store.getState().requests.length, 2);
    assert.equal(store.getState().commandsApplied.length, 1);
    assert.equal(store.getState().drafts.length, 1);
  }
});
test("11. los registros iniciales no se duplican ni se sobrescriben", () => {
  const storage = createMemoryStorage();
  for (let i = 0; i < 3; i++) mkEnv(storage);
  assert.equal(stored(storage).requests.length, 1);
  const own = makeInitialState({ requests: [validRequest({ id: "propio", code: "P-0020" })] });
  const s2 = createMemoryStorage(); s2.data.set(STORAGE_KEY, JSON.stringify(own));
  const env = mkEnv(s2);
  assert.deepEqual(env.store.getState().requests.map(r => r.code), ["P-0020"]);
  fill(env.flow); env.flow.review();
  assert.equal(env.flow.confirm().confirmation.code, "P-0021");
  assert.deepEqual(stored(s2).requests.map(r => r.code), ["P-0020", "P-0021"]);
});
test("12. el presupuesto mostrado coincide con el cálculo del motor de reglas", () => {
  for (const servicio of Object.keys(SERVICES)) for (const frenos of [false, true]) {
    const { flow, storage } = mkEnv();
    fill(flow, { servicio, frenosHidraulicos: frenos }); flow.review();
    const expected = estimateRange(servicio, frenos);
    const view = flow.getView();
    assert.deepEqual(view.estimate, expected);
    assert.ok(renderApp(view, "").includes(rangeText(expected)), `revisión muestra ${rangeText(expected)}`);
    const res = flow.confirm();
    assert.deepEqual(res.confirmation.range, expected);
    assert.deepEqual(stored(storage).requests.at(-1).range, expected);
    assert.ok(renderApp(flow.getView(), "").includes(rangeText(expected)), "confirmación muestra el mismo rango");
  }
  assert.equal(rangeText({ minimum: 48000, maximum: 67000 }), "$48.000 a $67.000");
  assert.equal(money(1234567), "$1.234.567");
});

// ---------- paneles, filtros y renderizado ----------
test("paneles y filtros: salen de los registros guardados y coinciden entre sí", () => {
  const { flow, store } = mkEnv();
  fill(flow, { tipo: "Ruta", rodado: "700c", servicio: "Centrado de rueda", frenosHidraulicos: false, descripcion: "Rueda torcida", fecha: "2026-12-09" }); flow.review(); flow.confirm(); flow.startNew();
  fill(flow); flow.review(); flow.confirm();
  const s0 = store.getState();
  store.dispatch({ id: "a1", type: "archive-request", expectedRevision: s0.revision, payload: { requestId: s0.requests.find(r => r.code === "P-0006").id } }, { today: "2026-12-01", now: "2026-12-02T10:00:00.000Z" });
  const state = store.getState();
  const sum = summarize(state);
  assert.equal(sum.total, 3);
  assert.deepEqual(sum.porEstado, { Recibido: 2, Archivado: 1 });
  assert.equal(sum.proximoCodigo, "P-0008");
  assert.equal(Object.values(sum.porServicio).reduce((a, b) => a + b, 0), sum.total);
  assert.deepEqual(filterRequests(state).map(r => r.code), ["P-0007", "P-0006", "P-0005"]);
  assert.deepEqual(filterRequests(state, { status: "Archivado" }).map(r => r.code), ["P-0006"]);
  assert.deepEqual(filterRequests(state, { tipo: "Montaña" }).map(r => r.code), ["P-0007", "P-0005"]);
  assert.deepEqual(filterRequests(state, { servicio: "Centrado de rueda" }).map(r => r.code), ["P-0006"]);
  assert.deepEqual(filterRequests(state, { desde: "2026-12-08" }).map(r => r.code), ["P-0006"]);
  assert.deepEqual(filterRequests(state, { hasta: "2026-12-07" }).map(r => r.code), ["P-0007", "P-0005"]);
  assert.deepEqual(filterRequests(state, { texto: "torcida" }).map(r => r.code), ["P-0006"]);
  assert.deepEqual(filterRequests(state, { texto: "p-0005" }).map(r => r.code), ["P-0005"]);
  assert.deepEqual(filterRequests(state, { status: "Recibido", tipo: "Ruta" }), []);
  const filters = { status: "", tipo: "", servicio: "", desde: "", hasta: "", texto: "" };
  const html = renderPanel({ requests: filterRequests(state, filters), summary: sum, filters, options: { tipos: Object.keys(BIKE_RODADOS), servicios: serviciosFor() } });
  for (const r of state.requests) { assert.ok(html.includes(r.code)); assert.ok(html.includes(rangeText(r.range))); }
  assert.ok(html.includes("3 en total") && html.includes("3 resultados") && html.includes("Archivado: 1"));
  assert.ok(renderPanel({ requests: [], summary: sum, filters, options: { tipos: [], servicios: [] } }).includes("No hay solicitudes"));
});
test("render: escapa el texto del usuario y expone etiquetas y avisos accesibles", () => {
  const { flow } = mkEnv();
  fill(flow, { descripcion: `<img src=x onerror="alert(1)"> & "comillas"` }); flow.review();
  const html = renderApp(flow.getView(), "");
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &quot;comillas&quot;"));
  assert.equal(esc(null), "");
  assert.match(html, /Volver/); assert.match(html, /Confirmar solicitud/); assert.match(html, /orientativo/);
  const form = mkEnv().flow; form.review();
  const formHtml = renderApp(form.getView(), "");
  for (const id of ["tipo", "rodado", "servicio", "frenosHidraulicos", "descripcion", "fecha"]) assert.match(formHtml, new RegExp(`<label for="f-${id}">`));
  assert.match(formHtml, /aria-invalid="true"/);
  assert.match(formHtml, /<svg[^>]*aria-hidden="true"/);
  const dead = mkEnv(null);
  assert.match(renderApp(dead.flow.getView(), ""), /No se puede usar el almacenamiento/);
});
