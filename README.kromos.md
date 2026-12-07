# Taller de bicicletas — core de dominio

Core de reglas, comandos, borradores, propuestas y trazabilidad, más persistencia en `localStorage` y el recorrido completo de una solicitud (formulario, revisión, confirmación y paneles).

## Ejecutar pruebas
- Node.js 18 o superior.
- `npm test` — ejecuta la suite completa con `node:test`.
- `node verify.js` — ejecuta el subconjunto de verificación del core (separado de la suite completa).
- `npm start` — sirve `index.html` en http://localhost:8080 (los módulos ES no cargan desde `file://`).
- `PLAYWRIGHT_MODULE=/ruta/a/playwright node e2e/run-e2e.mjs` — verificación opcional en Chromium real (no forma parte de `npm test`).

## Dominio existente
- Bicicletas: Montaña (26, 27.5, 29), Urbana (26, 28, 700c), Ruta (700c), Gravel (700c).
- Servicios: Armado de bici nueva ($45.000), Puesta a punto ($38.000), Mantenimiento básico ($22.000), Centrado de rueda ($12.000), Purgado de frenos hidráulicos ($18.000).
- Puesta a punto con frenos hidráulicos: suplemento de $10.000.
- Máximo estimado: 40% sobre el mínimo, redondeado al millar más cercano.
- Fecha: `YYYY-MM-DD` real, futura y no domingo.
- Código de pedido: correlativo `P-####`. Los pedidos archivados conservan su código y siguen contando para el siguiente número.

## Operaciones añadidas
- `createDraft`, `updateDraft`, `reviewDraft`: alta, modificación y revisión de borradores; no crean pedidos ni consumen códigos.
- `addProposal`, `updateProposal`: cambios trazables de propuestas mediante eventos anexados.
- Comando `create-request` con `payload.draftId`: vincula el borrador de origen (`draft.requestId` y `draft.commandId`), lo conserva y impide convertirlo en un segundo pedido.
- Comando `archive-request`: archiva un pedido sin borrar sus datos ni eventos anteriores.
- `saveWithRecovery`: contrato de persistencia inyectable para probar éxito, fallo y recuperación. `recovered: true` solo si se cargó y validó una copia persistida; si no hay copia, conserva el snapshot en memoria con `recovered: false`. No implementa `localStorage`.

## Historial y validación
El modelo v3 valida colecciones, identificadores únicos, estados, datos, fechas, precios y referencias cruzadas. La migración v1 → v2 → v3 conserva el estado anterior y agrega los campos de trazabilidad nuevos sin volver a ejecutar comandos históricos. Los eventos son anexados; no se exige que el estado final del pedido coincida con todos los eventos históricos, ya que cada evento representa un cambio pasado.

## Persistencia (Paso 3)
- `src/storage.js`: adaptador sobre un objeto con forma de Web Storage; clasifica errores (`UNAVAILABLE`, `READ_FAILED`, `WRITE_FAILED`, `QUOTA_EXCEEDED`). Único módulo que toca `localStorage`.
- `src/store.js`: `createStore({ storage })`. El estado confirmado es lo guardado. Cada operación se calcula sobre una copia, se valida, se escribe, se relee y solo entonces se acepta (`commit`). Si algo falla, el estado, la revisión, los eventos y los códigos `P-XXXX` quedan como estaban. Detecta cambios hechos desde otra pestaña (`CONFLICT`).
- Un solo valor guardado bajo la clave `taller-bicis-demo`, con `schemaVersion`. Los registros iniciales (`src/seed.js`) solo se cargan si esa clave no existe.
- Datos corruptos, versión desconocida o migración fallida: no se toca el original, se guarda una copia de diagnóstico (`taller-bicis-demo:corrupt:<huella>`), se informa y se bloquean los guardados. `startFresh()` es explícito y exige que exista esa copia.
- `src/migrations.js`: cadena de migraciones por versión (v1 → v2 → v3). Respaldo previo en `taller-bicis-demo:backup-v1` (y `backup-v2` cuando corresponda), validación del resultado y sin efecto sobre datos que ya están en la versión actual.
- `saveWithRecovery` (Paso 2) se mantiene como contrato; el almacén real usa `commit`, que es más estricto.

## Recorrido de solicitud (Paso 3)
- `src/request-flow.js`: formulario → revisión obligatoria → confirmación. El borrador (`tmp-…`, versión de catálogo, fecha de actualización) vive en memoria mientras se edita. Al confirmar se registra en una única operación atómica: borrador creado y revisado + comando `create-request` con `draftId`. Un fallo de guardado conserva formulario, borrador e identificadores, así que reintentar no duplica.
- `src/queries.js`: filtros y resumen calculados únicamente a partir de los registros guardados.
- `src/ui/render.js` (HTML puro, con escape) y `src/ui/app.js` (eventos), `index.html`, `styles.css`.

## Semilla histórica reforzada (v3)
- Cinco comandos aplicados (`seed-command-01` a `seed-command-05`) con revisiones esperadas consecutivas 1–5 y cinco eventos de creación asociados.
- Un sexto comando queda en `commandsRejected`, con estado `Rechazado` y motivo de incompatibilidad Ruta/29; no tiene evento ni genera pedido.
- Dos actores sintéticos (`actor-taller` y `actor-revisor`).
- Dos propuestas sobre pedidos existentes: una pendiente y otra rechazada, con versión de partida, cambios, motivo, creador, decisión y decisor.
- El pedido original `id: seed-1`, código `P-0005`, mantiene sus datos. Se agregan cuatro pedidos sintéticos históricos `P-0001` a `P-0004` para que los cinco comandos aplicados expliquen el estado inicial. El siguiente código nuevo sigue siendo `P-0006`.
- La revisión inicial es 6. El seed se carga como snapshot ya aplicado; no se vuelven a ejecutar los cinco comandos al arrancar.

## Supuestos
- Los cuatro pedidos históricos añadidos son datos sintéticos de demostración, no operaciones reales del cliente.
- Los servicios no dependen del tipo de bicicleta (el dominio no define esa restricción); sí el rodado.
- La descripción del problema es opcional.
- Versión de catálogo: `"1"`.

## Límites deliberados
No existe una tarifa de combinación para aplicar varios servicios a un mismo pedido. Se verifican todos los servicios individuales y el suplemento de frenos hidráulicos; no se inventa una regla de suma o descuento para múltiples servicios. No hay pagos, mensajería, mapas, IA ni integraciones externas.

## Auditoría correctiva de Paso 3 (1 de diciembre de 2026)

Se agregaron utilidades de conciliación y exportación: `reconcile(state)` compara registros con eventos de creación, identifica eventos huérfanos y registros sin evento de creación; devuelve una discrepancia explícita en lugar de ocultarla. `exportStateJSON` y `exportRequestsCSV` ofrecen exportación del estado y de solicitudes. La conciliación es conservadora: pedidos heredados sin eventos se reportan como discrepancias.

Se agregaron tests de aceptación independientes de briefing para la semilla histórica, conservación de P-0005 y correlativo P-0006, incompatibilidad Ruta/29, rango exacto $48.000–$67.000 y formatos de exportación/conciliación.

**Limitaciones pendientes:** la aplicación sigue siendo JS/CSS sin React/Tailwind, y las fuentes tipográficas nombradas son una pila de fallback (no se incorporaron archivos font). No hay modelo de cierres, recursos, ajustes ni consumo: el briefing de esta landing no define inventario/cupo de recursos, y no corresponde inventar operaciones. GitHub/Lovable no están conectados ni se dispone de URL compartida.

### Pruebas de la fase de seed y trazabilidad

- `npm test`: 80/80 PASS.
- `node verify.js`: 75/75 PASS.
- E2E Playwright: no ejecutado; falta el módulo `playwright`. No se afirma verificación visual/browser ni viewport real de 360 px.

Para iniciar: `npm test`; `npm start` sirve la aplicación local. No requiere cuentas ni backend.


## Corrección de seed y trazabilidad — fase siguiente

- El estado inicial ahora usa esquema v3 con `commandsRejected` y `actors`.
- Cada comando aplicado registra de forma explícita `id`, `type`, `entity`, `actorId`, `at`, `expectedRevision` y `data`, además del comando original y su resultado para mantener idempotencia.
- Los comandos rechazados se conservan aparte, con motivo y sin evento de dominio.
- Las propuestas nuevas validan registro, `baseRevision`, cambios, motivo, creador, decisión y decisor. Las operaciones de propuestas completan metadatos de decisión al cambiar de estado.
- Los estados v1 y v2 se migran a v3 mediante pasos explícitos; el original se respalda antes de reemplazarlo.
- La validación v3 comprueba referencias de actores, propuestas, comandos y eventos.
- La corrección autorizada de pedidos mediante un comando de ajuste vinculado aún no está implementada; no se ha simulado mediante reescritura de pedidos.
