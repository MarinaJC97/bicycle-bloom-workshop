# Informe de revisión técnica — cierre del Paso 2

Entorno: Node.js v22.23.5, npm 10.9.9 (Linux). Sin dependencias externas.

## 1. Comandos ejecutados y resultados reales

| Momento | Comando | Resultado |
|---|---|---|
| Código recibido | `npm test` | exit 0 — 18 tests, 18 pass, 0 fail, 0 cancelled, 0 skipped |
| Código recibido | `node verify.js` | exit 0 — 18 tests, 18 pass, 0 fail |
| Búsqueda de errores ocultos | búsqueda de `error/warn/deprecat` en la salida de ambos | 0 coincidencias; `not ok` = 0 |
| Código recibido + pruebas nuevas | `npm test` | exit 1 — 30 tests, 27 pass, **3 fail** (los 3 defectos hallados) |
| Código corregido | `npm test` | exit 0 — 30 tests, 30 pass, 0 fail, 0 cancelled, 0 skipped |
| Código corregido | `node verify.js` | exit 0 — 30 tests, 30 pass, 0 fail |
| Entrega final, desde ZIP recién descomprimido | `npm test` y `node verify.js` | exit 0 / exit 0 — 30/30 en ambos |

Además se ejecutaron sondas adversariales ad hoc (fuera del proyecto) y 12 mutaciones del código (ver §4).

## 2. Defectos encontrados y corregidos

1. **Idempotencia rota tras guardar/recargar** (`src/commands.js`, `canonical`). Un comando con una propiedad `undefined` (p. ej. `descripcion: undefined`) se aplicaba bien, pero al reintentarlo tras un ciclo `JSON.stringify`/`loadState` se rechazaba con "Id de comando reutilizado con datos diferentes", porque JSON descarta `undefined`. Ahora `canonical` ignora propiedades `undefined` (misma semántica que JSON).
2. **`draftId` aceptado y descartado** (`create-request`). Se comprobaba que el borrador existiera, pero el vínculo se perdía aunque el modelo ya define y valida `draft.requestId` y `draft.commandId`, y un mismo borrador podía originar varios pedidos. Ahora el borrador queda vinculado al pedido y al comando, se conserva con su estado y datos, y se rechaza una segunda conversión. `draftId: null/undefined` sigue ignorándose; un valor no textual se rechaza.
3. **`saveWithRecovery` con `load()` → `null`** devolvía `recovered: true` sin haber recuperado nada (rama `if (!recovered)` inalcanzable). Ahora devuelve `recovered: false` conservando el snapshot en memoria.

## 3. Pruebas añadidas (12; las 18 originales no se modificaron)

- Idempotencia tras recarga con propiedades `undefined`.
- Vinculación borrador→pedido, conservación del borrador, rechazo de doble conversión, `draftId` inexistente o inválido.
- Operaciones fallidas no mutan el estado de entrada; borradores (crear/modificar/revisar) no consumen códigos.
- Eventos históricos intactos tras archivar y tras recargar desde JSON (contenido completo comparado).
- Archivar el pedido con el código más alto no libera su código.
- Referencias cruzadas: 11 casos de corrupción (pedido/comando/borrador/propuesta/evento inexistentes, evento sin referencia, comando sin evento, evento duplicado por comando, código duplicado, resultado inconsistente).
- Persistencia: sin copia persistida; copia con JSON válido pero estructura inválida (5 variantes); copia v1 migrada; entradas inválidas rechazadas antes de guardar; `save`/`load` síncronos que lanzan.
- Análisis estático: ningún `localStorage`/`sessionStorage`/`indexedDB`/DOM en `src/` ni archivos de interfaz (`.html/.css/.jsx/...`) en el proyecto.

## 4. Verificación de que las pruebas detectan fallos

- Las 3 pruebas de los defectos fallan contra el código original y pasan con el corregido.
- 11 de 12 mutaciones fueron detectadas (archivar que borra eventos o pedidos, borradores que consumen código, revisión obsoleta aceptada, `before` alterado, numeración que ignora archivados, referencias sin validar, recuperación que acepta datos corruptos, fallo de guardado que devuelve `nextState`, domingos permitidos, cambio de `requestId` en propuestas).
- La mutación restante (redondear a 500 en vez de 1000) es **equivalente**: para los 6 mínimos posibles del dominio da idéntico resultado, por lo que ninguna prueba puede distinguirla.
- `node verify.js` termina con exit 1 cuando una prueba falla (comprobado).

## 5. Estado por punto solicitado

| # | Punto | Estado |
|---|---|---|
| 1 | `npm test` ejecutado | Superado |
| 2 | `node verify.js` ejecutado | Superado |
| 3 | 18 pruebas declaradas pasan, sin errores ocultos | Superado (18/18 en el original; salida sin errores ni advertencias) |
| 4 | Correcciones del Paso 1 | **Parcial**, ver §6 |
| 5 | Borradores sin consumir códigos | Superado |
| 6 | Archivado sin reutilizar códigos | Superado |
| 7 | Eventos históricos conservados | Superado |
| 8 | Referencias entre entidades | Superado tras corregir el defecto 2 |
| 9 | Recuperación, guardado fallido, datos corruptos | Superado tras corregir el defecto 3 |
| 10 | Sin localStorage ni interfaz | Superado (verificado por búsqueda y por prueba estática) |

## 6. Aspectos no comprobados o con límites

- **Correcciones del Paso 1:** `INFORME_CORRECCIONES.md` es solo un puntero histórico y no enumera las correcciones, así que no pude contrastarlas una a una. Verifiqué los comportamientos que el código y las pruebas atribuyen a esa etapa (compatibilidad bicicleta/rodado, precios y redondeo, fechas, domingos, numeración, idempotencia y conflicto de revisión), todos superados. Si dispones de la lista original, puedo contrastarla.
- **Node 18:** el README declara Node 18+, pero solo se ejecutó en Node 22.23.5.
- **Trazabilidad de archivado en datos migrados:** `validateState` no exige que un pedido `Archivado` tenga evento de archivado, porque las copias v1 migradas no tienen eventos. No se cambió.
- **Alias de objetos:** las funciones devuelven (`draft`, `proposal`) los mismos objetos que contiene el nuevo estado; el modelo asume inmutabilidad por convención. No se cambió.
- **Servicios múltiples por pedido:** sigue sin existir tarifa de combinación definida (decisión funcional pendiente, no inventada).
- `STORAGE_KEY` sigue exportada en `src/model.js` como constante de nombre; no se usa para ningún acceso a almacenamiento.

## 7. Conclusión

Con los 3 defectos corregidos, `npm test` y `node verify.js` pasan 30/30 y todos los puntos verificables quedan superados. **El Paso 2 se puede dar por cerrado en cuanto a lo comprobado aquí; la única salvedad es el punto 4 (lista original de correcciones del Paso 1 no disponible) y la ausencia de prueba en Node 18.**
