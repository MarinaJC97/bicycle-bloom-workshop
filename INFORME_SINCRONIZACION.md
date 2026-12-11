# Sincronización con GitHub — estado del commit

## Actualización verificada — 11 de diciembre de 2026

Este apartado reemplaza el estado de bloqueo descrito en el informe histórico de abajo.

- Repositorio existente: `MarinaJC97/partners-kodarvia.com`, rama `main`.
- Entrega completa: commit `97b1a30f1a5aa6142642d312f00b0276fc544d8f`.
- Padre: `5d98854a203e74333411adc8b3d7e526779e0009`; se conserva el historial previo.
- Actualización de main sin fuerza; verificada por lectura posterior de la referencia.
- 100 archivos locales comparados por hash con el árbol remoto: todos coinciden.
- Ningún archivo anterior eliminado, incluidos ZIP, bundle y subcarpeta histórica.
- Núcleo, reglas, comandos, modelos, migraciones, almacenamiento y sus pruebas coinciden con los archivos originales del remoto.
- Se utilizó la conexión autorizada «MarinaJC97's GitHub API»; no se creó otro repositorio ni se modificó la configuración de Git sync de Lovable.

### Correcciones entregadas

- Nombres, importes y unidades visibles del catálogo; horarios informativos.
- Confirmación con estado, bicicleta, servicio, frenos, descripción, fecha, código y rango, leídos del pedido persistido.
- Aclaración de demostración local, sin envío al taller; aviso de privacidad sin afectar la prueba de arquitectura.
- README completo con Node 24.23.0, instalación, desarrollo, pruebas, compilación, estructura, persistencia, semilla y URL.
- Prueba adicional de confirmación real en los tres tamaños, sin reducir cobertura existente.

Archivos de presentación afectados: `src/ui/react/WorkshopApp.jsx`, `src/ui/react/serviceLabels.js` y `src/ui/react/components/{RequestForm,ReviewStep,ConfirmationStep,RequestsPanel,PrivacyNotice}.jsx`. Documentación: `README.md`, `AGENTS.md`, `roadmap.md` y este informe. Prueba nueva: `e2e/delivery.spec.mjs`.

### Verificación

- Núcleo: **80/80**, 0 fallos.
- Interfaz: **7/7**, 0 fallos.
- Recorridos completos: **21/21**, 0 fallos, móvil 390, tablet 768 y escritorio 1365.
- Compilación automática de Lovable: **build OK**.
- Revisión visual adicional: confirmación correcta con $48.000 a $67.000, sin desbordamiento horizontal ni errores de ejecución en los tres tamaños.
- Ya cumplidos por el núcleo: rodados, fechas, cálculo, revisión y retorno, idempotencia, persistencia, errores de guardado, conflictos, migraciones, semilla, propuestas, actores y conservación de precios/eventos históricos.

Límite conservado: el núcleo no implementa un comando de ajuste de pedidos históricos (lo documenta README.kromos.md); no se inventó ni se modificó esa lógica. El sitio publicado existente no se actualizó mediante esta entrega: guardar en GitHub no equivale a publicar la nueva versión de Lovable.

---

## Resumen

El proyecto está **commiteado localmente** en `/home/ubuntu/project/taller-bicis-core`,
pero **no se ha publicado** porque este workspace no tiene credenciales de GitHub.

| Dato | Valor |
|---|---|
| Commit | el más reciente de `main` (`git log -1 --format=%H`) |
| Rama local | `main` |
| Archivos versionados | 67 |
| Remoto configurado | ninguno |
| Push | **no ejecutado** (sin autorización) |

## Qué se comprobó antes de commitear

| Grupo | Comando | Resultado |
|---|---|---|
| Núcleo | `npm test` | 80/80 |
| Interfaz | `npm run test:ui` | 6/6 |
| E2E | `npm run test:e2e` | 18/18 |
| Build | `npm run build` | OK |

## Qué queda fuera del repositorio

`.gitignore` excluye `node_modules/` (112 MB), `dist/`, `test-results/`,
`playwright-report/`, `coverage/`, `.vite/`, `.cache/`, `.env*` y logs.

Verificado: 0 archivos de `node_modules` y 0 de `dist` en el índice.
El `.git` local pesa 1.4 MB.

## Qué falta para publicar

1. **Repositorio destino**: `https://github.com/MarinaJC97/partners-kodarvia.com`
   (rama `main`). Ya quedó configurado como `origin`.
   Es un repositorio **privado**: la API pública devuelve 404, la cuenta
   `MarinaJC97` no expone repositorios públicos y Git responde
   `could not read Username for 'https://github.com'`, que es lo que pide al no
   tener credenciales.
2. **Autorización de escritura**: token con permiso `repo`/`contents:write`, o clave SSH
   con acceso al repositorio.
3. **Rama de destino**, si no es `main`.

Sin esos tres datos no se puede hacer `git push`. No se creó ningún repositorio nuevo
ni se sustituyó el proyecto por una versión anterior.

## Cómo publicarlo una vez haya acceso

El remoto ya está configurado y existe `publicar.sh`, que hace el trabajo sin
riesgo de sobrescribir:

```bash
export GITHUB_TOKEN=<token con permiso Contents: read/write sobre ese repo>
./publicar.sh
```

Qué hace el script, en orden:

1. Configura `origin` con la URL del repositorio.
2. Lee la rama `main` del remoto.
3. Si hay historia distinta, la integra con un merge de historias no relacionadas.
   Los dos conflictos esperables (`README.md` y `.gitignore`, porque existen en
   ambos lados) se resuelven **conservando los dos textos**: el README del remoto
   se anexa bajo un apartado propio y los `.gitignore` se unen.
4. Ante cualquier otro conflicto, aborta sin publicar y deja el proyecto intacto.
5. Hace push con `HEAD:main`. Nunca usa `--force`.

Se probó contra un remoto de prueba que imita el repositorio real (README y
`.gitignore` iniciales):

| Caso | Resultado |
|---|---|
| Remoto con historia previa | Merge limpio, push aceptado, README del remoto preservado |
| Segunda y tercera ejecución | Sin cambios; mismo commit (idempotente) |
| `node_modules` / `dist` publicados | 0 archivos |

Sin token, el script se detiene con un mensaje claro y no toca nada.

## Autorización necesaria (exacta)

Un **token de acceso personal de GitHub** (fine-grained) con:

- **Repository access**: solo `MarinaJC97/partners-kodarvia.com`
- **Permissions**: `Contents: Read and write`
- (opcional, solo si el repo lo exige) `Metadata: Read`

Alternativa: una **clave SSH** con acceso de escritura a ese repositorio.

En ambos casos el valor debe quedar disponible como variable de entorno
`GITHUB_TOKEN` en el workspace (o como clave SSH en `~/.ssh`). No hace falta
pegarlo en el chat ni en ningún archivo del proyecto.

## Simulación del push (sin red ni credenciales)

Se comprobó el comportamiento real de Git en este workspace con un remoto local de prueba:

| Escenario | Resultado |
|---|---|
| Remoto vacío | Push aceptado; el remoto queda con el commit de `main` y los 67 archivos |
| Remoto con historia previa | Push **rechazado** (`fetch first`); la historia del remoto queda intacta |

Es decir: el comando de publicación no sobrescribe trabajo ajeno, y si el repositorio
KODARVIA ya tuviera contenido habría que integrar antes de subir.

## Publicar desde tu computadora (recomendado)

Es la vía más directa, porque el repositorio es privado y este workspace no tiene
credenciales de GitHub. Descargá `taller-bicis-core.bundle` y ejecutá:

```bash
git clone taller-bicis-core.bundle taller-bicis-core
cd taller-bicis-core
git remote add origin https://github.com/MarinaJC97/partners-kodarvia.com.git
git fetch origin
```

Si `origin/main` ya tiene contenido, integra antes de subir (sin `--force`):

```bash
git merge --allow-unrelated-histories origin/main
# Resolvé README.md y .gitignore conservando ambos lados
git add . && git commit -m "merge: integrar historia existente de KODARVIA"
git push -u origin main
```

Si el repositorio está vacío, `git push -u origin main` alcanza.

También podés subir el contenido con la interfaz web de GitHub usando
`taller-bicis-core-sincronizado.zip`, aunque así se pierde el historial de commits.

## Respaldo

`taller-bicis-core.bundle` (en la raíz del workspace) contiene el commit completo con su
historial. Se restaura con:

```bash
git clone taller-bicis-core.bundle taller-bicis-core
```
