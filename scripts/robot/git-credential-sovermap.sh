#!/usr/bin/env bash
# Git credential helper of the Sovermap robot (MEGA C3, B.2). Answers only « get », and only for
# protocol=https, host=github.com and a path that starts with sovermap/ (credential.useHttpPath true).
# Anything else: no answer at all. The token is made by jeton.mjs, as in ghs.sh, and kept nowhere.
set -euo pipefail
[ "${1:-}" = "get" ] || exit 0
protocol=""
host=""
chemin=""
while IFS= read -r ligne; do
  [ -n "$ligne" ] || break
  case "$ligne" in
    protocol=*) protocol="${ligne#protocol=}" ;;
    host=*) host="${ligne#host=}" ;;
    path=*) chemin="${ligne#path=}" ;;
  esac
done
[ "$protocol" = "https" ] || exit 0
[ "$host" = "github.com" ] || exit 0
case "$chemin" in
  sovermap/*) ;;
  *) exit 0 ;;
esac
d="$USERPROFILE/.config/sovermap-app"
t="$(node "$d/jeton.mjs" --brut </dev/null)" || exit 0
[ -n "$t" ] || exit 0
printf 'username=x-access-token\npassword=%s\n' "$t"
