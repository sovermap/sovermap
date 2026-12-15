#!/usr/bin/env node
// Sovermap robot (MEGA C3, B.2): a GitHub App installation token, new at each call, kept nowhere on disk.
// Generic: no secret and no personal name in this file. app.json (name, App ID, Client ID, installation id,
// bot user id) is not secret; cle.pem is the private key, read only here, never shown.
//   --statut  statuses only: the installation's account, its id, repository_selection, the permissions, the token's end.
//   --brut    writes the token on stdout. ONLY for ghs.sh and git-credential-sovermap.sh.
// An error shows only the HTTP code and GitHub's message: never a header, a token, the key or a local path.
// This is the copy kept in the repository (docs/robot.md): it runs from %USERPROFILE%\.config\sovermap-app\.
import { createPrivateKey, createSign } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DOSSIER = dirname(fileURLToPath(import.meta.url));
const APP = join(DOSSIER, "app.json");
const CLE = join(DOSSIER, "cle.pem");
const API = "https://api.github.com";
const ORGANISATION = "sovermap";
// The permissions of the installation, and nothing more (MEGA C3, § 0.1, point 3), by their REST names.
const ATTENDUES = {
  actions: "write",
  administration: "write",
  contents: "write",
  environments: "write",
  issues: "write",
  pull_requests: "write",
  secrets: "write",
  // For the Dependabot secret of the forbidden words (authorization 23, scripts/entretien/secret-dependabot.mjs).
  dependabot_secrets: "write",
  actions_variables: "write",
  workflows: "write",
  checks: "read",
  statuses: "read",
  security_events: "read",
  vulnerability_alerts: "read",
  deployments: "read",
  repository_advisories: "read",
  secret_scanning_alerts: "read",
  metadata: "read",
};

function echec(message) {
  process.stderr.write(`jeton : ${message}\n`);
  process.exit(1);
}

const mode = process.argv[2];
if (process.argv.length !== 3 || (mode !== "--statut" && mode !== "--brut")) echec("usage : jeton.mjs --statut | --brut");

let app;
try {
  app = JSON.parse(readFileSync(APP, "utf8"));
} catch {
  echec("app.json illisible");
}
if (typeof app.clientId !== "string" || app.clientId === "") echec("app.json sans Client ID");

let cle;
try {
  cle = createPrivateKey(readFileSync(CLE));
} catch {
  echec("clé absente ou illisible");
}

const b64url = (valeur) => Buffer.from(valeur).toString("base64url");
function jwt() {
  const maintenant = Math.floor(Date.now() / 1000);
  const tete = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corps = b64url(JSON.stringify({ iat: maintenant - 60, exp: maintenant + 540, iss: app.clientId }));
  const signature = createSign("RSA-SHA256").update(`${tete}.${corps}`).sign(cle);
  return `${tete}.${corps}.${b64url(signature)}`;
}

async function appel(methode, chemin) {
  let reponse;
  try {
    reponse = await fetch(`${API}${chemin}`, {
      method: methode,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt()}`,
        "User-Agent": "sovermap-robot",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
  } catch {
    echec("réseau indisponible");
  }
  let donnees = null;
  try {
    donnees = await reponse.json();
  } catch {
    donnees = null;
  }
  if (!reponse.ok) {
    const message = donnees !== null && typeof donnees.message === "string" ? donnees.message : "sans message";
    echec(`HTTP ${reponse.status} ${message}`);
  }
  return donnees;
}

async function installation() {
  if (Number.isInteger(app.installationId)) return app.installationId;
  const liste = await appel("GET", "/app/installations?per_page=100");
  const trouvee = Array.isArray(liste)
    ? liste.find((i) => String(i?.account?.login ?? "").toLowerCase() === ORGANISATION)
    : undefined;
  if (trouvee === undefined || !Number.isInteger(trouvee.id)) echec(`aucune installation sur ${ORGANISATION}`);
  app.installationId = trouvee.id;
  const provisoire = `${APP}.tmp`;
  writeFileSync(provisoire, `${JSON.stringify(app, null, 2)}\n`, "utf8");
  renameSync(provisoire, APP);
  return trouvee.id;
}

const id = await installation();
const acces = await appel("POST", `/app/installations/${id}/access_tokens`);
if (typeof acces?.token !== "string" || acces.token === "") echec("réponse sans jeton");

if (mode === "--brut") {
  process.stdout.write(acces.token);
  process.exit(0);
}

const details = await appel("GET", `/app/installations/${id}`);
const compte = String(details?.account?.login ?? "?");
const type = String(details?.target_type ?? "?");
const selection = String(acces.repository_selection ?? details?.repository_selection ?? "?");
const recues = acces.permissions ?? {};
const manquantes = Object.keys(ATTENDUES).filter((nom) => recues[nom] !== ATTENDUES[nom]);
const enTrop = Object.keys(recues).filter((nom) => !(nom in ATTENDUES));
console.log(`installation : ${compte} (${type}), identifiant ${id}`);
console.log(`dépôts : ${selection}`);
console.log(`permissions reçues (${Object.keys(recues).length}) :`);
for (const nom of Object.keys(recues).sort()) console.log(`  ${nom}: ${recues[nom]}`);
console.log(`manquantes ou d'un autre niveau : ${manquantes.length === 0 ? "aucune" : manquantes.join(", ")}`);
console.log(`en trop : ${enTrop.length === 0 ? "aucune" : enTrop.join(", ")}`);
console.log(`jeton : valable jusqu'à ${String(acces.expires_at ?? "?")}`);
const bon = compte.toLowerCase() === ORGANISATION && selection === "all" && manquantes.length === 0 && enTrop.length === 0;
console.log(`statut : ${bon ? "bon" : "à revoir"}`);
process.exit(bon ? 0 : 3);
