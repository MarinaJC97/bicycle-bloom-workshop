# Kromos Bicicletas

Landing y aplicación de demostración para pedir presupuesto de service de bicicletas. Sin cuentas de usuario, sin backend, sin pagos, sin envíos al taller ni reservas reales: las solicitudes se guardan únicamente en el navegador.

**Tecnologías:** React 19, Vite 8, Tailwind CSS 4 y TanStack Start. La interfaz conserva Barlow Condensed y Source Sans 3.

**URL publicada:** https://bicycle-bloom-workshop.lovable.app

## Requisitos

- **Node.js 24.23.0** fue la versión utilizada en la verificación anterior; no está fijada mediante `engines` en `package.json`.
- npm 10+ o bun 1.x.

## Comandos

| Acción | Comando |
|---|---|
| Instalar | `npm install` |
| Iniciar (desarrollo, http://localhost:8080) | `npm run dev` |
| Pruebas del núcleo | `npm test` |
| Pruebas de interfaz | `npm run test:ui` |
| Recorrido completo (Playwright, móvil/tablet/escritorio) | `npm run test:e2e` |
| Todas las pruebas | `npm run test:all` |
| Compilar | `npm run build` |
| Verificar compatibilidad del núcleo | `npm run verify` |

Para el recorrido completo hace falta un Chromium instalado (`npx playwright install chromium`).

## Mapa de carpetas

```text
src/
  rules.js, model.js, commands.js        núcleo: reglas, modelo v3, comandos y eventos
  request-flow.js                        formulario → revisión → confirmación
  store.js, storage.js, migrations.js    persistencia local y migraciones v1 → v2 → v3
  persistence-contract.js, queries.js    contrato de guardado, filtros, resúmenes, exportación
  seed.js                                datos iniciales de demostración
  ui/copy.js                             formatos y textos compartidos
  ui/react/                              interfaz React + Tailwind (único lugar de cambios visuales)
  routes/                                página de TanStack Start que monta la interfaz
platform/                                ayudas de Lovable (captura de errores, servidor)
tests/                                   pruebas del núcleo (node:test) y de interfaz (vitest)
e2e/                                     recorridos en navegador real (Playwright)
public/                                  archivos públicos del sitio
README.kromos.md, AGENTS.kromos.md       documentación original del repositorio
```

## Qué hace la demostración

- Tipos y rodados: Montaña (26, 27.5, 29), Urbana (26, 28, 700c), Ruta y Gravel (700c fijo). Al cambiar de tipo se borra el rodado incompatible.
- Catálogo: Armado de bicicleta nueva $45.000 · Puesta a punto completa $38.000 · Mantenimiento básico $22.000 · Centrado de rueda $12.000 por rueda · Purgado hidráulico $18.000 por freno.
- Presupuesto: mínimo = tarifa base (+ $10.000 en puesta a punto con frenos hidráulicos); máximo = mínimo × 1,4 redondeado al millar. Ejemplo: puesta a punto con frenos hidráulicos, $48.000 a $67.000.
- Fecha: posterior a hoy y nunca domingo. Horarios informativos: lunes a viernes de 9 a 20 h y sábados de 9 a 13 h.
- Flujo formulario → revisión → confirmación. Revisión obligatoria antes de confirmar; se puede volver sin perder datos. La confirmación muestra el código correlativo `P-####`, los datos, el estado de demostración «Recibido» y el rango orientativo. Este estado no significa que el taller recibió los datos. El precio definitivo lo determina el taller al revisar la bicicleta.
- Panel con filtros, indicadores y resumen calculados sobre lo guardado.

## Persistencia local y límites

- Un único valor en `localStorage`, clave `taller-bicis-demo`, con `schemaVersion`.
- Cada operación se valida, se guarda y se relee antes de aceptarse. Si el guardado falla, no hay confirmación ni avanza la numeración, y reintentar no duplica.
- Detecta cambios desde otra pestaña (conflicto de revisión).
- Datos dañados o de versión desconocida: no se tocan, se guarda una copia de diagnóstico y se bloquean los guardados; no se reinicia la semilla sola.
- Límites: los datos viven solo en ese navegador y dispositivo. El taller no los recibe, no se sincronizan entre equipos y se pierden si se borran los datos del sitio.

Las migraciones convierten los datos de las versiones 1 → 2 → 3, sin sustituir el núcleo. Ante un bloqueo por datos dañados, se puede elegir explícitamente «Empezar de cero», conservando la copia de diagnóstico.

**Limitación conocida:** no existe un comando implementado para aplicar correcciones históricas a pedidos ya creados. Esta revisión no lo añade.

## Semilla

- Pedidos `P-0001` a `P-0005`; el próximo código es `P-0006`. Revisión inicial 6.
- 6 comandos: 5 aplicados con su evento y 1 rechazado (Ruta con rodado 29) sin evento de dominio.
- 2 propuestas (una pendiente y una rechazada) y 2 actores sintéticos.
- Se carga una sola vez, como estado ya aplicado; no vuelve a ejecutar comandos.

**Reiniciar la semilla:** en el navegador, herramientas de desarrollo → Application → Local Storage → borrar la clave `taller-bicis-demo` (o ejecutar `localStorage.removeItem("taller-bicis-demo")` en la consola) y recargar.

## Privacidad

No se piden datos personales ni se usan cookies o seguimiento. Detalle en la sección «Privacidad y datos» de la app.
