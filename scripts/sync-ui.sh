#!/usr/bin/env bash
set -euo pipefail

source_repo=${1:?Provide a Webstone Site checkout}
revision=$(git -C "$source_repo" rev-parse --verify "${2:-HEAD}^{commit}")
if [[ -n $(git status --porcelain --ignored -- web/shared webstone-ui.rev) ]]; then
  echo "Commit or stash changes to web/shared and webstone-ui.rev first." >&2
  exit 1
fi

# Export only the committed components. Never copy a developer's working tree.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git -C "$source_repo" archive "$revision" web/shared | tar -x -C "$tmp"
test -f "$tmp/web/shared/about.tsx"
test -f "$tmp/web/shared/publication.tsx"
test -f "$tmp/web/shared/site.css"
mv web/shared "$tmp/previous"
if ! mv "$tmp/web/shared" web/shared; then
  mv "$tmp/previous" web/shared
  exit 1
fi
echo "$revision" > webstone-ui.rev
