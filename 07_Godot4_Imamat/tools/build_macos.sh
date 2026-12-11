#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GODOT_BIN="${GODOT_BIN:-/Applications/Godot.app/Contents/MacOS/Godot}"
TEMPLATE_ZIP="$HOME/Library/Application Support/Godot/export_templates/4.8.stable/macos.zip"
OUT_DIR="$PROJECT_DIR/build/macos"
OUT_APP="$OUT_DIR/ImamatDivanKhana.app"

if [[ ! -x "$GODOT_BIN" ]]; then
  echo "ERROR: Godot binary not found at $GODOT_BIN" >&2
  exit 1
fi
if [[ ! -f "$TEMPLATE_ZIP" ]]; then
  echo "ERROR: macOS export template missing at $TEMPLATE_ZIP" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
rm -rf "$OUT_APP"

echo "Importing project resources before export..."
"$GODOT_BIN" --headless --path "$PROJECT_DIR" --import --quit >/dev/null

echo "Exporting macOS Universal .app bundle..."
"$GODOT_BIN" --headless --path "$PROJECT_DIR" --export-release "macOS" "$OUT_APP"

echo "Applying ad-hoc code signature..."
codesign --force --deep --sign - "$OUT_APP"

echo "BUILD_OK: $OUT_APP"
du -sh "$OUT_APP"
ls -la "$OUT_APP/Contents/MacOS/"
