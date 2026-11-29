#!/usr/bin/env bash
# Sovermap robot (MEGA C3, B.2): moves the private key that the browser downloaded into the app folder, WITHOUT READING IT.
# Refuses when it finds zero or several keys in Downloads, and refuses to overwrite cle.pem without --rotation.
# Shows only « 1 clé déplacée, 0 restante » or the reason of a refusal: never a path, never a content.
set -euo pipefail
d="$USERPROFILE/.config/sovermap-app"
t="$USERPROFILE/Downloads"
rotation=0
case "${1:-}" in
  "") ;;
  --rotation) rotation=1 ;;
  *) echo "range-cle : refus, option inconnue" >&2; exit 2 ;;
esac
[ "$#" -le 1 ] || { echo "range-cle : refus, trop d'options" >&2; exit 2; }
shopt -s nullglob nocaseglob
cles=("$t"/*.private-key.pem)
if [ "${#cles[@]}" -eq 0 ]; then echo "range-cle : refus, aucune clé trouvée dans Téléchargements" >&2; exit 1; fi
if [ "${#cles[@]}" -gt 1 ]; then echo "range-cle : refus, ${#cles[@]} clés trouvées (une seule attendue)" >&2; exit 1; fi
if [ -e "$d/cle.pem" ] && [ "$rotation" -ne 1 ]; then echo "range-cle : refus, une clé est déjà rangée (--rotation pour la remplacer)" >&2; exit 1; fi
# Without the app folder, mv would say both full paths (the Windows user's name among them): refused before it.
[ -d "$d" ] || { echo "range-cle : refus, le dossier de l'application manque (docs/robot.md, point 2)" >&2; exit 1; }
mv -f -- "${cles[0]}" "$d/cle.pem" 2> /dev/null || { echo "range-cle : refus, la clé n'a pas pu être déplacée" >&2; exit 1; }
restants=("$t"/*.pem)
n="${#restants[@]}"
if [ "$n" -le 1 ]; then echo "1 clé déplacée, $n restante"; else echo "1 clé déplacée, $n restantes"; fi
