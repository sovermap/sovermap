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

/**
 * The clock is deployed from « main » only (chantier 6, B.3: on 10/12/2026 it was redeployed twice, once from a branch
 * that lacked a rule of « main »). Returns why the files in hand are not those of the tip of « main », or null. A pause
 * sends no code and needs no guard.
 */
function refusDeploiement() {
  const git = (...arguments_) =>
    execFileSync("git", arguments_, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  try {
    if (git("rev-parse", "--abbrev-ref", "HEAD") !== "main") return "la branche courante n'est pas main";
    git("fetch", "--quiet", "origin", "main");
    if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/main")) return "main n'est pas au bout de origin/main";
    if (git("status", "--porcelain", "--", "horloge") !== "")
      return "le dossier horloge/ a des changements non enregistrés";
  } catch {
    return "git ne répond pas comme attendu";
  }
  return null;
}
if (!pause) {
  const refus = refusDeploiement();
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
