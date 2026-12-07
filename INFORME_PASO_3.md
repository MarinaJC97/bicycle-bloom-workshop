# Informe — Paso 3: persistencia real y recorrido completo

Entorno: Node.js v22.23.5, npm 10.9.9, Chromium 157 (Playwright 1.63). Sin dependencias de ejecución.

## 1. Alcance
Se entregan juntos los dos documentos del Paso 3: persistencia en `localStorage` con guardado atómico, recuperación y migraciones, y el recorrido formulario → revisión → confirmación → guardado, con paneles y filtros. No se empezaron los Pasos 4 ni 5.

## 2. Resultados reales de ejecución

| Comando | Resultado |
|---|---|
| `npm test` | exit 0 — 74 tests, 74 pass, 0 fail, 0 cancelled, 0 skipped |
| `node verify.js` | exit 0 — 74 tests, 74 pass, 0 fail |
| `PLAYWRIGHT_MODULE=… node e2e/run-e2e.mjs` (Chromium real, `localStorage` real) | exit 0 — 41/41 comprobaciones superadas, 0 fallos |

Desglose de las 74 pruebas: `rules` 5, `commands` 14, `persistence` 11 (Pasos 1 y 2: 30, todas siguen pasando), `store` 30 y `flow` 14 (nuevas, Paso 3). Las coincidencias de «error» en la salida son nombres de pruebas, no errores.

## 3. Archivos

**Nuevos:** `src/storage.js`, `src/store.js`, `src/migrations.js`, `src/seed.js`, `src/request-flow.js`, `src/queries.js`, `src/ui/render.js`, `src/ui/app.js`, `index.html`, `styles.css`, `serve.js`, `e2e/run-e2e.mjs`, `tests/store.test.js`, `tests/flow.test.js`, `tests/helpers-storage.js`, `INFORME_PASO_3.md`.

**Modificados:** `package.json` (script `start`), `verify.js` (importa las suites nuevas), `README.md`, `tests/persistence.test.js` (ver §6).

**Sin cambios (comprobado con `cmp`):** `src/model.js`, `src/commands.js`, `src/rules.js`, `src/persistence-contract.js`, `tests/rules.test.js`, `tests/commands.test.js`, `tests/helpers.js`. Reglas de negocio, tarifas, rodados, fechas y numeración `P-XXXX` no se tocaron.

## 4. Requisitos y cómo se comprobaron

**Documento 1 — persistencia**
- Guardar/leer/actualizar el estado completo, recuperar al iniciar, versión de esquema, sin duplicaciones: pruebas de `store` (estado completo, borradores, propuestas, comandos, eventos y revisión idénticos tras recargar) y navegador.
- Secuencia `P-XXXX` y códigos archivados no reutilizados tras recargar: probado, también tras migrar desde v1.
- Guardado atómico: si falla la escritura, la cuota, la lectura o la verificación, el estado, la revisión, los eventos y el almacenamiento quedan intactos y el reintento del mismo comando conserva el código. Probado con almacenamiento simulado y, para la cuota, también en el navegador.
- Corrupción: JSON inválido/truncado, vacío, `null`, arreglo, datos incompletos, ids duplicados, referencias inexistentes, incompatibles con el esquema, estados inventados, versiones desconocidas (99, 0, -1, 2.5, "2", null, ausente). En todos el original queda byte a byte, hay copia de diagnóstico (una sola aunque se arranque varias veces) y se bloquea el guardado.
- Migraciones: v1 → v2 conserva pedidos, códigos, borradores y propuestas, deja respaldo, no se repite y no altera datos ya actuales. Fallo de migración, de respaldo y de escritura del resultado: original intacto.
- Errores de almacenamiento: no disponible (nulo, objeto vacío, `SecurityError`), error de lectura, de escritura, cuota (simulada y por tamaño), datos corruptos, fallo de migración.
- Idempotencia tras recarga, y mismo id con datos modificados rechazado, también tras recargar.

**Documento 2 — recorrido.** Las 12 pruebas obligatorias están en `tests/flow.test.js` con su número (1 a 12) y se repiten en el navegador real: solicitud válida; revisión obligatoria; volver conserva datos; cambio de tipo limpia rodado; código correlativo; formulario limpio; persistencia tras recarga; solicitud inválida; doble clic (probado con `dblclick` real); fallo de persistencia con reintento; registros iniciales; presupuesto igual al del motor para los 5 servicios con y sin frenos. En navegador además: foco, `aria-invalid`, orden de tabulación, recorrido completo solo con teclado, sin desbordamiento horizontal a 360 px, avisos de cuota, datos corruptos y almacenamiento no disponible.

## 5. Decisiones de diseño y suposiciones
- **Operación atómica de confirmación:** un único `commit` encadena creación del borrador, revisión y `create-request` con `draftId` (vínculo del Paso 2). Cada confirmación avanza la revisión del estado en 3.
- **Borrador temporal en memoria** mientras se edita; se registra en el estado al confirmar, con versión de catálogo `"1"`.
- **Registros iniciales:** supuse un único pedido `P-0005` (el enunciado habla de `P-0006` como ejemplo siguiente). Si los registros iniciales reales son otros, se cambian en `src/seed.js`.
- **Servicios:** no dependen del tipo de bici porque el dominio no define esa restricción; no la inventé. El rodado sí depende.
- **Descripción** opcional (el dominio no la exige).
- Para no romper la búsqueda por teclado de los `<select>`, al cambiar el tipo solo se actualiza el rodado y no se repinta todo el formulario (defecto real detectado por la prueba en navegador y corregido).

## 6. Observaciones sobre pasos anteriores
- La prueba estática del Paso 2 («sin localStorage ni interfaz») contradice por diseño el Paso 3. La sustituí por un límite equivalente: `localStorage` solo en `src/storage.js`, el dominio sin API de navegador, y sin red, pagos, mapas ni IA en `src/`. Es el único cambio en pruebas anteriores.
- `saveWithRecovery` queda como contrato del Paso 2 y no lo usa el almacén real (que es más estricto). No lo eliminé.
- Sin otros problemas detectados; el dominio no se modificó.

## 7. Verificación de que las pruebas detectan fallos
Se aplicaron 24 mutaciones (estado que avanza antes de guardar, sin verificación de lo escrito, sin detección de conflicto, siembra que sobrescribe, copia corrupta sobrescrita, migración sin respaldo o sin validar, confirmar sin revisión, regenerar ids tras fallo, no limpiar el rodado, no limpiar el formulario, filtro ignorado, HTML sin escapar, `localStorage` o `fetch` fuera de lugar, etc.). Dos sobrevivieron al principio (`commit` sin validar integridad y sin copia de trabajo): eran huecos reales de las pruebas, ya cubiertos con dos pruebas nuevas, y ambos se detectan ahora. Una mutación no se aplicó por un `sed` incorrecto y se repitió con otro patrón (detectada).

## 8. No comprobado / limitaciones
- **Navegadores:** solo Chromium. Firefox y Safari no se probaron. El navegador de prueba está en inglés, por eso las fechas se ven `mm/dd/yyyy`; en `es-AR` el control nativo las mostrará `dd/mm/aaaa`.
- **Dispositivo real y lector de pantalla:** no probados. A 360 px se verificó con emulación de ventana; el teclado se verificó; la lectura con lector de pantalla no.
- **Cuota real del navegador:** se simula lanzando `QuotaExceededError`; no se llenó el almacenamiento real.
- **Node 18:** no probado (solo 22.23.5).
- **Borrador en edición:** no sobrevive a una recarga a mitad del formulario; solo se persiste al confirmar.
- **Varias pestañas:** se detecta el conflicto al guardar (y se rechaza sin pisar), pero no hay sincronización en vivo.
- **Panel de solicitudes:** aparece en la misma página que el formulario y lista todas las solicitudes, sin autenticación; es válido para esta demo, no para un uso real con datos de clientes.
- **Reversión tras escritura fallida de verificación:** es de mejor esfuerzo (si también falla el rollback, queda el último valor escrito); está probado el caso en que la relectura falla, no el caso de doble fallo.
- Los pasos 4 (fallo y recuperación) y 5 (conciliación) no se empezaron. Los códigos de error, la copia de diagnóstico y el respaldo de migración quedan como base para ellos.
