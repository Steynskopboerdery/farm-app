#!/bin/sh
# Starts the Agent Office page. Open http://localhost:4173 and keep the tab open.
cd "$(dirname "$0")" || exit 1
echo "Agent Office: open http://localhost:4173  (Ctrl+C to stop)"
exec python3 -m http.server 4173
