// The clock (the owner's point 05, (4); docs/robot.md, « L'horloge »): a Cloudflare Worker, without any route, run
// every 15 minutes by its own cron trigger. It reads the runs of sovermap/sovermap's scheduled workflows, starts again
// (workflow_dispatch) those GitHub skipped, cancels a late scheduled run the clock already replaced, and writes to the
// owner when the last published collection is older than 36 hours, or when GitHub cannot be read (an outage of GitHub
// Actions included): once a day at most for each. Its rules: horloge/horaires.mjs, proved by tests/horloge.test.ts.
// It acts as the GitHub App « sovermap-horloge » (Actions: read and write; Metadata: read), installed on this
// repository only. Its secrets (never in this repository): APP_CLIENT_ID, INSTALLATION_ID, CLE_APPLICATION (the App's
// private key, PKCS#8), ALERTE_DESTINATION (the owner's verified address); its binding ALERTE (send_email, without
// destination_address). It logs counts and names of workflows only, never a secret, never an address.
import {
  aAnnuler,
  alerteGithub,
  alerteVieille,
  aRelancer,
  HORAIRES,
  TOUR_MINUTES,
  VIEILLE_HEURES,
} from "./horaires.mjs";

const DEPOT = "sovermap/sovermap";
const API = "https://api.github.com";
const ETAT = "https://raw.githubusercontent.com/sovermap/sovermap/donnees/etat.json";
const AGENT = "sovermap-horloge";
const ROBOT = "sovermap-horloge[bot]";
const EXPEDITEUR = { email: "alertes@sovermap.com", name: "Sovermap" };
const HEURE = 3_600_000;

const base64url = (octets) =>
  btoa(String.fromCharCode(...new Uint8Array(octets)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const texteBase64url = (texte) => base64url(new TextEncoder().encode(texte));

/** The App's JSON Web Token (RS256, 9 minutes), signed with its private key (PKCS#8, PEM). */
async function jetonApplication(env, maintenant) {
  const corps = env.CLE_APPLICATION.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(corps), (c) => c.charCodeAt(0));
  const cle = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const iat = Math.floor(maintenant / 1000) - 60;
  const entete = texteBase64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const charge = texteBase64url(JSON.stringify({ iat, exp: iat + 540, iss: env.APP_CLIENT_ID }));
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cle, new TextEncoder().encode(`${entete}.${charge}`));
  return `${entete}.${charge}.${base64url(signature)}`;
}

const entetes = (jeton) => ({
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${jeton}`,
  "User-Agent": AGENT,
  "X-GitHub-Api-Version": "2022-11-28",
});

/** An installation token for this repository alone, with the Actions permission alone. */
async function jetonInstallation(env, maintenant) {
  const jwt = await jetonApplication(env, maintenant);
  const r = await fetch(`${API}/app/installations/${env.INSTALLATION_ID}/access_tokens`, {
    method: "POST",
    headers: { ...entetes(jwt), "Content-Type": "application/json" },
    body: JSON.stringify({ repositories: ["sovermap"], permissions: { actions: "write" } }),
  });
  if (r.status !== 201) throw new Error(`jeton d'installation : HTTP ${r.status}`);
  return (await r.json()).token;
}

/**
 * The runs of each scheduled workflow, created in the last day and a half, as the rules read them (100 a page: a burst
 * of trials never pushes the day's run out of the first page). A workflow that cannot be read (renamed, removed) is
 * left out alone, and the rules never start it; GitHub is unreadable when none can be read.
 */
async function lireExecutions(jeton, maintenant) {
  const depuis = new Date(maintenant - 36 * HEURE).toISOString().slice(0, 19) + "Z";
  const executions = new Map();
  let echecs = 0;
  let lus = 0;
  for (const h of HORAIRES) {
    if (!h.relance) continue;
    const adresse = `${API}/repos/${DEPOT}/actions/workflows/${h.fichier}/runs?per_page=100&created=${encodeURIComponent(`>=${depuis}`)}`;
    const r = await fetch(adresse, { headers: entetes(jeton) });
    if (r.status !== 200) {
      echecs += 1;
      console.log(`${h.fichier} : HTTP ${r.status}, laissé de côté`);
      continue;
    }
    lus += 1;
    const j = await r.json();
    executions.set(
      h.fichier,
      (j.workflow_runs ?? []).map((run) => ({
        id: run.id,
        evenement: run.event,
        statut: run.status,
        conclusion: run.conclusion ?? null,
        cree: Date.parse(run.created_at),
        parHorloge: run.triggering_actor?.login === ROBOT || run.actor?.login === ROBOT,
      })),
    );
  }
  if (lus === 0) throw new Error(`aucun workflow lisible (${echecs} échecs)`);
  return executions;
}

/** GitHub's part of a turn: the token, the runs, the cancellations, then the new starts. */
async function partieGithub(env, maintenant) {
  const jeton = await jetonInstallation(env, maintenant);
  const executions = await lireExecutions(jeton, maintenant);
  for (const { fichier, id } of aAnnuler(executions)) {
    const r = await fetch(`${API}/repos/${DEPOT}/actions/runs/${id}/cancel`, {
      method: "POST",
      headers: entetes(jeton),
    });
    console.log(`annulé : ${fichier}, départ de GitHub en retard, encore en attente (HTTP ${r.status})`);
  }
  for (const { fichier, depart, entrees } of aRelancer(maintenant, executions)) {
    const r = await fetch(`${API}/repos/${DEPOT}/actions/workflows/${fichier}/dispatches`, {
      method: "POST",
      headers: { ...entetes(jeton), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: entrees }),
    });
    console.log(
      `relancé : ${fichier}, départ de ${new Date(depart).toISOString().slice(11, 16)} UTC (HTTP ${r.status})`,
    );
  }
}

/** When the last published collection ended (milliseconds), read from the published state; null if unread. */
async function finDeLaCollecte() {
  try {
    const r = await fetch(ETAT, { headers: { "User-Agent": AGENT }, cf: { cacheTtl: 60 } });
    if (r.status !== 200) return null;
    const fin = Date.parse((await r.json())?.collecte?.fin ?? "");
    return Number.isFinite(fin) ? fin : null;
  } catch {
    return null;
  }
}

/** An e-mail to the owner, by the send_email binding (an address and a name, as Cloudflare's Workers API takes them). */
async function ecrire(env, sujet, texte) {
  if (!env.ALERTE || !env.ALERTE_DESTINATION) {
    console.log("alerte : liaison ou adresse absente, rien n'est envoyé");
    return;
  }
  try {
    const r = await env.ALERTE.send({ to: env.ALERTE_DESTINATION, from: EXPEDITEUR, subject: sujet, text: texte });
    console.log(`alerte envoyée : ${sujet} (${r?.messageId ? "identifiant reçu" : "sans identifiant"})`);
  } catch (e) {
    console.log(`alerte : échec (${e?.code ?? "?"})`);
  }
}

/**
 * One turn of the clock. The data's age first: a turn that GitHub's part makes run out of time never loses that e-mail
 * (the fresh review of PR 17). A failed reading of GitHub at the alert's hour is tried once more before writing.
 */
export async function tour(maintenant, env) {
  const fin = await finDeLaCollecte();
  if (alerteVieille(maintenant, fin)) {
    const heures = Math.floor((maintenant - fin) / HEURE);
    await ecrire(
      env,
      "Sovermap : les données ont plus de 36 heures",
      `La dernière collecte publiée de Sovermap s'est terminée le ${new Date(fin).toISOString().slice(0, 16).replace("T", " à ")} UTC, il y a ${heures} heures (plus de ${VIEILLE_HEURES}).\n\nÀ regarder : les exécutions de « Collecte » du dépôt, et la page d'état de GitHub (docs/urgence.md).\n`,
    );
  }
  // A one-off trial of the e-mail (scripts/horloge/deployer.mjs --essai-courriel): in the turn of the hour it names.
  if (
    typeof env.ESSAI_COURRIEL === "string" &&
    new Date(maintenant).toISOString().slice(0, 13) === env.ESSAI_COURRIEL
  ) {
    if (new Date(maintenant).getUTCMinutes() < TOUR_MINUTES) {
      await ecrire(
        env,
        "Sovermap : essai de l'horloge",
        "L'horloge de Sovermap sait vous écrire. Aucune action n'est demandée.\n",
      );
    }
  }
  if (!(env.APP_CLIENT_ID && env.INSTALLATION_ID && env.CLE_APPLICATION)) {
    console.log("horloge pas encore configurée (identifiants ou clé absents) : seule la fraîcheur est surveillée");
    return;
  }
  for (let essai = 1; essai <= 2; essai += 1) {
    try {
      await partieGithub(env, maintenant);
      return;
    } catch (e) {
      console.log(`GitHub illisible (essai ${essai}) : ${String(e?.message ?? e).slice(0, 120)}`);
      if (!alerteGithub(maintenant)) return;
    }
  }
  await ecrire(
    env,
    "Sovermap : l'horloge ne lit plus GitHub",
    "L'horloge de Sovermap n'arrive pas, ce matin, à lire les exécutions de GitHub Actions : elle ne peut pas relancer les départs que GitHub saute.\n\nÀ regarder : la page d'état de GitHub, puis l'application sovermap-horloge et sa clé (docs/robot.md, « L'horloge »).\n",
  );
}

const horloge = {
  async scheduled(controleur, env, ctx) {
    ctx.waitUntil(tour(controleur.scheduledTime, env));
  },
};

export default horloge;
