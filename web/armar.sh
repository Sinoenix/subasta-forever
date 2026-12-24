#!/bin/sh
# Junta las fuentes de web/app en web/app.js y web/estilo.css, para que anden también en celulares con navegadores de hace unos años.
# Hay que correrlo después de tocar web/app y subir también lo que genera.
cd "$(dirname "$0")" || exit 1
ES=${ESBUILD:-"npx --yes esbuild@0.25.12"}
$ES app/app.js --bundle --minify --format=iife --charset=utf8 --target=es2019,chrome80,safari14,firefox78 --legal-comments=none --outfile=app.js --log-level=warning &&
$ES app/estilo.css --minify --charset=utf8 --target=chrome80,safari14,firefox78 --outfile=estilo.css --log-level=warning
