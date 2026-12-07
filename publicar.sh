#!/usr/bin/env bash
# Publica el proyecto Taller de Bicicletas en el repositorio KODARVIA.
#
# Garantías:
#  - Nunca usa `push --force`: si el remoto tiene historia distinta, la integra.
#  - Nunca borra contenido del remoto: los conflictos conocidos (README.md y
#    .gitignore, que existen en ambos lados) se resuelven conservando ambas
#    versiones. Ante cualquier otro conflicto aborta sin publicar.
#  - Si ya está al día, no hace nada.
#
# Uso:
#   GITHUB_TOKEN=<token con permiso de escritura> ./publicar.sh
#
# El token se lee del entorno; nunca se escribe en un archivo del proyecto.
set -euo pipefail

REPO_URL="https://github.com/MarinaJC97/partners-kodarvia.com.git"
BRANCH="main"
TOKEN_VAR="${TOKEN_VAR:-GITHUB_TOKEN}"

cd "$(dirname "$0")"

if [ -z "${!TOKEN_VAR:-}" ]; then
  echo "ERROR: falta la variable $TOKEN_VAR con un token de escritura." >&2
  echo "Exportala en el entorno y volvé a ejecutar. No hace falta pegarla en ningún archivo." >&2
  exit 1
fi
TOKEN="${!TOKEN_VAR}"
AUTH_URL="https://x-access-token:${TOKEN}@github.com/MarinaJC97/partners-kodarvia.com.git"

echo "== 1/5 Remoto =="
git remote remove origin 2>/dev/null || true
git remote add origin "$REPO_URL"
echo "   $REPO_URL  (rama $BRANCH)"

echo "== 2/5 Leer estado del remoto =="
if ! git fetch --quiet "$AUTH_URL" "$BRANCH" 2>/dev/null; then
  echo "   La rama $BRANCH no existe todavía: será el primer push."
  REMOTE_HEAD=""
else
  REMOTE_HEAD="$(git rev-parse FETCH_HEAD)"
  echo "   remoto: $REMOTE_HEAD"
  echo "   local : $(git rev-parse HEAD)"
fi

if [ -n "$REMOTE_HEAD" ]; then
  if git merge-base --is-ancestor "$REMOTE_HEAD" HEAD 2>/dev/null; then
    echo "   El local ya contiene al remoto: no hay nada que integrar."
  else
    echo "== 3/5 Integrando la historia del remoto (sin sobrescribir) =="
    git branch -f remote-tmp "$REMOTE_HEAD"
    set +e
    git merge --no-edit --allow-unrelated-histories \
      -m "merge: integrar historia existente de KODARVIA" remote-tmp >/dev/null 2>&1
    MERGE_STATUS=$?
    set -e

    if [ $MERGE_STATUS -ne 0 ]; then
      CONFLICTS="$(git diff --name-only --diff-filter=U)"
      UNKNOWN="$(printf '%s\n' "$CONFLICTS" | grep -vE '^(README\.md|\.gitignore)$' || true)"
      if [ -n "$UNKNOWN" ]; then
        echo "   Conflictos no automáticos:"
        printf '%s\n' "$UNKNOWN" | sed 's/^/   - /'
        git merge --abort
        echo "   Merge abortado. No se publicó nada y el proyecto quedó intacto." >&2
        exit 2
      fi

      # README: se conserva el del proyecto y se anexa el del remoto, sin perder texto.
      if printf '%s\n' "$CONFLICTS" | grep -qx "README.md"; then
        git show ":2:README.md" > /tmp/_ours_readme.md
        git show ":3:README.md" > /tmp/_theirs_readme.md
        { cat /tmp/_ours_readme.md; printf '\n\n---\n\n## Contenido previo del repositorio\n\n'; cat /tmp/_theirs_readme.md; } > README.md
        git add README.md
        echo "   README.md: se conservaron ambos textos."
      fi

      # .gitignore: unión de reglas.
      if printf '%s\n' "$CONFLICTS" | grep -qx ".gitignore"; then
        { git show ":2:.gitignore"; git show ":3:.gitignore"; } | sed '/^$/d' | sort -u > .gitignore
        git add .gitignore
        echo "   .gitignore: se unieron las reglas de ambos lados."
      fi

      git commit -q --no-edit -m "merge: integrar historia existente de KODARVIA"
      echo "   Integración completada sin perder contenido."
    else
      echo "   Integración limpia."
    fi
  fi
fi

echo "== 4/5 Push a $BRANCH =="
git push "$AUTH_URL" "HEAD:refs/heads/${BRANCH}"

echo "== 5/5 Publicado =="
echo "   url    : https://github.com/MarinaJC97/partners-kodarvia.com"
echo "   rama   : $BRANCH"
echo "   commit : $(git rev-parse HEAD)"
