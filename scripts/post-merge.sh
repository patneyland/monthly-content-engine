#!/bin/bash
set -e

npm install --legacy-peer-deps < /dev/null

npx drizzle-kit push --force < /dev/null 2>&1 || true
