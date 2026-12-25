#!/bin/bash
# Double-clic sur le Mac : lance la borne en plein écran.
cd "$(dirname "$0")" || exit 1
if ! command -v node > /dev/null; then
  echo "Il manque Node.js. Installe-le depuis https://nodejs.org puis relance."
  read -r -p "Appuie sur Entrée pour fermer."
  exit 1
fi
node serveur/index.js --kiosque
