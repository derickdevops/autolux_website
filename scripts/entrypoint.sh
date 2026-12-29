#!/bin/sh
set -eu
node scripts/check-ready.mjs
exec node server.js
