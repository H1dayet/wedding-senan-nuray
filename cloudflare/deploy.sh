#!/usr/bin/env sh
# Deploy the invitation to huselabs.az/senan-nuray. Run from anywhere: sh cloudflare/deploy.sh
set -e
cd "$(dirname "$0")"
rm -rf site && mkdir -p site/senan-nuray
cp -r ../index.html ../style.css ../script.js ../assets site/senan-nuray/
npx --yes wrangler@latest deploy
