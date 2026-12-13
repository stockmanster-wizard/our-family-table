#!/bin/bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

PORT=4848
URL="http://localhost:${PORT}"

echo "=============================================="
echo "   Our Family Table — Heirloom Cookbook"
echo "=============================================="
echo "Starting live Obsidian Cookbook server at ${URL}..."

# Ensure dependencies are installed if node_modules is missing
if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

# Open browser automatically once the server is listening
(
  for _ in $(seq 1 30); do
    if curl -s -o /dev/null "${URL}"; then
      open "${URL}"
      exit 0
    fi
    sleep 0.5
  done
  open "${URL}"
) &

# Start Vite dev server on port 4848 (live two-way sync to Obsidian vault)
npm run dev
