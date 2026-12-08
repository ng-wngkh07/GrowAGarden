#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ "${1:-}" == "--foreground" || "${1:-}" == "-f" ]]; then
  exec "$PROJECT_DIR/scripts/garden.sh" fg
fi
exec "$PROJECT_DIR/scripts/garden.sh" start
