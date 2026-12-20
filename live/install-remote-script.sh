#!/bin/zsh
# Copy the Harmony control surface into Live's User Library. Restart Live afterwards, then pick
# Preferences > Link MIDI > Control Surface "Harmony" with Input "DropMix".
set -euo pipefail
dest="$HOME/Music/Ableton/User Library/Remote Scripts/Harmony"
mkdir -p "$dest"
cp "${0:A:h}/remote-script/Harmony/"*.py "${0:A:h}/remote-script/Harmony/"*.json(N) "$dest/"
rm -f "$dest"/*.pyc(N)
echo "installed to $dest"
