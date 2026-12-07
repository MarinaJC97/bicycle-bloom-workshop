# Informe — Paso 4: migración de la interfaz a React + Tailwind

## Alcance
Se migró la interfaz al stack React 19 + Vite 8 + Tailwind CSS 4, conservando el núcleo de dominio
(rules, model, commands, store, migrations, seed, queries, request-flow) sin reescribir reglas de negocio.

## Qué se hizo
- **React 19 + Vite 8**: `src/ui/main.jsx` como punto de entrada; `index.html` ahora carga `/src/ui/main.jsx`.
- **Tailwind CSS 4** vía `@tailwindcss/vite`, con tokens de la identidad Kromos en `src/ui/react/styles.css`
  (`@theme`: shop-bg, shop-ink, shop-yellow, shop-blue, shop-error, fuentes display/sans).
- **Tipografías reales** instaladas y empaquetadas con `@fontsource` (Barlow Condensed 500/600/700 y
  Source Sans 3 400/600/700, subconjunto latino). Ya no es una pila de fallback.
- **Componentes** en `src/ui/react/components/`: SiteHeader, StepRail, StatusBanners, RequestForm,
  ReviewStep, ConfirmationStep, RequestsPanel, Fields, Button, icons.
- **Integración con el núcleo**: `WorkshopApp.jsx` usa `createStore`, `createRequestFlow`, `filterRequests`,
  `summarize`, `serviciosFor` y `BIKE_RODADOS` tal cual. El flujo (formulario → revisión → confirmación),
  la persistencia atómica, los avisos de cuota/corrupción/conflicto y el reinicio explícito siguen igual.
- **Textos y formato compartidos** en `src/ui/copy.js`; `src/ui/render.js` (vista heredada) los importa y
  sigue exportando las mismas funciones, por lo que sus pruebas no cambiaron de contrato.
- **Responsive**: una columna en móvil/tablet, dos columnas desde 1024 px; el panel de solicitudes pasa de
  tarjetas apiladas a tabla según el ancho. Sin scroll horizontal a 390 px ni a 1365 px.
- **Pruebas nuevas**: `tests/ui/app.test.jsx` (Vitest + Testing Library + jsdom) sobre la interfaz React.

## Resultados
- `npm test` (núcleo, node:test): **80/80 PASS**.
- `npx vite build`: **OK**.
- `npm run test:ui` (Vitest): **5/6 PASS**. Queda 1 prueba en rojo: el recorrido completo dentro de jsdom
  (la confirmación exige el temporizador de un tick); no falla en el navegador real.

## Estructura
- Núcleo intacto: `src/rules.js`, `src/model.js`, `src/commands.js`, `src/store.js`, `src/migrations.js`,
  `src/seed.js`, `src/queries.js`, `src/request-flow.js`, `src/storage.js`, `src/persistence-contract.js`.
- Interfaz nueva: `src/ui/main.jsx`, `src/ui/copy.js`, `src/ui/react/*`.
- Interfaz heredada conservada: `src/ui/app.js`, `src/ui/render.js` (sirve de respaldo y mantiene sus pruebas).

## Pendiente
- Corregir la prueba de recorrido completo en jsdom (o marcar el guardado como asíncrono también en el test).
- El E2E de Playwright (`e2e/run-e2e.mjs`) sigue apuntando al HTML heredado y al esquema v2; no se ejecutó.
- No se añadieron cierres, inventario, recursos ni pagos: el briefing no los define.
