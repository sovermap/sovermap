#!/usr/bin/env bash
# The CLI of Vercel for the PC (Windows, Git Bash), as scripts/deploiement/cli-vercel.sh installs it on the runner:
# its launcher (« vercel ») and its native binary for Windows (« @vercel/vc-native-win32-x64 »), two exact files of
# the npm registry, each checked by its pinned SHA-512 before it is unpacked. No npm, no lock, no install script, no
# secret. The previews (scripts/entretien/preversion.mjs) and the firewall (scripts/entretien/pare-feu.ts) run it as
# « node <folder>/node_modules/vercel/dist/vc.js … ». The version and the launcher's digest are those of
# scripts/deploiement/cli-vercel.sh (a test keeps them equal): update both together, in a PR of their own.
#   bash scripts/entretien/cli-vercel-pc.sh <folder outside the repository>
set -euo pipefail

VERSION=68.0.0
EMPREINTE_LANCEUR=4ab4fbdaced2bad5a2f6e42c4f6eb2cda53f22ba04d776edbd014d0e761f9bea4be34d6d16edf561b627247deaf0942eded9ff6b9ec96ddebc93b153beb8e465
EMPREINTE_BINAIRE=b5ab54004b56613b11b297a846da7d67278b773a2e8af1d57b83a4b8965af8801980751ae29d220e17ae44b5010dfdb2c5e16dd7eac74c097f3180e298b4d8cc

mkdir -p "${1:?le dossier de la CLI est attendu}"
# From inside the folder, with relative names: GNU tar (Git Bash) reads « C:… » as a remote host, and no message ever
# shows the full path (a user's folder).
cd "$1"
mkdir -p node_modules/vercel node_modules/@vercel/vc-native-win32-x64
curl -fsSL --retry 2 --max-time 600 -o lanceur.tgz "https://registry.npmjs.org/vercel/-/vercel-$VERSION.tgz"
curl -fsSL --retry 2 --max-time 600 -o binaire.tgz \
  "https://registry.npmjs.org/@vercel/vc-native-win32-x64/-/vc-native-win32-x64-$VERSION.tgz"
printf '%s  %s\n' "$EMPREINTE_LANCEUR" lanceur.tgz "$EMPREINTE_BINAIRE" binaire.tgz | sha512sum -c --strict --quiet
tar -xzf lanceur.tgz -C node_modules/vercel --strip-components=1
tar -xzf binaire.tgz -C node_modules/@vercel/vc-native-win32-x64 --strip-components=1
rm -f lanceur.tgz binaire.tgz
# The launcher runs the binary it finds there, at its own version; the tools also refuse to run without it
# (cliNonVerifiee, scripts/lib/vercel-cli.mjs) and forbid any download (__VERCEL_NATIVE_DOWNLOAD=0).
test -x node_modules/@vercel/vc-native-win32-x64/bin/vercel.exe
echo "CLI de Vercel $VERSION pour le PC : le lanceur et le binaire, vérifiés par leurs empreintes."
