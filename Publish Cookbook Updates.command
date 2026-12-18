#!/bin/bash
set -euo pipefail

PROJECT_DIR="/Users/davidstockman/Projects/our-family-table"
VAULT_DIR="/Users/davidstockman/Documents/Synced/Cookbook"
LIVE_URL="https://stockman-family-table.web.app"
GCP_PROJECT="gen-lang-client-0902441755"
GCP_REGION="us-east1"
CLOUD_RUN_SERVICE="our-family-table"

# Ensure Homebrew, Node, and Google Cloud SDK are on PATH when double-clicked from Finder
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/google-cloud-sdk/bin:$PATH"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi

pause_before_exit() {
  local exit_code=$?
  echo ""
  if [ "$exit_code" -ne 0 ]; then
    echo "=============================================="
    echo "  Publish stopped with an error (code ${exit_code})."
    echo "=============================================="
  fi
  read -r -p "Press Return to close this window..." _
}
trap pause_before_exit EXIT

echo "=============================================="
echo "  Our Family Table — Publish Cookbook Updates"
echo "=============================================="
echo ""

cd "$PROJECT_DIR"

if [ ! -d "node_modules" ]; then
  echo "Installing project dependencies..."
  npm install
fi

echo "[1/4] Rebuilding Lulu Print Book HTML & PDFs..."
npm run build-print
echo ""

echo "[2/4] Syncing Cookbook notes & photos, building Web App, and verifying recipe steps..."
npm run build
npx tsx scripts/verify-step-ingredients.ts
echo ""

echo "[3/4] Committing & pushing synced updates to GitHub..."
if [ -n "$(git status --porcelain)" ]; then
  git add -A
  git commit -m "chore: sync cookbook content from Obsidian"
  git push
else
  echo "No repository changes to commit."
fi
echo ""

echo "[4/4] Deploying updated container to Cloud Run (${CLOUD_RUN_SERVICE})..."
if ! command -v gcloud >/dev/null 2>&1; then
  echo "ERROR: gcloud CLI not found on PATH. Please install Google Cloud SDK."
  exit 1
fi

gcloud run deploy "${CLOUD_RUN_SERVICE}" \
  --source . \
  --region "${GCP_REGION}" \
  --project "${GCP_PROJECT}" \
  --allow-unauthenticated

echo ""
echo "=============================================="
echo "  Publish Complete!"
echo "  Live Web App:  ${LIVE_URL}"
echo "  Lulu Cover:    ${VAULT_DIR}/Our_Family_Table_Lulu_Cover.pdf"
echo "  Lulu Interior: ${VAULT_DIR}/Our_Family_Table_Lulu_Interior.pdf"
echo "=============================================="
