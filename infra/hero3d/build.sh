#!/usr/bin/env bash
# Regera ../../hero3d.js (three@0.170.0 tree-shaken). Uso: bash infra/hero3d/build.sh
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; W="$(mktemp -d)"
cp "$D/hero3d.src.js" "$W/"; cd "$W"
npm init -y >/dev/null; npm i three@0.170.0 esbuild >/dev/null 2>&1
npx esbuild hero3d.src.js --bundle --minify --format=esm --target=es2020 --legal-comments=none --outfile="$D/../../hero3d.js"
gzip -9 -c "$D/../../hero3d.js" | wc -c
