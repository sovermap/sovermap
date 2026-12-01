// The clock's key (the owner's point 05, (4), and authorizations 11, 12 and 18; docs/robot.md, « L'horloge »): the
// private key of the GitHub App sovermap-horloge, put away by range-cle.sh in the App's own folder, converted to PKCS#8
// (the form Cloudflare's WebCrypto imports) in memory, set as the Worker's secret CLE_APPLICATION in the request's body,
// then the local copy deleted (only after Cloudflare said yes). The key is never shown, never written elsewhere. Run by
// the owner, in one line (the session never touches the App's folder):
//   node --env-file=.env.local scripts/horloge/pose-cle.mjs
// The key's path: HORLOGE_CLE, by default %USERPROFILE%\.config\sovermap-horloge\cle.pem. Prints HTTP statuses only.
import { createPrivateKey } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";

const NOM = "sovermap-horloge";
const API = "https://api.cloudflare.com/client/v4";
const jeton = process.env.CLOUDFLARE_WORKERS_TOKEN ?? "";
const fichier =
  process.env.HORLOGE_CLE ?? path.join(process.env.USERPROFILE ?? "", ".config", "sovermap-horloge", "cle.pem");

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
  console.log("clé de l'horloge : CLOUDFLARE_WORKERS_TOKEN absent ; rien n'est fait");
  process.exit(1);
}
let pkcs8;
try {
  const cle = createPrivateKey(readFileSync(fichier, "utf8"));
  if (cle.asymmetricKeyType !== "rsa") throw new Error("pas une clé RSA");
  pkcs8 = cle.export({ type: "pkcs8", format: "pem" }).toString();
} catch (e) {
  console.log(
    `clé de l'horloge : illisible (${e instanceof Error && e.message === "pas une clé RSA" ? e.message : "fichier absent ou abîmé"}) ; rien n'est fait`,
  );
  process.exit(1);
}
const id = await compte();
const r = await fetch(`${API}/accounts/${id}/workers/scripts/${NOM}/secrets`, {
  method: "PUT",
  headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
  body: JSON.stringify({ name: "CLE_APPLICATION", text: pkcs8, type: "secret_text" }),
});
const ok = (await r.json().catch(() => null))?.success === true;
console.log(`CLE_APPLICATION : HTTP ${r.status}${ok ? " (posée)" : " (refusée)"}`);
if (!ok) process.exit(1);
rmSync(fichier);
console.log("copie locale de la clé : effacée");
