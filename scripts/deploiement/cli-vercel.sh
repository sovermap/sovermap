#!/usr/bin/env bash
# The CLI of Vercel for the production's workflow (.github/workflows/deploiement.yml), also run by the CI
# (.github/workflows/ci.yml) so that each PR proves it on the runner: its launcher (« vercel ») and its native binary
# for the runner (« @vercel/vc-native-linux-x64 »), two exact files of the npm registry, each checked by its pinned
# SHA-512 before it is unpacked, as zizmor is in the CI. No npm, no lock, no install script, no secret: the production's
# workflow runs this before any secret is given (the two reviews of PR 8: npx resolved its tree beside the token; a
# lock carried 390 entries, 38 of them with known flaws, all for other systems; an optional package that failed to
# install would have been downloaded again by the launcher, in the step that holds the token).
# Unpacked where the launcher looks for its binary (vc.js, resolveTarget): <folder>/node_modules/vercel and
# <folder>/node_modules/@vercel/vc-native-linux-x64; then « node <folder>/node_modules/vercel/dist/vc.js … ».
# An update, by hand, in a PR of its own (Dependabot does not see these lines): the version, then each file's digest,
# read from the registry (npm view vercel@<version> dist.integrity, the same for the native package: base64 of the
# SHA-512, written here in hexadecimal).
#   bash scripts/deploiement/cli-vercel.sh <folder>
set -euo pipefail

VERSION=68.0.0
EMPREINTE_LANCEUR=4ab4fbdaced2bad5a2f6e42c4f6eb2cda53f22ba04d776edbd014d0e761f9bea4be34d6d16edf561b627247deaf0942eded9ff6b9ec96ddebc93b153beb8e465
EMPREINTE_BINAIRE=aa2fbc717b31c98134ffb972c576ed6c6c595ef61495d2d365faf1e93da35442abdb2ed490dbc3a2b7a6ee502bd8ed5006083932a032ea586e604f40ee4f5744

dossier="${1:?le dossier de la CLI est attendu}"
modules="$dossier/node_modules"
mkdir -p "$modules/vercel" "$modules/@vercel/vc-native-linux-x64"
curl -fsSL --retry 2 --max-time 600 -o "$dossier/lanceur.tgz" "https://registry.npmjs.org/vercel/-/vercel-$VERSION.tgz"
curl -fsSL --retry 2 --max-time 600 -o "$dossier/binaire.tgz" \
  "https://registry.npmjs.org/@vercel/vc-native-linux-x64/-/vc-native-linux-x64-$VERSION.tgz"
printf '%s  %s\n' "$EMPREINTE_LANCEUR" "$dossier/lanceur.tgz" "$EMPREINTE_BINAIRE" "$dossier/binaire.tgz" | sha512sum -c --strict --quiet
tar -xzf "$dossier/lanceur.tgz" -C "$modules/vercel" --strip-components=1
tar -xzf "$dossier/binaire.tgz" -C "$modules/@vercel/vc-native-linux-x64" --strip-components=1
rm -f "$dossier/lanceur.tgz" "$dossier/binaire.tgz"
# The launcher runs the binary it finds there, at its own version, and never downloads another one.
test -x "$modules/@vercel/vc-native-linux-x64/bin/vercel"
echo "CLI de Vercel $VERSION : le lanceur et le binaire, vérifiés par leurs empreintes."
