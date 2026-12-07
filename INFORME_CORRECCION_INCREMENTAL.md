# Informe de corrección incremental — Paso 3 (fase seed y trazabilidad)

## Alcance de esta fase
Se trabajó sobre la copia corregida recibida (`taller-bicis-core-paso3-correccion-incremental.zip`). El ZIP de origen no se modificó. Esta fase se centró en el seed histórico, el contrato de trazabilidad y la migración del esquema.

## Cambios realizados
- `src/seed.js`: escenario inicial reforzado con cinco pedidos sintéticos históricos, cinco comandos aplicados con revisiones esperadas 1–5, cinco eventos asociados, un comando rechazado sin evento, dos actores sintéticos y dos propuestas (pendiente y rechazada) con trazabilidad.
- `src/store.js`: el primer arranque guarda el snapshot completo del seed; al cargar no vuelve a ejecutar los comandos históricos. Se mantiene compatibilidad de pruebas/inyección con un seed simple de pedidos.
- `src/model.js`: nuevo esquema v3; valida metadatos explícitos de comandos, comandos rechazados, actores y propuestas completas, además de referencias y ausencia de eventos para comandos rechazados.
- `src/commands.js`: los comandos nuevos guardan metadatos explícitos de tipo, entidad, actor, instante, revisión esperada y datos. Las propuestas nuevas registran versión de partida, cambios, motivo, creador, decisión y decisor.
- `src/migrations.js`: cadena v1 → v2 → v3.
- `tests/acceptance-briefing.test.js`: comprobaciones del seed histórico, revisiones consecutivas, rechazo sin evento, actores, propuestas, correlativo y conciliación.
- `tests/commands.test.js`, `tests/flow.test.js`, `tests/store.test.js`, `tests/persistence.test.js`: adaptación y ampliación de pruebas para el nuevo esquema.
- `README.md`: documentación del seed y del esquema v3.

## Decisiones de datos
- Se conserva el pedido original `id: seed-1`, código `P-0005`, con sus datos originales.
- Para representar cinco comandos aplicados que expliquen el estado inicial se agregan cuatro pedidos sintéticos P-0001 a P-0004. No son datos aportados por el cliente; son datos ficticios de demostración.
- El comando rechazado intenta crear una solicitud Ruta/29, se conserva en `commandsRejected` y no crea pedido ni evento.
- La revisión inicial queda en 6: cinco operaciones aplicadas incrementan la revisión; el rechazo no la incrementa.
- Las propuestas no modifican pedidos confirmados.

## Verificación ejecutada
- `npm test`: 80/80 PASS.
- `node verify.js`: 75/75 PASS.
- E2E Playwright: no ejecutado en esta fase; el ZIP no incluye la dependencia Playwright instalada.

## Pendiente
- Implementar un comando de corrección/ajuste autorizado que cree un registro vinculado y un evento con motivo, sin reescribir antecedentes.
- Revisar si la conciliación debe reconstruir también todos los cambios de estado y no solo altas de pedidos.
- Conectar exportaciones y conciliación a la interfaz.
- React/Tailwind, tipografías reales, verificación visual/browser, Playwright reproducible, GitHub/Lovable y URL de preview siguen pendientes.
- No se agregaron inventario, recursos ni cierres porque el alcance de esta landing no define esos dominios.

**Estado:** esta fase cierra el seed histórico y la trazabilidad estructural básica. No certifica el Paso 3 completo.
