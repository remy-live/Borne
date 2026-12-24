#!/bin/bash
# Double-clic sur le Mac : installe ce qu'il faut la première fois, puis lance la borne en plein écran.
cd "$(dirname "$0")" || exit 1
if ! command -v npm > /dev/null; then
  echo "Il manque Node.js. Installe-le depuis https://nodejs.org puis relance."
  read -r -p "Appuie sur Entrée pour fermer."
  exit 1
fi
[ -d node_modules ] || npm install --omit=dev --no-audit --no-fund || exit 1
npm run kiosque
