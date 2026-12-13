import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryStorage } from "../helpers-storage.js";
import { createStore } from "../../src/store.js";
import { WorkshopApp } from "../../src/ui/react/WorkshopApp.jsx";

const KEY = "taller-bicis-demo";
const futureDate = () => { const d = new Date(); d.setDate(d.getDate() + 3); if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const mount = () => { const storage = createMemoryStorage(); const store = createStore({ storage });
  render(<WorkshopApp store={store} />); return { storage, store }; };
const form = () => document.querySelector("form");

async function fill(user, { tipo = "Montaña", rodado = "29", servicio = "Puesta a punto", frenos = true, desc = "Frena mal", fecha = futureDate() } = {}) {
  await user.selectOptions(within(form()).getByLabelText("Tipo de bicicleta"), tipo);
  await user.selectOptions(within(form()).getByLabelText("Rodado"), rodado);
  await user.selectOptions(within(form()).getByLabelText("Servicio"), servicio);
  if (frenos) await user.click(within(form()).getByLabelText("Tiene frenos hidráulicos"));
  if (desc) await user.type(within(form()).getByLabelText("Contanos qué le pasa (opcional)"), desc);
  await user.type(document.getElementById("f-fecha"), fecha);
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("interfaz React sobre el núcleo existente", () => {
  test("primer arranque: muestra el formulario y el panel con los registros guardados", async () => {
    mount();
    expect(screen.getByRole("heading", { name: "Contanos qué necesita tu bici" })).toBeTruthy();
    expect(screen.getByText("Solicitudes guardadas")).toBeTruthy();
    expect(screen.getAllByText("P-0005").length).toBeGreaterThan(0);
    expect(screen.getByText(/próximo código:/i).textContent).toContain("P-0006");
  });

  test("validación visible con aria-invalid y foco en el primer campo inválido", async () => {
    const user = userEvent.setup(); mount();
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    expect(screen.getByText("Elegí el tipo de bicicleta.")).toBeTruthy();
    expect(document.getElementById("f-tipo").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement.id).toBe("f-tipo");
    expect(form()).toBeTruthy();
  });

  test("cambiar el tipo limpia el rodado incompatible y Ruta fija 700c", async () => {
    const user = userEvent.setup(); mount();
    await user.selectOptions(within(form()).getByLabelText("Tipo de bicicleta"), "Montaña");
    await user.selectOptions(within(form()).getByLabelText("Rodado"), "29");
    await user.selectOptions(within(form()).getByLabelText("Tipo de bicicleta"), "Urbana");
    expect(document.getElementById("f-rodado").value).toBe("");
    const options = within(document.getElementById("f-rodado")).getAllByRole("option").map(o => o.value).filter(Boolean);
    expect(options).toEqual(["26", "28", "700c"]);
    await user.selectOptions(within(form()).getByLabelText("Tipo de bicicleta"), "Ruta");
    expect(document.getElementById("f-rodado").value).toBe("700c");
  });

  test("recorrido completo: revisión, volver conserva datos y confirma una sola solicitud", async () => {
    const user = userEvent.setup(); const { storage, store } = mount();
    const data = { tipo: "Montaña", rodado: "29", servicio: "Puesta a punto", frenos: true, desc: "Frena mal", fecha: futureDate() };
    await fill(user, data);
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    const review = screen.getByRole("heading", { name: "Revisá tu solicitud" }).closest("section");
    expect(within(review).getByText("$48.000 a $67.000")).toBeTruthy();
    expect(JSON.parse(storage.getItem(KEY)).requests.length).toBe(5);

    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(document.getElementById("f-tipo").value).toBe("Montaña");
    expect(document.getElementById("f-descripcion").value).toBe("Frena mal");

    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    await user.click(screen.getByRole("button", { name: "Confirmar solicitud" }));
    // La confirmación se aplaza un tick para poder mostrar "Confirmando…"; se espera el resultado real.
    const heading = await screen.findByRole("heading", { name: "¡Listo! Tu solicitud quedó guardada en este navegador" });
    const confirmation = heading.closest("section");
    expect(within(confirmation).getByText("P-0006")).toBeTruthy();
    expect(within(confirmation).getByText("$48.000 a $67.000")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Hacer otra solicitud" })).toBeTruthy();
    expect(store.getState().requests.length).toBe(6);
    expect(store.getState().commandsApplied.length).toBe(6);
    expect(JSON.parse(storage.getItem(KEY)).requests.at(-1).code).toBe("P-0006");
  });

  test("el panel filtra por texto y por estado desde los registros guardados", async () => {
    const user = userEvent.setup(); mount();
    const search = screen.getByPlaceholderText("Código o descripción");
    await user.type(search, "p-0005");
    const panel = document.getElementById("panel");
    expect(within(panel).getByText("1 resultado")).toBeTruthy();
    await user.clear(search);
    await user.selectOptions(within(panel).getByLabelText("Estado"), "Recibido");
    expect(within(panel).getByText("5 resultados")).toBeTruthy();
  });

  test("escapa el texto del usuario en la revisión", async () => {
    const user = userEvent.setup(); mount();
    await fill(user, { desc: `<img src=x onerror="alert(1)">` });
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    const review = screen.getByRole("heading", { name: "Revisá tu solicitud" }).closest("section");
    expect(within(review).getByText(`<img src=x onerror="alert(1)">`)).toBeTruthy();
    expect(review.querySelector("img")).toBeNull();
  });
});
