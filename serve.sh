#!/bin/bash
# Serves the three sites on this computer. Stop with Ctrl+C.
cd "$(dirname "$0")"; S=kit/scripts/serve_site.mjs; trap 'kill 0' EXIT
node $S dist/claimsathi --port 8080 --open-as 127.0.0.1 & node $S dist/insurer --port 8081 --open-as localhost & node $S dist/rules --host ::1 --port 8083 & wait
