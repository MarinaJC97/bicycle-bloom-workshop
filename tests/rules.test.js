import test from "node:test";
import assert from "node:assert/strict";
import { BIKE_RODADOS, SERVICES, validateBikeSelection, normalizeBikeSelection, estimateRange, validateBringDate, isValidCalendarDate, nextRequestCode } from "../src/rules.js";

test("todas las combinaciones permitidas y prohibidas de bicicleta/rodado", () => {
  const candidates = ["26", "27.5", "28", "29", "700c", "24", "20"];
  for (const [type, allowed] of Object.entries(BIKE_RODADOS)) {
    for (const wheel of candidates) assert.equal(validateBikeSelection(type, wheel).valid, allowed.includes(wheel), `${type}/${wheel}`);
    for (const wheel of allowed) assert.deepEqual(validateBikeSelection(type, wheel), { valid: true });
  }
  assert.equal(validateBikeSelection("eléctrica", "700c").valid, false);
  assert.deepEqual(normalizeBikeSelection("Ruta", "29"), { tipo: "Ruta", rodado: "700c" });
  assert.equal(normalizeBikeSelection("Urbana", "29").rodado, "");
});

test("todos los precios de referencia y combinaciones con freno hidráulico", () => {
  const expected = {
    "Armado de bici nueva": [45000, 63000],
    "Puesta a punto": [38000, 53000],
    "Mantenimiento básico": [22000, 31000],
    "Centrado de rueda": [12000, 17000],
    "Purgado de frenos hidráulicos": [18000, 25000],
  };
  assert.deepEqual(SERVICES, Object.fromEntries(Object.entries(expected).map(([k, v]) => [k, v[0]])));
  for (const [service, [base, max]] of Object.entries(expected)) {
    assert.deepEqual(estimateRange(service, false), { minimum: base, maximum: max });
    assert.deepEqual(estimateRange(service, true), {
      minimum: base + (service === "Puesta a punto" ? 10000 : 0),
      maximum: Math.round(((base + (service === "Puesta a punto" ? 10000 : 0)) * 1.4) / 1000) * 1000,
    });
  }
  assert.deepEqual(estimateRange("Puesta a punto", true), { minimum: 48000, maximum: 67000 });
  assert.throws(() => estimateRange(["Mantenimiento básico", "Centrado de rueda"]), /Servicio inválido/);
});

test("redondeo de máximos a miles y servicio desconocido", () => {
  assert.deepEqual(estimateRange("Purgado de frenos hidráulicos"), { minimum: 18000, maximum: 25000 });
  assert.throws(() => estimateRange("Lavado completo"), /Servicio inválido/);
});

test("fechas válidas, inválidas, pasadas, actuales, domingos y límites de mes/año", () => {
  const cases = [
    ["2026-12-01", "2026-12-01", false], // hoy
    ["2026-11-30", "2026-12-01", false], // pasado
    ["2026-12-06", "2026-12-01", false], // domingo
    ["2026-12-07", "2026-12-01", true],
    ["2027-01-01", "2026-12-31", true], // cambio de año
    ["2027-02-01", "2027-01-31", true], // cambio de mes
    ["2026-02-31", "2026-02-01", false],
    ["2026-04-31", "2026-04-01", false],
    ["2026-13-01", "2026-12-01", false],
    ["31/12/2026", "2026-12-01", false],
    ["2024-02-29", "2024-02-28", true],
    ["2025-02-29", "2025-02-01", false],
  ];
  for (const [date, today, expected] of cases) assert.equal(validateBringDate(date, today).valid, expected, `${date} vs ${today}`);
  assert.equal(isValidCalendarDate("2000-02-29"), true);
  assert.equal(isValidCalendarDate("1900-02-29"), false);
  assert.equal(validateBringDate("2027-01-01", "2026-02-31").valid, false);
});

test("numeración secuencial y registros archivados siguen consumiendo el correlativo", () => {
  const archived = [{ code: "P-0001", status: "Archivado" }, { code: "P-0002", status: "Recibido" }];
  assert.equal(nextRequestCode([]), "P-0001");
  assert.equal(nextRequestCode([{ code: "P-0001" }]), "P-0002");
  assert.equal(nextRequestCode(archived), "P-0003");
  assert.equal(nextRequestCode([...archived, { code: "P-0003", status: "Archivado" }]), "P-0004");
});
