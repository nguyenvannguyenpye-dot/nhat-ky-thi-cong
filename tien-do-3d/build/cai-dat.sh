#!/bin/sh
# Dựng dist/TienDo3D-CaiDat.exe từ dist/win-unpacked (chạy sau electron-builder)
set -e
cd "$(dirname "$0")/.."
N=$(ls -d "${ELECTRON_BUILDER_CACHE:-$HOME/.cache/electron-builder}"/nsis-3*/*/ | head -1)
[ -f "$N/linux/makensis" ] || N=$(dirname "$(dirname "$(find "$HOME/.cache/electron-builder" -path '*linux/makensis' | head -1)")")
printf '\357\273\277' > dist/cai-dat.nsi; cat build/cai-dat.nsi >> dist/cai-dat.nsi
NSISDIR="$N" "$N/linux/makensis" -V2 -DVER="$(node -p "require('./package.json').version")" -DSRC="$PWD/dist/win-unpacked" -DICO="$PWD/build/icon.ico" -DOUT="$PWD/dist/TienDo3D-CaiDat.exe" dist/cai-dat.nsi
