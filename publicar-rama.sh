#!/usr/bin/env bash
# Añade a la rama «publicado» la versión que hay en la carpeta de trabajo. Cloudflare despliega esa rama.
# Solo lleva lo que se despliega, y cada publicación es un cambio más: nunca se reescribe.
set -euo pipefail
cd "$(dirname "$0")"
version=$1
git fetch -q origin +refs/heads/publicado:refs/remotes/origin/publicado 2>/dev/null || true
padre=$(git rev-parse -q --verify refs/remotes/origin/publicado || true)
indice=$(mktemp -d)/indice
GIT_INDEX_FILE=$indice git add app servidor wrangler.jsonc
arbol=$(GIT_INDEX_FILE=$indice git write-tree)
export GIT_AUTHOR_NAME="github-actions[bot]" GIT_AUTHOR_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
cambio=$(git commit-tree "$arbol" ${padre:+-p "$padre"} -m "Versión $version")
git push -q origin "$cambio:refs/heads/publicado"
echo "Rama «publicado»: $version ($cambio)"
