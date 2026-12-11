<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Kromos Bicicletas (integración del bundle taller-bicis-core)
- The domain core (src/*.js, src/ui/copy.js) and tests/ are copied verbatim from the bundle; never edit them — they are the business source of truth.
- Visual changes live only in src/ui/react/; the user restricted design work to that folder.
- src/routes/index.tsx mounts WorkshopApp only in the browser (ClientOnly + lazy) because the store reads localStorage on first render.
- src/app.css is the stylesheet entry (fonts + src/ui/react/styles.css); the template src/styles.css is not loaded.
- Template shadcn components, hooks and src/test were removed/moved so the core's architecture test (which scans src/) stays meaningful.
- Tests: `node --test tests/*.test.js` (core), `vitest run` (tests/ui), `playwright test` (e2e on :8080). @playwright/test is pinned to the sandbox's preinstalled browser version.
- AGENTS.kromos.md and README.kromos.md hold the original repo's docs.
- Lovable platform helpers (error capture, error page, server entry) live in platform/; src/server.ts only re-exports platform/server-entry.ts. Why: the core architecture test scans all of src/ and must stay unmodified.
- Presentation labels and informative hours stay in src/ui/react/serviceLabels.js; preserve domain service values so visual copy cannot change calculations or filters.
- Confirmation details read the persisted request by confirmation.requestId, because the domain clears the draft after successful confirmation.
