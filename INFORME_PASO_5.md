# Informe — Paso 5: pruebas, identidad visual y cierre de fase

## 1. Corrección de la prueba de interfaz
El fallo no era de temporización del guardado, sino de consulta: `P-0006` aparece dos veces
(tarjeta de confirmación y panel de solicitudes), así que `getByText` encontraba múltiples nodos.
Se corrigió la prueba (no la app) acotando la búsqueda a la sección de confirmación y esperando el
resultado real con `findByRole` / `findByRole` sobre el botón final. No se modificó el comportamiento
de producción.

**Resultado: 6/6 pruebas de interfaz en verde** (`npm run test:ui`).

## 2. Playwright actualizado a la app React
- `playwright.config.mjs`: tres proyectos reales (móvil 390, tablet 768, escritorio 1365), servidor Vite
  propio en el puerto 3100, sin mocks del flujo.
- `e2e/app.spec.mjs`: seis recorridos que atraviesan la interfaz real, el núcleo y `localStorage`:
  1. Crear solicitud completa → revisión → volver → modificar → confirmar → persistencia y correlativo.
  2. Validaciones visibles: mensajes, `aria-invalid`, foco en el primer error, rodado incompatible, fecha pasada.
  3. Los seis filtros del panel (texto, estado, tipo, servicio, desde, hasta) más combinación y limpieza.
  4. Recuperación ante cuota excedida: aviso, sin confirmación falsa, reintento sin duplicar ni consumir código.
  5. Datos corruptos: original intacto, copia de diagnóstico, reinicio explícito.
  6. Ausencia de desbordamiento horizontal.
- La suite antigua `e2e/run-e2e.mjs` se conserva como referencia de la vista heredada, pero ya no es la
  suite oficial (`npm run test:e2e` ejecuta la nueva).

**Resultado: 18/18 E2E** (6 recorridos × 3 viewports).

## 3. Identidad visual
- Paleta oficial en `src/ui/react/styles.css` como variables CSS y tokens de Tailwind:
  negro `#1C1C1C`, amarillo `#F5C518`, gris `#E6E8EA`, azul `#3D6B8C`, rojo `#C0392B`, blanco `#FFFFFF`.
- Se eliminaron los colores fuera de paleta que había en la primera pasada
  (`#ffd52e`, `#e3b40f`, `#dcdde0`, `#fff3cd`); ahora son derivados de los oficiales con opacidad.
- Tipografías reales empaquetadas: Barlow Condensed (títulos) y Source Sans 3 (texto), vía `@fontsource`.

## 4. Responsive
Capturas en `docs/capturas/` para 390, 768 y 1365 px en formulario, revisión y confirmación.
Sin scroll horizontal en ninguno de los tres anchos; en móvil el panel pasa de tabla a tarjetas.

## 5. Verificación final ejecutada
| Grupo | Comando | Resultado |
|---|---|---|
| Núcleo | `npm test` | 80/80 PASS |
| Interfaz | `npm run test:ui` | 6/6 PASS |
| E2E | `npm run test:e2e` | 18/18 PASS |
| Build | `npm run build` | OK |
| Preview | `http://127.0.0.1:3000` | HTTP 200 |

## 6. Incidencias pendientes
- Chromium requiere `npx playwright install-deps chromium` en un entorno nuevo.
- `serve.js` quedó como servidor de la vista heredada (`npm run legacy`); la app principal se sirve con Vite.
- No se añadieron inventario, cierres, recursos ni pagos: el briefing no los define.

## 7. Continuar con Lovable
1. Subir el proyecto a GitHub (el ZIP ya incluye `package.json`, lockfile y configuración de Vite/Tailwind).
2. Importar el repositorio en Lovable y verificar que use `npm run dev` y `npm run build`.
3. Mantener `src/rules.js`, `src/model.js`, `src/commands.js`, `src/store.js` y `src/request-flow.js` como
   fuente de verdad; Lovable debe editar solo `src/ui/react/`.
4. Al cambiar la interfaz, correr `npm run test:all` antes de publicar.
5. Configurar las variables de entorno del hosting si más adelante se agrega backend; hoy la app no las necesita.
