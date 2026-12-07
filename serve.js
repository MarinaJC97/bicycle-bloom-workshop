// Servidor estático para la interfaz heredada (respaldo). La app React se sirve con `npm run dev`.
// Uso: node serve.js  → http://localhost:8080/legacy/
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url)).replace(/\/+$/, "");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

export const server = http.createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (pathname === "/" || pathname === "/legacy") { res.writeHead(302, { location: "/legacy/" }); res.end(); return; }
  if (pathname === "/legacy/") {
    res.writeHead(200, { "content-type": types[".html"] }).end(await readFile(join(root, "legacy.html")));
    return;
  }
  // Solo se exponen los archivos de la vista heredada y sus módulos.
  const allowed = /^\/legacy\/(?:styles\.css|src\/ui\/(?:app|render|copy)\.js)$/;
  if (!allowed.test(pathname)) { res.writeHead(404).end("No encontrado"); return; }
  const file = join(root, pathname.slice("/legacy/".length));
  if (!file.startsWith(root + sep) || !types[extname(file)]) { res.writeHead(404).end("No encontrado"); return; }
  try { res.writeHead(200, { "content-type": types[extname(file)] }).end(await readFile(file)); }
  catch { res.writeHead(404).end("No encontrado"); }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  server.listen(port, () => console.log(`Interfaz heredada en http://localhost:${port}/legacy/`));
}
