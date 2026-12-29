#!/bin/sh
# Constrói e joga nos dois modos ao mesmo tempo. Uso: sh tools/jogar.sh PASTA
npx tsc --noEmit && npx vite build 2>&1 | grep -iE "error|built in"; rm -f "$1"/[jt]-*.png
node tools/jogar.mjs "$1/t" toque > "$1/t.log" 2>&1 & node tools/jogar.mjs "$1/j" teclado > "$1/j.log" 2>&1 & wait; cat "$1/j.log" "$1/t.log"
