#!/bin/sh
# Runs the full test suite and the project principle checks in a headless browser.
# Uses only git, a POSIX shell and an installed Chrome or Edge; nothing is downloaded.
#   sh tools/check.sh            check the working tree
#   sh tools/check.sh --staged   check exactly what is staged for commit
set -eu

root=$(git rev-parse --show-toplevel)
cd "$root"

browser=${BROWSER_BIN:-}
if [ -z "$browser" ]; then
	for candidate in \
		"/c/Program Files/Google/Chrome/Application/chrome.exe" \
		"/c/Program Files (x86)/Google/Chrome/Application/chrome.exe" \
		"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
		"/c/Program Files/Microsoft/Edge/Application/msedge.exe" \
		"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
		"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
		"$(command -v google-chrome || true)" \
		"$(command -v chromium || true)" \
		"$(command -v chromium-browser || true)" \
		"$(command -v microsoft-edge || true)"
	do
		if [ -n "$candidate" ] && [ -x "$candidate" ]; then browser=$candidate; break; fi
	done
fi
if [ -z "$browser" ]; then
	echo "check: no Chrome or Edge found. Set BROWSER_BIN to the browser executable." >&2
	exit 1
fi

work=$(mktemp -d)
trap 'rm -rf "$work" 2>/dev/null || true' EXIT

if [ "${1:-}" = "--staged" ]; then
	git checkout-index -a -f --prefix="$work/tree/"
	git ls-files --cached > "$work/files.txt"
else
	mkdir "$work/tree"
	git ls-files --cached --others --exclude-standard | while IFS= read -r file; do
		if [ -f "$file" ]; then
			printf '%s\n' "$file"
		fi
	done > "$work/files.txt"
	tar -cf - -T "$work/files.txt" | tar -xf - -C "$work/tree"
fi

{
	echo "var FILE_MANIFEST = ["
	sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/.*/"&",/' "$work/files.txt"
	echo "];"
} > "$work/tree/tests/file-manifest.js"

# Windows browsers need a drive-letter path, not the MSYS form.
if tree=$(cd "$work/tree" && pwd -W 2>/dev/null); then
	url="file:///$tree"
	profile="$(cd "$work" && pwd -W)/profile"
else
	url="file://$work/tree"
	profile="$work/profile"
fi

status=0
for page in index principles; do
	"$browser" --headless --disable-gpu --no-first-run --disable-extensions \
		--allow-file-access-from-files --user-data-dir="$profile-$page" \
		--virtual-time-budget=60000 --dump-dom "$url/tests/$page.html" \
		> "$work/$page.dom" 2>/dev/null || true
	summary=$(grep -o '[0-9]* passed, [0-9]* failed ([0-9]* total)' "$work/$page.dom" | head -n 1 || true)
	if grep -q '<title>PASS - ' "$work/$page.dom"; then
		echo "check: tests/$page.html: $summary"
	else
		echo "check: FAILED tests/$page.html: ${summary:-the page did not finish}" >&2
		# Put each result on its own line, then print only the failures.
		sed 's/<li class=/\
&/g' "$work/$page.dom" | awk '/^<li class="fail">/{p=1} p{print} /<\/li>/{p=0}' |
			sed -e 's/<\/li>.*//' -e 's/<[^>]*>/ /g' | head -n 60 >&2
		status=1
	fi
done
exit $status
