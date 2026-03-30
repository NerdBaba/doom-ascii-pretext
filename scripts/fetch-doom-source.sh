#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/third_party/doom-ascii"
if [[ -d "$DEST/.git" ]]; then
  echo "doom-ascii already present at $DEST"
  exit 0
fi
mkdir -p "$(dirname "$DEST")"
git clone --depth 1 https://github.com/wojciech-graj/doom-ascii.git "$DEST"
echo "Cloned doom-ascii to $DEST"
