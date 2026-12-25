#!/bin/bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export HOMEBREW_NO_AUTO_UPDATE=1

if ! command -v node >/dev/null 2>&1; then
  brew install node
fi

if ! command -v pod >/dev/null 2>&1; then
  brew install cocoapods
fi

MOBILE_DIR="${CI_PRIMARY_REPOSITORY_PATH:-$(cd "$(dirname "$0")/../../.." && pwd)}/mobile"

cd "$MOBILE_DIR"
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund || npm install --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

python3 - "$MOBILE_DIR/node_modules/expo-modules-jsi/apple/Sources/ExpoModulesJSI/Runtime/Values/JavaScriptObject.swift" <<'PY'
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
if not path.exists():
    raise SystemExit(0)
text = path.read_text()
if "slotAddr" in text:
    raise SystemExit(0)
text = text.replace(
    "let slot = buffer.baseAddress!",
    "let slot = buffer.baseAddress!\n       let slotAddr = Int(bitPattern: slot)",
    1,
)
text = text.replace(
    "try encode(JavaScriptValue.Slot(slot), runtime)",
    "let ptr = UnsafeMutablePointer<facebook.jsi.Value>(bitPattern: slotAddr)!\n       try encode(JavaScriptValue.Slot(ptr), runtime)",
    1,
)
path.write_text(text)
PY

printf 'export NODE_BINARY="%s"\n' "$(command -v node)" > "$MOBILE_DIR/ios/.xcode.env.local"

cd "$MOBILE_DIR/ios"
pod install
