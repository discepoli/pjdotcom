#!/bin/bash
# Builds a local preview, starts a tiny web server, and opens it in your browser.
cd "$(dirname "$0")" || exit 1

PORT=8000
URL="http://127.0.0.1:${PORT}/"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null
  fi
}
trap cleanup EXIT

if ! python3 build.py; then
  echo ""
  echo "Build failed. Check the error above. For help, open docs/guide/index.html."
  echo ""
  read -n 1 -s -r -p "press any key to close..."
  exit 1
fi

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo ""
  echo "Port $PORT is already in use. Close whatever is using it, or open $URL yourself."
  open "$URL" >/dev/null 2>&1 || true
  echo ""
  read -n 1 -s -r -p "press any key to close..."
  exit 1
fi

python3 -m http.server "$PORT" --bind 127.0.0.1 --directory site >/dev/null 2>&1 &
SERVER_PID=$!
sleep 0.4

if ! kill -0 "$SERVER_PID" 2>/dev/null; then
  echo ""
  echo "Could not start the local preview server."
  echo ""
  read -n 1 -s -r -p "press any key to close..."
  exit 1
fi

echo ""
echo "Local preview is running at $URL"
echo "Leave this window open while you check the site. Press any key to stop the server."
open "$URL" >/dev/null 2>&1 || true
echo ""
read -n 1 -s -r -p "press any key to stop..."
echo ""
