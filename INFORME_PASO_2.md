# Informe de entrega — Paso 2

## Alcance implementado

1. **Bicicletas y rodados:** pruebas exhaustivas de cada tipo contra todos los rodados permitidos y candidatos no permitidos.
2. **Servicios y cálculos:** pruebas de los cinco precios base, todos los servicios con/sin frenos hidráulicos, suplemento, mínimos, máximos y redondeo.
3. **Fechas:** formato y calendario real, bisiestos, pasado, hoy, domingos, cambio de mes/año y fechas imposibles.
4. **Numeración y archivado:** secuencia correlativa; archivar mantiene el código y no lo libera para reutilización.
5. **Borradores:** crear, modificar y revisar sin generar pedidos ni consumir códigos P.
6. **Propuestas y eventos:** crear y actualizar propuestas; los eventos anteriores permanecen inalterados y se añaden nuevos eventos para cada cambio.
7. **Persistencia fallida:** contrato con funciones `save`/`load` inyectadas; pruebas de guardado correcto, fallo con recuperación de la última copia y fallo de recuperación/copia corrupta. No hay adaptador localStorage.
8. **Migraciones:** pruebas de JSON corrupto, IDs duplicados, referencias inexistentes, datos incompletos y migración de registros legacy válidos.

## Archivos modificados

- `src/model.js`
- `src/commands.js`
- `tests/rules.test.js`
- `tests/commands.test.js`
- `tests/persistence.test.js` (nuevo)
- `README.md`
- `verify.js`

## Archivos añadidos

- `src/persistence-contract.js`
- `tests/persistence.test.js`
- `INFORME_PASO_2.md`

## Pruebas ejecutadas

Entorno: Node.js v22.16.0.

- `npm test`: 18 pruebas aprobadas en la entrega original; **la suite vigente tiene 30 (ver `INFORME_REVISION_PASO_2.md`)**.
- `node verify.js`: ejecuta la suite completa de pruebas mediante `node:test`.

## Decisión funcional pendiente

El dominio recibido define precios para servicios individuales y un suplemento de $10.000 únicamente para Puesta a punto con frenos hidráulicos. No define cómo combinar dos o más servicios en un mismo pedido (sumatoria, descuento, prioridad o incompatibilidades). No he inventado esa política: las pruebas verifican los servicios individuales y confirman que el estimador actual no acepta una lista de servicios como si tuviera una tarifa combinada.

No se ha desarrollado interfaz gráfica, adaptador real de localStorage ni integración externa.
