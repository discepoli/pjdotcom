#!/bin/bash
# Commits on main (if needed), pushes, and kicks off the GitHub Pages workflow.
cd "$(dirname "$0")" || exit 1

fail() {
  echo ""
  echo "$1"
  echo ""
  read -n 1 -s -r -p "press any key to close..."
  exit 1
}

if ! command -v gh >/dev/null 2>&1; then
  fail "GitHub CLI (gh) is missing. Install it from https://cli.github.com then run: gh auth login"
fi

if ! gh auth status >/dev/null 2>&1; then
  fail "GitHub CLI is not signed in. In Terminal run: gh auth login"
fi

branch="$(git branch --show-current)"
if [ "$branch" != "main" ]; then
  fail "Switch to the main branch before publishing (currently on '$branch')."
fi

if ! git rev-parse --abbrev-ref '@{u}' >/dev/null 2>&1; then
  fail "This branch has no upstream. Run: git push -u origin main"
fi

behind="$(git rev-list --count 'HEAD..@{u}' 2>/dev/null || echo 0)"
if [ "$behind" -gt 0 ]; then
  fail "Your local main is behind GitHub. Run: git pull, then Publish.command again."
fi

if ! python3 build.py; then
  fail "Local build failed, so nothing was published. Check the error above."
fi

if [ -n "$(git status --porcelain)" ]; then
  echo ""
  echo "Committing local changes on main:"
  git status -sb
  echo ""
  echo "Commit message (press Return for \"Update site\"):"
  read -r message || true
  if [ -z "$message" ]; then
    message="Update site"
  fi
  git add -A
  if ! git commit -m "$message"; then
    fail "Commit failed. Fix the error above, then try Publish.command again."
  fi
  echo ""
  echo "Committed on main."
fi

ahead="$(git rev-list --count '@{u}..HEAD' 2>/dev/null || echo 0)"

if [ "$ahead" -gt 0 ]; then
  echo "Pushing $ahead commit(s) to GitHub..."
  if ! git push; then
    fail "Push failed. Fix the error above, then try Publish.command again."
  fi
  echo ""
  echo "Push complete. GitHub Actions is building and publishing the site."
else
  echo "Remote is up to date. Triggering the GitHub Pages deploy workflow..."
  if ! gh workflow run "Deploy site to GitHub Pages" --ref main; then
    fail "Could not start the workflow. Check the error above."
  fi
  echo ""
  echo "Workflow started. GitHub Actions is building and publishing the site."
fi

actions_url="$(gh repo view --json url -q .url)/actions"
site_url="$(gh api "repos/{owner}/{repo}/pages" -q .html_url 2>/dev/null || true)"
if [ -z "$site_url" ]; then
  site_url="https://discepoli.github.io/pjdotcom/"
fi

echo "Progress: $actions_url"
echo "Live site: $site_url"
open "$actions_url" >/dev/null 2>&1 || true
echo ""
read -n 1 -s -r -p "press any key to close..."
