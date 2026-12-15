#!/bin/bash
# One-time setup: installs the one Python library the builder needs.
cd "$(dirname "$0")" || exit 1
if python3 -m pip install --user -r requirements.txt; then
  echo "Setup complete. Double-click Local Publish.app to preview, or Publish.app to go live."
else
  echo "Setup failed. Check the error above before running Local Publish.app."
fi
echo ""
read -n 1 -s -r -p "press any key to close..."
