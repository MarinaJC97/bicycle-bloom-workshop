import { test, expect } from "@playwright/test";

test("confirmación lee todos los datos del pedido persistido", async ({ page }) => {
  const date = new Date();
  date.setDate(date.getDate() + 6);
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  const fecha = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  await page.goto("/");
  await page.locator("#f-tipo").selectOption("Montaña");
  await page.locator("#f-rodado").selectOption("29");
  await page.locator("#f-servicio").selectOption("Puesta a punto");
  await page.locator("#f-frenosHidraulicos").check();
  await page.locator("#f-descripcion").fill("Revisar freno trasero");
  await page.locator("#f-fecha").fill(fecha);
  await page.getByRole("button", { name: "Revisar solicitud" }).click();
  await page.getByRole("button", { name: "Confirmar solicitud", exact: true }).click();
  await expect(page.locator('[data-confirm="Estado"]')).toHaveText("Recibido");
  await expect(page.locator('[data-confirm="Bicicleta"]')).toHaveText("Montaña, rodado 29");
  await expect(page.locator('[data-confirm="Precio estimado"]')).toHaveText("$48.000 a $67.000");
  await expect(page.locator('[data-confirm="Descripción"]')).toHaveText("Revisar freno trasero");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("taller-bicis-demo")));
  const request = stored.requests.find(item => item.code === "P-0006");
  expect(request).toMatchObject({ tipo: "Montaña", rodado: "29", status: "Recibido", fecha,
    descripcion: "Revisar freno trasero", range: { minimum: 48000, maximum: 67000 } });
  await page.reload();
  await expect(page.locator("#panel tbody")).toContainText("P-0006");
  await expect(page.locator("#f-descripcion")).toHaveValue("");
});