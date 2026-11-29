#!/bin/sh
# Paso "Ignored Build Step" de Vercel para la web (vercel.json, ignoreCommand).
# Corre en apps/web. Sale con 0 para saltar el despliegue y con 1 para construir.
# Cada despliegue guarda su copia del código de servidor (Function Storage del
# plan gratis): un push que solo cambia documentación (README, docs, medios del
# README, el prototipo de diseño o la configuración de Claude Code) no despliega.
# Cualquier otro archivo, o no tener un commit anterior para comparar, construye.
base="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
git cat-file -e "$base^{commit}" 2>/dev/null || exit 1
changed=$(git diff --name-only "$base" HEAD) || exit 1
[ -n "$changed" ] || exit 1
# Rutas desde la raíz del repositorio que la web no usa al construir.
others=$(printf '%s\n' "$changed" | grep -vE '^(README\.md|docs/|scripts/readme/|design/|\.claude/)')
if [ -z "$others" ]; then
  echo "Solo documentación: se salta el despliegue de la web."
  exit 0
fi
echo "Hay cambios para la web: se construye."
exit 1
