// The clock's deployment (the owner's point 05, (4), and authorization 12; docs/robot.md, « L'horloge »): the Worker
// sovermap-horloge, and nothing else of the Cloudflare account (never a list of its Workers). By Cloudflare's API, with
// the token CLOUDFLARE_WORKERS_TOKEN of .env.local (never « wrangler login », never shown); the account's identifier
// from CLOUDFLARE_ACCOUNT_ID, or else read from the zone sovermap.com with the DNS token (never shown). It uploads
// horloge/worker.mjs and horloge/horaires.mjs with the binding ALERTE (send_email, without destination_address) and
// keeps the Worker's secrets; sets its cron trigger (every 15 minutes); turns off its workers.dev address and its
// preview addresses (it has no route). Prints HTTP statuses only.
//   node --env-file=.env.local scripts/horloge/deployer.mjs            deploy (or redeploy) and start the clock
//   node --env-file=.env.local scripts/horloge/deployer.mjs --pause    stop its cron trigger (the code stays)
//   node --env-file=.env.local scripts/horloge/deployer.mjs --essai-courriel 2026-12-02T01
//       the same, plus one trial e-mail in the turn of that UTC hour; the next plain deployment takes it away
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { refusDeploiement } from "./garde-main.mjs";

const NOM = "sovermap-horloge";
const CRON = "*/15 * * * *";
const API = "https://api.cloudflare.com/client/v4";
const pause = process.argv.includes("--pause");
const i = process.argv.indexOf("--essai-courriel");
const essaiCourriel = i > 0 ? (process.argv[i + 1] ?? "") : null;
if (essaiCourriel !== null && !/^\d{4}-\d{2}-\d{2}T\d{2}$/.test(essaiCourriel)) {
  console.log("horloge : --essai-courriel attend une heure UTC, AAAA-MM-JJTHH ; rien n'est fait");
  process.exit(2);
}

const jeton = process.env.CLOUDFLARE_WORKERS_TOKEN ?? "";
if (jeton === "") {
  console.log("horloge : CLOUDFLARE_WORKERS_TOKEN absent ; rien n'est fait");
  process.exit(1);
}

/** The account's identifier: from the environment, or from the zone sovermap.com (DNS token); never printed. */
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

const appel = async (methode, chemin, corps) => {
  const r = await fetch(`${API}${chemin}`, {
    method: methode,
    headers: {
      Authorization: `Bearer ${jeton}`,
      ...(corps instanceof FormData ? {} : { "Content-Type": "application/json" }),
    },
    body: corps === undefined ? undefined : corps instanceof FormData ? corps : JSON.stringify(corps),
  });
  const j = await r.json().catch(() => null);
  return { code: r.status, ok: j?.success === true, erreurs: (j?.errors ?? []).map((e) => e.code).join(", ") };
};

// The clock is deployed from « main » only (chantier 6, B.3; the rule is in garde-main.mjs). A pause sends no code and
// needs no guard. Run it from the root of the repository: the paths below are relative to it.
if (!pause) {
  const git = (...arguments_) =>
    execFileSync("git", arguments_, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const refus = refusDeploiement(git);
  if (refus !== null) {
    console.log(`horloge : ${refus} ; rien n'est déployé (le Worker ne se déploie que depuis main)`);
    process.exit(3);
  }
}

const id = await compte();
const script = `/accounts/${id}/workers/scripts/${NOM}`;

if (pause) {
  const p = await appel("PUT", `${script}/schedules`, []);
  console.log(`horloge en pause (déclencheurs retirés) : HTTP ${p.code}${p.ok ? "" : ` (${p.erreurs})`}`);
  process.exit(p.ok ? 0 : 1);
}

const formulaire = new FormData();
formulaire.append(
  "metadata",
  new Blob(
    [
      JSON.stringify({
        main_module: "worker.mjs",
        compatibility_date: "2026-12-01",
        bindings: [
          { type: "send_email", name: "ALERTE" },
          ...(essaiCourriel === null ? [] : [{ type: "plain_text", name: "ESSAI_COURRIEL", text: essaiCourriel }]),
        ],
        // A redeployment keeps the secrets set by scripts/horloge/secrets.mjs and pose-cle.mjs.
        keep_bindings: ["secret_text"],
      }),
    ],
    { type: "application/json" },
  ),
);
for (const fichier of ["worker.mjs", "horaires.mjs"]) {
  formulaire.append(
    fichier,
    new Blob([readFileSync(`horloge/${fichier}`, "utf8")], { type: "application/javascript+module" }),
    fichier,
  );
}
const envoi = await appel("PUT", script, formulaire);
console.log(`Worker ${NOM} : HTTP ${envoi.code}${envoi.ok ? " (envoyé)" : ` (${envoi.erreurs})`}`);
if (!envoi.ok) process.exit(1);
const adresse = await appel("POST", `${script}/subdomain`, { enabled: false, previews_enabled: false });
console.log(
  `adresse workers.dev et préversions : HTTP ${adresse.code}${adresse.ok ? " (éteintes)" : ` (${adresse.erreurs})`}`,
);
const cron = await appel("PUT", `${script}/schedules`, [{ cron: CRON }]);
console.log(`déclencheur « ${CRON} » : HTTP ${cron.code}${cron.ok ? " (posé)" : ` (${cron.erreurs})`}`);
if (!adresse.ok || !cron.ok) process.exit(1);
