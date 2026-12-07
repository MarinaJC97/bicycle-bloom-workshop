# Notas del proyecto

## Estructura
- Raíz del repositorio Git: `taller-bicis-core/`. El workspace (`/home/ubuntu/project`) NO es el repo.
- Núcleo intocable: `src/rules.js`, `src/model.js`, `src/commands.js`, `src/store.js`,
  `src/migrations.js`, `src/seed.js`, `src/queries.js`, `src/request-flow.js`, `src/storage.js`.
- Solo `src/ui/react/` debe editarse en la siguiente fase (Lovable).

## Comandos
- `npm test` (núcleo, node:test) · `npm run test:ui` (Vitest) · `npm run test:e2e` (Playwright)
- `npm run test:all` corre las tres suites · `npm run build` · `npm run legacy` sirve la vista heredada.
- En un entorno nuevo: `npm ci && npx playwright install chromium && npx playwright install-deps chromium`.

## Decisiones
- E2E apunta a la app React en el puerto 3100 con `--bypass-lock` (Vite 8 rechaza un segundo servidor del mismo proyecto).
- Ningún test usa `addInitScript` para limpiar localStorage: cada test ya tiene contexto nuevo y borrarlo rompe recargas.
- Paleta en `src/ui/react/styles.css` como variables CSS; no se admiten colores fuera del briefing.
- `serve.js` + `legacy.html` conservan la interfaz heredada como respaldo.
