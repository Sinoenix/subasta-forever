#!/usr/bin/env bash
# Trae o guarda las lecturas en la rama "datos", que tiene siempre un solo commit para no engordar.
set -euo pipefail
if [ "$1" = traer ]; then
  # Si la rama existe pero no se puede bajar, corta: nunca arrancar de cero encima del historial.
  ramas=$(git ls-remote --heads "$URL" datos)
  if [ -n "$ramas" ]; then git clone -q --depth 1 --branch datos "$URL" datos
  else git init -q -b datos datos && git -C datos remote add origin "$URL"; fi
  exit 0
fi
cd datos
git config user.name "subasta-forever-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
viejo=$(git rev-parse -q --verify HEAD || true)
git add -A
git diff --cached --quiet 2>/dev/null && [ -n "$viejo" ] && { echo "Nada nuevo"; exit 0; }
nuevo=$(git commit-tree "$(git write-tree)" -m "lectura $(date -u +%Y-%m-%dT%H:%MZ)")
git push -q --force-with-lease="refs/heads/datos:$viejo" origin "$nuevo:refs/heads/datos"
