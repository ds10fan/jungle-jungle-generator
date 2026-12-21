#!/bin/sh
# Run every check on index.html. From the project root: sh tools/check.sh
set -e
cd "$(dirname "$0")"
python3 extract.py
[ -f baseline.js ] || cp page.js baseline.js
node --check page.js
echo "== engine: 60 tapes scheduled on a mock audio graph"; node harness.js page.js 60 4 | tail -1
echo "== harmony and scales";                              node harmcheck.js page.js | tail -1
echo "== tunes, chord rounds, breaks";                     node tunecheck.js 600 | tail -1
echo "== form, B against A, levels, new melody";           node formcheck.js 600 | tail -1
echo "== the twelve part changes";                         node partcheck.js 200 | tail -1
if node -e "require('node-web-audio-api')" 2>/dev/null; then echo "== events never come alone (real offline audio graph)"; node junccheck.js | grep "^bars"; else echo "== junccheck skipped: run npm install in tools/ first"; fi
