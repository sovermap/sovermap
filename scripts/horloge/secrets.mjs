// The clock's secrets but its key (the owner's point 05, (4), and authorization 12; docs/robot.md, « L'horloge »):
// APP_CLIENT_ID and INSTALLATION_ID of the GitHub App sovermap-horloge, read from a local file outside the repository
// (its path in HORLOGE_APP, by default %LOCALAPPDATA%\sovermap\horloge\app.json), and ALERTE_DESTINATION, the owner's
// verified address, from .env.local. Each value goes to Cloudflare in the request's body, never in a command line,
// never shown. The key: scripts/horloge/pose-cle.mjs. Prints HTTP statuses only.
//   node --env-file=.env.local scripts/horloge/secrets.mjs
import { readFileSync } from "node:fs";
import path from "node:path";

const NOM = "sovermap-horloge";
const API = "https://api.cloudflare.com/client/v4";
const jeton = process.env.CLOUDFLARE_WORKERS_TOKEN ?? "";

async function compte() {
  const donne = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
  if (/^[0-9a-f]{32}$/.test(donne)) return donne;
  const r = await fetch(`${API}/zones?name=sovermap.com`, {
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? ""}` },
  });
  const id = (await r.json().catch(() => null))?.result?.[0]?.account?.id ?? "";
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Error(`compte introuvable (zone : HTTP ${r.status})`);
  return id;
}

if (jeton === "") {
  console.log("horloge : CLOUDFLARE_WORKERS_TOKEN absent ; rien n'est fait");
  process.exit(1);
}
const fichierApp =
  process.env.HORLOGE_APP ?? path.join(process.env.LOCALAPPDATA ?? "", "sovermap", "horloge", "app.json");
let app;
try {
  app = JSON.parse(readFileSync(fichierApp, "utf8").replace(/^﻿/, ""));
} catch {
  // Never Node's own message: it would show the file's full path, the user's folder included (the second fresh review).
  console.log("horloge : le fichier de l'application (HORLOGE_APP) est absent ou abîmé ; rien n'est fait");
  process.exit(1);
}
const valeurs = {
  APP_CLIENT_ID: String(app.clientId ?? ""),
  INSTALLATION_ID: String(app.installationId ?? ""),
  ALERTE_DESTINATION: process.env.ALERTE_DESTINATION ?? "",
};
const formes = {
  APP_CLIENT_ID: /^Iv[0-9A-Za-z.]{8,40}$/,
  INSTALLATION_ID: /^\d{4,12}$/,
  ALERTE_DESTINATION: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
};
const id = await compte();
let echec = false;
for (const [nom, valeur] of Object.entries(valeurs)) {
  if (!formes[nom].test(valeur)) {
    console.log(`${nom} : absent ou illisible ; non posé`);
    echec = true;
    continue;
  }
  const r = await fetch(`${API}/accounts/${id}/workers/scripts/${NOM}/secrets`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: nom, text: valeur, type: "secret_text" }),
  });
  const ok = (await r.json().catch(() => null))?.success === true;
  console.log(`${nom} : HTTP ${r.status}${ok ? " (posé)" : " (refusé)"}`);
  if (!ok) echec = true;
}
if (echec) process.exit(1);
