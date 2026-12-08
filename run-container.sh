#!/bin/sh
set -eu
cd /app
node --env-file=.env scripts/selfhost/migrate.mjs
exec node --env-file=.env --import ./scripts/selfhost/node-loader.mjs scripts/selfhost/start.mjs
