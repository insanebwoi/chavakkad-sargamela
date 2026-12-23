#!/bin/sh
# Draws the block numerals with a see-through background: sh ideas/blocks/render.sh [1 2 3 A B C]
cd "$(dirname "$0")"; tmp=$(mktemp -d)
python3 -m http.server 4197 --bind 127.0.0.1 >/dev/null 2>&1 & srv=$!; trap 'kill $srv' EXIT; sleep 1
for r in ${@:-1 2 3 A B C}; do
  "${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}" --headless=new --hide-scrollbars --use-angle=metal --default-background-color=00000000 --user-data-dir="$tmp" \
    --window-size=1500,1950 --virtual-time-budget=8000 --screenshot="$PWD/block-$r.png" "http://127.0.0.1:4197/index.html?r=$r" 2>/dev/null
done
