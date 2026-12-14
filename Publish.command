#!/bin/bash
# Builds the local copy. Upload site/ separately when you're ready.
cd "$(dirname "$0")" || exit 1
if python3 build.py; then
  echo ""
  echo "Open site/index.html to preview your changes. Nothing has been uploaded."
else
  echo "Build failed. Check the error above. For help, open docs/guide/index.html."
fi
echo ""
read -n 1 -s -r -p "press any key to close..."
