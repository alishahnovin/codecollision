#!/bin/sh
# Blocks commits that touch game or platform files. Competitors only change strategies.
# Maintainers opt in for a single commit:  COLLISION_MAINTAINER=1 git commit
# With arguments, checks those paths instead of the staged files.
set -eu

if [ "${COLLISION_MAINTAINER:-}" = "1" ]; then
	exit 0
fi

if [ "$#" -gt 0 ]; then
	changed=$(printf '%s\n' "$@")
else
	changed=$(git diff --cached --name-only --no-renames)
fi

blocked=$(printf '%s\n' "$changed" |
	grep -v -E '^(strategies/[A-Za-z]+/([A-Za-z0-9_-]+\.js|README\.md))?$' || true)

if [ -n "$blocked" ]; then
	echo "guard: only strategy files (strategies/<Game>/<Name>.js) may change. Protected:" >&2
	printf '%s\n' "$blocked" | sed 's/^/  /' >&2
	echo "guard: game and platform changes are for maintainers; see GUARDRAILS.md." >&2
	exit 1
fi
