#!/bin/sh
# Paso "Ignored Build Step" de Vercel para la API (vercel.json, ignoreCommand).
# Corre en apps/api. Sale con 0 para saltar el despliegue y con 1 para construir.
# Cada despliegue guarda su copia del código de servidor (Function Storage del
# plan gratis): si un push solo cambia la web, la API no se vuelve a desplegar.
# Si no hay commit anterior para comparar (primer despliegue, historial corto),
# se construye por las dudas.
base="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
git cat-file -e "$base^{commit}" 2>/dev/null || exit 1
# Lo que cambia la API: su código, los contratos compartidos y las dependencias.
if git diff --quiet "$base" HEAD -- . ../../packages ../../package.json ../../pnpm-lock.yaml ../../pnpm-workspace.yaml; then
  echo "Sin cambios para la API: se salta el despliegue."
  exit 0
fi
echo "Hay cambios para la API: se construye."
exit 1
