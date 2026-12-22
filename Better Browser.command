#!/bin/bash
# Double-click to run Better Browser on a Mac: the built app if there is one, else from source.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
app="out/Better Browser 0.4.0/Better Browser.app"
[ -d "$app" ] && exec open "$app"
if [ ! -x node_modules/.bin/electron ]; then
  echo "Not set up yet. In Terminal, run ./setup.sh in this folder first."
  read -r -p "Press Return to close."
  exit 1
fi
nohup node_modules/.bin/electron . >/dev/null 2>&1 &
