#!/bin/sh
# Copies the commit-msg hook into this clone. A copy, not core.hooksPath: that would run whatever hooks the checked
# out branch carries, including those of a fork's Pull Request. Another commit-msg hook is left alone.
hook="$(git rev-parse --git-path hooks)/commit-msg"
if [ -e "$hook" ] && ! grep -q 'Claude attribution' "$hook"; then
  echo "Kept the existing $hook; it does not strip Claude attribution." >&2
  exit 0
fi
mkdir -p "$(dirname "$hook")"
cp "$(git rev-parse --show-toplevel)/.githooks/commit-msg" "$hook"
chmod +x "$hook"
