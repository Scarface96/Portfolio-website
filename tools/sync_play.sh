#!/bin/sh
# Copies the three playable projects into play/, so the portfolio can run them on the page.
# Run it from the repository root after changing one of them, with the project folders beside this one:
#   sh tools/sync_play.sh ..
set -e
from="${1:-..}"
for name in fifty-hertz rondo-machine isle-survey; do
  mkdir -p "play/$name"
  cp -R "$from/$name/docs/css" "$from/$name/docs/js" "play/$name/"
  # The copy points search engines to the project's own site.
  sed "s#<meta name=\"viewport\"#<link rel=\"canonical\" href=\"https://scarface96.github.io/$name/\">\n&#" \
    "$from/$name/docs/index.html" > "play/$name/index.html"
done
