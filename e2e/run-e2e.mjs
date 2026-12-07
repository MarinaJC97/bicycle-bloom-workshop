// Verificación en navegador real (opcional; no forma parte de `npm test`).
// Requiere Playwright con Chromium: PLAYWRIGHT_MODULE=/ruta/a/playwright node e2e/run-e2e.mjs
import { createRequire } from "node:module";
import { server } from "../serve.js";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? "playwright");

const KEY = "taller-bicis-demo";
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(`${ok ? "OK   " : "FALLA"} ${name}${ok ? "" : ` ${extra}`}`); };
const futureDate = () => { const d = new Date(); d.setDate(d.getDate() + 3); if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

await new Promise(r => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const newPage = async (opts = {}, init) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, ...opts });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message)); page.on("console", m => m.type() === "error" && errors.push(m.text()));
  return { ctx, page, errors };
};
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const fillForm = async (page, o = {}) => {
  const d = { tipo: "Montaña", rodado: "29", servicio: "Puesta a punto", frenos: true, desc: "Frena mal", fecha: futureDate(), ...o };
  await page.selectOption("#f-tipo", d.tipo); await page.selectOption("#f-rodado", d.rodado); await page.selectOption("#f-servicio", d.servicio);
  if (d.frenos) await page.check("#f-frenosHidraulicos");
  await page.fill("#f-descripcion", d.desc); await page.fill("#f-fecha", d.fecha); return d;
};
const noHScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

try {
  // 1. primer arranque
  let { ctx, page, errors } = await newPage();
  await page.goto(url);
  let s = await stored(page);
  check("primer arranque guarda los registros iniciales con la clave propia", s.requests.length === 1 && s.requests[0].code === "P-0005" && s.schemaVersion === 2);
  check("el panel muestra P-0005 desde los datos guardados", (await page.textContent("#panel")).includes("P-0005"));
  check("360 px: formulario sin scroll horizontal", await noHScroll(page));

  // 2. validación visible, accesible
  await page.click("button[data-action=review]");
  check("formulario vacío no avanza y muestra errores", (await page.textContent("#e-tipo")).length > 0 && await page.isVisible("#f-tipo"));
  check("el foco va al primer campo con error", await page.evaluate(() => document.activeElement?.id) === "f-tipo");
  check("el campo inválido tiene aria-invalid", await page.getAttribute("#f-tipo", "aria-invalid") === "true");

  // 3. cambio de tipo limpia rodado incompatible
  await page.selectOption("#f-tipo", "Montaña"); await page.selectOption("#f-rodado", "29");
  await page.selectOption("#f-tipo", "Urbana");
  check("cambiar tipo borra el rodado incompatible", await page.inputValue("#f-rodado") === "");
  check("opciones de rodado de Urbana", JSON.stringify(await page.$$eval("#f-rodado option", o => o.map(x => x.value).filter(Boolean))) === '["26","28","700c"]');
  await page.selectOption("#f-tipo", "Ruta");
  check("Ruta fija 700c", await page.inputValue("#f-rodado") === "700c");

  // 4. recorrido completo, revisión, volver, confirmar
  const d = await fillForm(page);
  await page.click("button[data-action=review]");
  check("pantalla de revisión con foco en su título", await page.evaluate(() => document.activeElement?.id) === "h-step" && (await page.textContent("#step")).includes("Revisá tu solicitud"));
  let txt = await page.textContent("#step");
  check("revisión muestra datos y precio del motor", txt.includes("Montaña") && txt.includes("29") && txt.includes("Frena mal") && txt.includes("$48.000 a $67.000"));
  check("aún no se guardó nada", (await stored(page)).requests.length === 1);
  await page.click("button[data-action=back]");
  check("Volver conserva todos los datos", await page.inputValue("#f-tipo") === d.tipo && await page.inputValue("#f-rodado") === "29" && await page.inputValue("#f-servicio") === d.servicio
    && await page.isChecked("#f-frenosHidraulicos") && await page.inputValue("#f-descripcion") === d.desc && await page.inputValue("#f-fecha") === d.fecha);
  await page.click("button[data-action=review]");
  await page.dblclick("button[data-action=confirm]");   // doble clic
  txt = await page.textContent("#step");
  check("confirmación muestra código P-0006 y rango", txt.includes("P-0006") && txt.includes("$48.000 a $67.000"));
  check("confirmación aclara que el precio es orientativo", txt.includes("orientativo") && txt.includes("precio definitivo"));
  s = await stored(page);
  check("doble clic: una sola solicitud nueva guardada", s.requests.length === 2 && s.commandsApplied.length === 1 && s.requests[1].status === "Recibido");
  check("la solicitud guardada tiene los datos completos", s.requests[1].tipo === "Montaña" && s.requests[1].descripcion === "Frena mal" && s.requests[1].fecha === d.fecha);
  check("360 px: confirmación y panel sin scroll horizontal", await noHScroll(page));
  await page.click("button[data-action=new]");
  check("formulario limpio para una nueva solicitud", await page.inputValue("#f-tipo") === "" && await page.inputValue("#f-descripcion") === "" && !(await page.isChecked("#f-frenosHidraulicos")));

  // 5. recarga
  await page.reload();
  s = await stored(page);
  check("tras recargar siguen las solicitudes y no se duplica el inicial", s.requests.map(r => r.code).join() === "P-0005,P-0006" && s.commandsApplied.length === 1);
  check("el panel refleja lo guardado tras recargar", (await page.textContent("#panel")).includes("P-0006"));
  await fillForm(page, { tipo: "Ruta", rodado: "700c", servicio: "Centrado de rueda", frenos: false, desc: "" });
  await page.click("button[data-action=review]"); await page.click("button[data-action=confirm]");
  check("después de recargar el correlativo continúa (P-0007)", (await page.textContent("#step")).includes("P-0007"));

  // 6. filtros
  await page.selectOption("[data-filter=servicio]", "Centrado de rueda");
  check("filtro por servicio", (await page.$$eval("#panel tbody tr", r => r.length)) === 1 && (await page.textContent("#panel tbody")).includes("P-0007"));
  await page.selectOption("[data-filter=servicio]", ""); await page.fill("[data-filter=texto]", "p-0005");
  check("búsqueda por código", (await page.$$eval("#panel tbody tr", r => r.length)) === 1 && (await page.textContent("#panel .count")).includes("1 resultado"));
  check("el resumen coincide con lo guardado", (await page.textContent("#panel .summary")).includes("3 en total") && (await page.textContent("#panel .summary")).includes("P-0008"));
  check("sin errores de consola ni excepciones (recorrido principal)", errors.length === 0, errors.join(" | "));
  await ctx.close();

  // 7. fallo de escritura (cuota): conserva datos, sin consumir código, reintento sin duplicar
  ({ ctx, page, errors } = await newPage());
  await page.goto(url);
  await fillForm(page); await page.click("button[data-action=review]");
  const before = await page.evaluate(k => localStorage.getItem(k), KEY);
  await page.evaluate(() => { window.__orig = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await page.click("button[data-action=confirm]");
  check("cuota excedida: se avisa y no hay confirmación falsa", (await page.textContent("#status")).includes("No hay espacio") && !(await page.textContent("#step")).includes("recibimos"));
  check("cuota excedida: sigue en revisión y el almacenamiento no cambió", (await page.textContent("#step")).includes("Revisá tu solicitud") && await page.evaluate(k => localStorage.getItem(k), KEY) === before);
  await page.evaluate(() => { Storage.prototype.setItem = window.__orig; });
  await page.click("button[data-action=confirm]");
  check("reintento correcto: P-0006 (no se consumió) y una sola solicitud", (await page.textContent("#step")).includes("P-0006") && (await stored(page)).requests.length === 2);
  await ctx.close();

  // 8. datos corruptos: se conserva el original, se informa y se bloquea
  ({ ctx, page, errors } = await newPage());
  await page.goto(url);
  await page.evaluate(k => localStorage.setItem(k, "{roto"), KEY);
  await page.reload();
  check("datos corruptos: aviso visible", (await page.textContent("#status")).includes("dañados"));
  const keys = await page.evaluate(() => Object.keys(localStorage));
  check("datos corruptos: original intacto y copia de diagnóstico", await page.evaluate(k => localStorage.getItem(k), KEY) === "{roto" && keys.some(k => k.includes(":corrupt:")));
  await page.click("button[data-action=fresh]");
  check("empezar de cero es explícito y deja el original aparte", (await stored(page)).requests[0].code === "P-0005" && await page.evaluate(() => Object.keys(localStorage).some(k => k.includes(":corrupt:"))));
  await ctx.close();

  // 9. localStorage no disponible
  ({ ctx, page, errors } = await newPage({}, () => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); }));
  await page.goto(url);
  check("localStorage no disponible: se informa", (await page.textContent("#status")).includes("No se puede usar el almacenamiento"));
  await ctx.close();

  // 10. migración desde v1 en el navegador
  ({ ctx, page, errors } = await newPage());
  await page.goto(url);
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ schemaVersion: 1, requests: [{ id: "old", code: "P-0009", tipo: "Ruta", rodado: "700c", servicio: "Centrado de rueda", frenosHidraulicos: false, descripcion: "", fecha: "2026-12-07", range: { minimum: 12000, maximum: 17000 }, status: "Recibido", createdAt: "2026-12-01T12:00:00.000Z" }], drafts: [], proposals: [] })), KEY);
  await page.reload();
  s = await stored(page);
  check("migración v1→v2: conserva el pedido y su código y deja respaldo", s.schemaVersion === 2 && s.requests[0].code === "P-0009" && await page.evaluate(() => Object.keys(localStorage).some(k => k.includes(":backup-v1"))));
  await ctx.close();

  // 11. teclado: recorrido sin ratón
  ({ ctx, page, errors } = await newPage({ viewport: { width: 1000, height: 800 } }));
  await page.goto(url);
  await page.focus("#f-tipo"); await page.keyboard.type("Grav");
  check("teclado: escribir en el selector elige el tipo sin perder el foco", await page.inputValue("#f-tipo") === "Gravel" && await page.evaluate(() => document.activeElement?.id) === "f-tipo");
  check("Gravel fija 700c y habilita el rodado", await page.inputValue("#f-rodado") === "700c" && await page.isEnabled("#f-rodado"));
  const order = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => document.activeElement?.id)); }
  check("orden de tabulación del formulario", order.join() === "f-rodado,f-servicio,f-frenosHidraulicos,f-descripcion", order.join());
  await page.focus("#f-servicio"); await page.keyboard.type("Cent");
  await page.focus("#f-frenosHidraulicos"); await page.keyboard.press("Space");
  await page.focus("#f-descripcion"); await page.keyboard.type("Rayos flojos");
  await page.fill("#f-fecha", futureDate());   // el campo de fecha se completa con fill (la escritura por segmentos depende del idioma del navegador)
  await page.focus("button[data-action=review]"); await page.keyboard.press("Enter");
  check("teclado: llega a la revisión", (await page.textContent("#step")).includes("Revisá tu solicitud") && (await page.textContent("#step")).includes("Gravel"));
  await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
  check("teclado: foco en Volver/Confirmar", ["Volver", "Confirmar solicitud"].includes(await page.evaluate(() => document.activeElement?.textContent)));
  await page.focus("button[data-action=confirm]"); await page.keyboard.press("Enter");
  check("teclado: confirma con Enter", (await page.textContent("#step")).includes("P-0006"));
  check("sin errores de consola (teclado)", errors.length === 0, errors.join(" | "));
  await ctx.close();
} finally { await browser.close(); server.close(); }

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones en navegador superadas`);
process.exit(failed.length ? 1 : 0);
