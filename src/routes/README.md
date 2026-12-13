# Rutas de Kromos Bicicletas

La única página de contenido actual es `/`, definida en `src/routes/index.tsx`. Monta `WorkshopApp` desde `src/ui/react/WorkshopApp.jsx` mediante carga diferida, `ClientOnly` y `Suspense`: la aplicación se inicia únicamente en el navegador porque utiliza almacenamiento local. El mensaje sin JavaScript explica que es necesario activarlo para solicitar un presupuesto.

`src/routes/__root.tsx` define el marco compartido, los estilos, los metadatos generales, el proveedor de consultas y los mensajes de página no encontrada y error. Conservá `<Outlet />`, que muestra la página hija, y los elementos de documento de TanStack Start.

Para añadir una página, creá su archivo `.tsx` en `src/routes/` con `createFileRoute`, su contenido y sus propios metadatos. El nombre del archivo define la dirección; no agregues enlaces a páginas inexistentes. Los marcos de rutas deben renderizar `<Outlet />`. No añadas otro archivo que reclame `/`.

`src/routeTree.gen.ts` se genera automáticamente: no lo edites a mano. No existen carpetas `src/rutas`, `plataforma`, `pruebas` ni `público`: los nombres reales son `src/routes`, `platform`, `tests` y `public`.
