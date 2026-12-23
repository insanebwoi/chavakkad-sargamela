#!/bin/sh
# Draws the 3D pictures of the five ideas: sh ideas/blocks/scenes.sh balloon-1500-1950 …  (name-width-height), result in $R (default 1)
cd "$(dirname "$0")"; tmp=$(mktemp -d); r=${R:-1}
python3 -m http.server 4197 --bind 127.0.0.1 >/dev/null 2>&1 & srv=$!; trap 'kill $srv' EXIT; sleep 1
for a in ${@:-balloon-1500-2000 podium-1700-1700 dome-2000-2000 mic-1700-2300}; do
  s=${a%%-*}; d=${a#*-}; w=${d%-*}; h=${d#*-}
  "${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}" --headless=new --hide-scrollbars --use-angle=metal --default-background-color=00000000 --user-data-dir="$tmp" \
    --window-size=$w,$h --virtual-time-budget=8000 --screenshot="$PWD/../five/$s-$r.png" "http://127.0.0.1:4197/scenes.html?s=$s&r=$r&w=$w&h=$h" 2>/dev/null
done
