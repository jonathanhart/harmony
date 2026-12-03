#!/bin/zsh
# Build the native board daemon. Uses Xcode's toolchain directly (a swiftly toolchain on PATH
# can shadow it), and embeds Info.plist so macOS can show the Bluetooth permission prompt.
set -euo pipefail
cd "${0:A:h}"
env -u SWIFTLY_HOME_DIR -u SWIFTLY_BIN_DIR PATH=/usr/bin:/bin:/usr/sbin:/sbin \
  DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}" \
  xcrun --sdk macosx swiftc -O DropMixBoard.swift -o dropmix-board \
  -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker Info.plist
codesign -s - -f dropmix-board >/dev/null 2>&1
echo "built board/dropmix-board"
