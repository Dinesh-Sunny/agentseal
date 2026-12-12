#!/usr/bin/env bash
# Copies the secrets in .env.local to the Vercel project (production + preview), without printing them.
# Run once after `npx vercel link`: bash scripts/push-env.sh
set -euo pipefail
for key in SEALED_SIGNER_SEED ANTHROPIC_API_KEY TYPESAFE_API_KEY; do
  value=$(grep -E "^${key}=" .env.local | head -1 | cut -d= -f2- || true)
  if [ -z "${value}" ]; then echo "skip ${key} (empty in .env.local)"; continue; fi
  for target in production preview; do
    npx vercel env rm "${key}" "${target}" --yes >/dev/null 2>&1 || true
    printf '%s' "${value}" | npx vercel env add "${key}" "${target}" >/dev/null
  done
  echo "set ${key}"
done
