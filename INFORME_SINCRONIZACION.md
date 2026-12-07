# Sincronización con GitHub — estado del commit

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
