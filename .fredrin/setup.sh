#!/usr/bin/env bash
# Install dependencies for Nonprofit Answer Board (Next.js 16, npm).
# No secrets are written; THESYS_API_KEY etc. are optional for build/typecheck/lint.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f package-lock.json ]; then npm ci; else npm install; fi
# Create a local .env from the empty-valued template if none exists.
[ -f .env ] || { [ -f .env.example ] && cp .env.example .env; } || true
