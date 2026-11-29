#!/usr/bin/env bash
set -euo pipefail
d="$USERPROFILE/.config/sovermap-app"
t="$(node "$d/jeton.mjs" --brut </dev/null)" || { echo "ghs: jeton indisponible" >&2; exit 1; }
[ -n "$t" ] || { echo "ghs: jeton vide" >&2; exit 1; }
GH_TOKEN="$t" GH_PROMPT_DISABLED=1 exec gh "$@"
