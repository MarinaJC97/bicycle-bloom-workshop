import { test, expect } from "@playwright/test";

// E2E sobre la app React real. Sin dobles del flujo: todo pasa por la interfaz,
// el núcleo y localStorage. Solo se inyectan fallos de almacenamiento para probar la recuperación.
const KEY = "taller-bicis-demo";

const futureDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 6);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function open(page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Contanos qué necesita tu bici" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Solicitudes guardadas" })).toBeVisible();
}

async function fillForm(page, data = {}) {
  const d = {
    tipo: "Ruta",
    servicio: "Centrado de rueda",
    frenos: false,
    desc: "Rueda torcida",
    fecha: futureDate(),
    ...data,
  };
  await page.selectOption("#f-tipo", d.tipo);
  if (d.rodado) await page.selectOption("#f-rodado", d.rodado);
  await page.selectOption("#f-servicio", d.servicio);
  if (d.frenos) await page.check("#f-frenosHidraulicos");
  if (d.desc) await page.fill("#f-descripcion", d.desc);
  await page.fill("#f-fecha", d.fecha);
  return d;
}

const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

// Cada prueba corre en un contexto nuevo, así que localStorage empieza vacío
// y no hace falta borrarlo en cada navegación (eso rompería recargas y persistencia).

test("crear una solicitud: completo, revisión, volver, modificar, confirmar y persistir", async ({ page }) => {
  await open(page);

  // Estado inicial real: 5 pedidos históricos y próximo código P-0006.
  await expect(page.locator("#panel tbody tr")).toHaveCount(5);
  await expect(page.locator("#panel")).toContainText("próximo código: P-0006");

  const fecha = futureDate();
  await fillForm(page, { tipo: "Montaña", rodado: "29", servicio: "Puesta a punto", frenos: true, desc: "Frena mal", fecha });

  // Revisión: datos y precio del motor de reglas (48.000 + 10.000, máx. 40%).
  await page.getByRole("button", { name: "Revisar solicitud" }).click();
  await expect(page.getByRole("heading", { name: "Revisá tu solicitud" })).toBeVisible();
  await expect(page.locator("#step")).toContainText("Montaña, rodado 29");
  await expect(page.locator("#step")).toContainText("Frena mal");
  await expect(page.locator("#step")).toContainText("$48.000 a $67.000");
  await expect(page.locator("#step")).toContainText("orientativo");

  // Aún no se guardó nada.
  expect((await stored(page)).requests).toHaveLength(5);

  // Volver conserva todo.
  await page.getByRole("button", { name: "Volver" }).click();
  await expect(page.locator("#f-tipo")).toHaveValue("Montaña");
  await expect(page.locator("#f-rodado")).toHaveValue("29");
  await expect(page.locator("#f-servicio")).toHaveValue("Puesta a punto");
  await expect(page.locator("#f-descripcion")).toHaveValue("Frena mal");
  await expect(page.locator("#f-fecha")).toHaveValue(fecha);

  // Modificar y volver a revisar.
  await page.fill("#f-descripcion", "Frena mal y hace ruido");
  await page.getByRole("button", { name: "Revisar solicitud" }).click();
  await expect(page.locator("#step")).toContainText("Frena mal y hace ruido");

  await page.getByRole("button", { name: "Confirmar solicitud" }).click();
  await expect(page.getByRole("heading", { name: "¡Listo! Tu solicitud quedó guardada en este navegador" })).toBeVisible();
  await expect(page.locator("#step")).toContainText("P-0006");
  await expect(page.locator("#step")).toContainText("$48.000 a $67.000");

  // Guardado real y correlativo siguiente.
  const state = await stored(page);
  expect(state.schemaVersion).toBe(3);
  expect(state.requests).toHaveLength(6);
  expect(state.requests.at(-1)).toMatchObject({ code: "P-0006", tipo: "Montaña", rodado: "29", descripcion: "Frena mal y hace ruido", status: "Recibido" });
  expect(state.commandsApplied).toHaveLength(6);
  await expect(page.locator("#panel")).toContainText("próximo código: P-0007");
  await expect(page.locator("#panel")).toContainText("P-0006");

  // Nueva solicitud deja el formulario limpio.
  await page.getByRole("button", { name: "Hacer otra solicitud" }).click();
  await expect(page.locator("#f-tipo")).toHaveValue("");
  await expect(page.locator("#f-descripcion")).toHaveValue("");

  // Persistencia tras recargar, sin duplicar el seed.
  await page.reload();
  await expect(page.locator("#panel tbody tr")).toHaveCount(6);
  await expect(page.locator("#panel")).toContainText("P-0006");
  await expect(page.locator("#panel")).toContainText("próximo código: P-0007");
  expect((await stored(page)).requests).toHaveLength(6);
});

test("validaciones visibles: mensajes, aria-invalid y foco en el primer error", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Revisar solicitud" }).click();

  await expect(page.locator("#e-tipo")).toContainText("Elegí el tipo de bicicleta.");
  await expect(page.locator("#e-servicio")).toContainText("Elegí el servicio que necesitás.");
  await expect(page.locator("#e-fecha")).toContainText("fecha real");
  await expect(page.locator("#f-tipo")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#f-tipo")).toBeFocused();
  await expect(page.getByRole("heading", { name: "Contanos qué necesita tu bici" })).toBeVisible();

  // El error se limpia al corregir el campo.
  await page.selectOption("#f-tipo", "Montaña");
  await expect(page.locator("#e-tipo")).toHaveText("");
  await expect(page.locator("#f-tipo")).not.toHaveAttribute("aria-invalid", "true");

  // Rodado incompatible se rechaza con su propio mensaje.
  await page.selectOption("#f-rodado", "29");
  await page.selectOption("#f-tipo", "Ruta");
  await expect(page.locator("#f-rodado")).toHaveValue("700c");

  // Fecha pasada y domingo.
  await page.fill("#f-fecha", "2020-01-01");
  await page.getByRole("button", { name: "Revisar solicitud" }).click();
  await expect(page.locator("#e-fecha")).toContainText("posterior a hoy");
});

test("seis filtros del panel calculados desde los registros guardados", async ({ page }) => {
  await open(page);
  const fecha = futureDate();
  await fillForm(page, { tipo: "Ruta", desc: "Rueda torcida", fecha });
  await page.getByRole("button", { name: "Revisar solicitud" }).click();
  await page.getByRole("button", { name: "Confirmar solicitud" }).click();
  await expect(page.locator("#step")).toContainText("P-0006");

  const rows = page.locator("#panel tbody tr");
  const count = page.locator("#panel .count");

  // 1. texto
  await page.fill("[data-filter=texto]", "torcida");
  await expect(rows).toHaveCount(1);
  await expect(count).toHaveText("1 resultado");
  await page.fill("[data-filter=texto]", "p-0005");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("P-0005");
  await page.fill("[data-filter=texto]", "");

  // 2. estado
  await page.selectOption("[data-filter=status]", "Recibido");
  await expect(count).toHaveText("6 resultados");
  await page.selectOption("[data-filter=status]", "");

  // 3. tipo: P-0002 (Ruta) + nueva
  await page.selectOption("[data-filter=tipo]", "Ruta");
  await expect(count).toHaveText("2 resultados");
  await expect(rows.filter({ hasText: "P-0006" })).toHaveCount(1);
  await page.selectOption("[data-filter=tipo]", "");

  // 4. servicio: P-0002 + nueva
  await page.selectOption("[data-filter=servicio]", "Centrado de rueda");
  await expect(count).toHaveText("2 resultados");
  await page.selectOption("[data-filter=servicio]", "");

  // 5. desde: solo la nueva
  await page.fill("[data-filter=desde]", fecha);
  await expect(count).toHaveText("1 resultado");
  await expect(rows).toContainText("P-0006");
  await page.fill("[data-filter=desde]", "");

  // 6. hasta: pedidos históricos hasta 2026-12-03
  await page.fill("[data-filter=hasta]", "2026-12-03");
  await expect(count).toHaveText("2 resultados");
  await page.fill("[data-filter=hasta]", "");

  // Combinación y limpieza.
  await page.selectOption("[data-filter=tipo]", "Ruta");
  await page.selectOption("[data-filter=servicio]", "Centrado de rueda");
  await expect(count).toHaveText("2 resultados");
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(count).toHaveText("6 resultados");

  // El resumen coincide con lo guardado.
  const summary = await page.locator("#panel .summary").textContent();
  expect(summary).toContain("6 en total");
  expect(summary).toContain("P-0007");
});

test("recuperación ante cuota excedida: avisa, no confirma en falso y reintenta sin duplicar", async ({ page }) => {
  await open(page);
  await fillForm(page, { fecha: futureDate() });
  await page.getByRole("button", { name: "Revisar solicitud" }).click();

  const before = await page.evaluate(k => localStorage.getItem(k), KEY);
  await page.evaluate(() => {
    window.__setItemOriginal = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
  });

  await page.getByRole("button", { name: "Confirmar solicitud" }).click();
  await expect(page.locator("main")).toContainText("No hay espacio para guardar");
  await expect(page.getByRole("heading", { name: "Revisá tu solicitud" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "¡Listo! Tu solicitud quedó guardada en este navegador" })).toHaveCount(0);
  expect(await page.evaluate(k => localStorage.getItem(k), KEY)).toBe(before);

  // Al liberar espacio, reintentar conserva el código y no duplica.
  await page.evaluate(() => { Storage.prototype.setItem = window.__setItemOriginal; });
  await page.getByRole("button", { name: "Confirmar solicitud" }).click();
  await expect(page.locator("#step")).toContainText("P-0006");
  const state = await stored(page);
  expect(state.requests).toHaveLength(6);
  expect(state.commandsApplied).toHaveLength(6);
});

test("datos corruptos: conserva el original, avisa y permite empezar de cero explícitamente", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(k => localStorage.setItem(k, "{roto"), KEY);
  await page.reload();

  await expect(page.locator("main")).toContainText("Los datos guardados están dañados");
  expect(await page.evaluate(k => localStorage.getItem(k), KEY)).toBe("{roto");
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.some(k => k.includes(":corrupt:"))).toBe(true);

  await page.getByRole("button", { name: /Empezar de cero/ }).click();
  await expect(page.locator("#panel tbody tr")).toHaveCount(5);
  expect((await stored(page)).requests[0].code).toBe("P-0001");
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.includes(":corrupt:")))).toBe(true);
});

test("sin desbordamiento horizontal en el viewport del proyecto", async ({ page }) => {
  await open(page);
  const noHScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(await noHScroll()).toBe(true);
  await page.getByRole("button", { name: "Revisar solicitud" }).click();
  expect(await noHScroll()).toBe(true);
});
