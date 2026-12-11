// The clock (the owner's point 05, (4); docs/robot.md, « L'horloge »): a Cloudflare Worker, without any route, run
// every 15 minutes by its own cron trigger. It reads the runs of sovermap/sovermap's scheduled workflows, starts again
// (workflow_dispatch) those GitHub skipped, cancels a late scheduled run the clock already replaced, and writes to the
// owner when the last published collection is older than 36 hours, or when GitHub or the published state cannot be
// read (an outage of GitHub Actions included): once per outage for the data's age (after 36 hours, once more after 72), once a day at most for the rest;
// and, since chantier 6 (B.2), when the day is not published at 08:00 UTC (a line in an issue, asked of the workflow
// « Fraîcheur ») and at 12:00 UTC (the same line, and an e-mail). Its rules: horloge/horaires.mjs, proved by
// tests/horloge.test.ts.
// It acts as the GitHub App « sovermap-horloge » (Actions: read and write; Metadata: read), installed on this
// repository only. Its secrets (never in this repository): APP_CLIENT_ID, INSTALLATION_ID, CLE_APPLICATION (the App's
// private key, PKCS#8), ALERTE_DESTINATION (the owner's verified address); its binding ALERTE (send_email, without
// destination_address). It logs counts and names of workflows only, never a secret, never an address.
import {
  aAnnuler,
  alerteDuMatin,
  alerteVieille,
  aRelancer,
  etapeDuRetard,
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
/** The wait before a second try, in the same turn (a turn may last minutes: only its processor time is counted). */
const PAUSE_MS = 1000;
const pause = () => new Promise((fin) => setTimeout(fin, PAUSE_MS));

const base64url = (octets) =>
  btoa(String.fromCharCode(...new Uint8Array(octets)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const texteBase64url = (texte) => base64url(new TextEncoder().encode(texte));

/**
 * The App's JSON Web Token (RS256, 9 minutes), signed with its private key (PKCS#8, PEM). Dated by the clock of the
 * moment, never by the turn's scheduled time: a turn that starts late would get a token already expired, and a false
 * e-mail (the second fresh review of PR 17).
 */
async function jetonApplication(env) {
  const corps = env.CLE_APPLICATION.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(corps), (c) => c.charCodeAt(0));
  const cle = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const iat = Math.floor(Date.now() / 1000) - 60;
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
async function jetonInstallation(env) {
  const jwt = await jetonApplication(env);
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
    let j;
    try {
      const r = await fetch(adresse, { headers: entetes(jeton) });
      if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
      j = await r.json();
    } catch (e) {
      echecs += 1;
      console.log(`${h.fichier} : ${String(e?.message ?? "illisible").slice(0, 40)}, laissé de côté`);
      continue;
    }
    lus += 1;
    executions.set(
      h.fichier,
      (j.workflow_runs ?? []).map((run) => ({
        id: run.id,
        evenement: run.event,
        statut: run.status,
        conclusion: run.conclusion ?? null,
        cree: Date.parse(run.created_at),
        parHorloge: run.triggering_actor?.login === ROBOT || run.actor?.login === ROBOT,
        // How long the run lasted (a refused start or a degraded probe ends in seconds or minutes), null if unreadable.
        dureeMs:
          Number.isFinite(Date.parse(run.updated_at)) && Number.isFinite(Date.parse(run.created_at))
            ? Math.max(0, Date.parse(run.updated_at) - Date.parse(run.created_at))
            : null,
      })),
    );
  }
  if (lus === 0) throw new Error(`aucun workflow lisible (${echecs} échecs)`);
  return executions;
}

/**
 * The token and the runs, tried `essais` times: only these two are ever tried again, never a cancellation nor a start,
 * which GitHub may have received even when its answer was lost (the second fresh review of PR 17). Null if unread.
 */
async function lireGithub(env, maintenant, essais) {
  for (let essai = 1; ; essai += 1) {
    try {
      const jeton = await jetonInstallation(env);
      return { jeton, executions: await lireExecutions(jeton, maintenant) };
    } catch (e) {
      console.log(`GitHub illisible (essai ${essai}) : ${String(e?.message ?? e).slice(0, 120)}`);
      if (essai >= essais) return null;
      await pause();
    }
  }
}

/** The cancellations, then the new starts: each sent once, its failure written to the log, never sent again here. */
async function agir(jeton, maintenant, executions, jourPublie) {
  for (const { fichier, id } of aAnnuler(executions)) {
    try {
      const r = await fetch(`${API}/repos/${DEPOT}/actions/runs/${id}/cancel`, {
        method: "POST",
        headers: entetes(jeton),
      });
      console.log(`annulé : ${fichier}, départ de GitHub en retard, encore en attente (HTTP ${r.status})`);
    } catch {
      console.log(`annulation : échec (${fichier}), rien n'est refait dans ce tour`);
    }
  }
  for (const { fichier, depart, entrees } of aRelancer(maintenant, executions, jourPublie)) {
    const heure = new Date(depart).toISOString().slice(11, 16);
    try {
      const r = await fetch(`${API}/repos/${DEPOT}/actions/workflows/${fichier}/dispatches`, {
        method: "POST",
        headers: { ...entetes(jeton), "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: entrees }),
      });
      console.log(`relancé : ${fichier}, départ de ${heure} UTC (HTTP ${r.status})`);
    } catch {
      console.log(`relance : échec (${fichier}, départ de ${heure} UTC), rien n'est refait dans ce tour`);
    }
  }
}

/**
 * When the last published collection ended (milliseconds), read from the published state, twice at most; or why it
 * could not be read. Each failure is written to the log (the second fresh review of PR 17: a silent failure would
 * silence the e-mail of the data's age). Errors are never cached: a second try asks GitHub again.
 */
async function lireEtat() {
  let cause = "";
  for (let essai = 1; essai <= 2; essai += 1) {
    try {
      const r = await fetch(ETAT, {
        headers: { "User-Agent": AGENT },
        cf: { cacheTtlByStatus: { "200-299": 60, "300-599": -1 } },
      });
      if (r.status === 200) {
        const etat = await r.json();
        const fin = Date.parse(etat?.collecte?.fin ?? "");
        // The published day (« AAAA-MM-JJ »): the collection's own rule starts it again while it is not today (horaires.mjs).
        const date =
          typeof etat?.date === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(etat.date) ? etat.date : null;
        if (Number.isFinite(fin)) return { fin, date, cause: null };
        cause = "sans date de fin de collecte";
      } else cause = `HTTP ${r.status}`;
    } catch (e) {
      cause = `erreur (${String(e?.name ?? "réseau").slice(0, 40)})`;
    }
    console.log(`état publié illisible (essai ${essai}) : ${cause}`);
    if (essai < 2) await pause();
  }
  return { fin: null, date: null, cause };
}

/**
 * The day's delay (chantier 6, B.2): the line in the issue « Collecte du jour en retard », written by the workflow
 * « Fraîcheur » (the clock's App has no right on issues, only on Actions: it starts the workflow, which writes). Sent
 * once, its failure written to the log, never sent again here.
 */
async function signalerRetard(jeton, etape) {
  try {
    const r = await fetch(`${API}/repos/${DEPOT}/actions/workflows/fraicheur.yml/dispatches`, {
      method: "POST",
      headers: { ...entetes(jeton), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { etape } }),
    });
    console.log(`retard du jour (${etape} UTC) : ligne demandée au workflow Fraîcheur (HTTP ${r.status})`);
  } catch {
    console.log(`retard du jour (${etape} UTC) : échec de la demande, rien n'est refait dans ce tour`);
  }
}

/** The e-mail of 12:00 UTC: the day is still not published, with the phrase to paste into Claude Code. */
function courrielDuRetard(date) {
  return {
    sujet: "Sovermap : la collecte du jour n'est pas publiée à 12:00 UTC",
    texte: `À midi (UTC), la collecte du jour n'est pas encore publiée : le dernier jour publié est le ${date}.\n\nL'horloge a déjà relancé ce qu'elle pouvait. Pour que Claude Code cherche la cause et répare, ouvre-le dans le dossier sovermap et écris : vérifie que tout tourne.\n`,
  };
}

/** The morning's e-mail: what the clock cannot read (GitHub, the published state, or both), in one message. */
function courrielDuMatin(pannes) {
  const sujet = pannes.github
    ? pannes.etat
      ? "Sovermap : l'horloge ne lit plus GitHub ni l'état publié"
      : "Sovermap : l'horloge ne lit plus GitHub"
    : "Sovermap : l'horloge ne lit plus l'état publié";
  const parties = [];
  if (pannes.github)
    parties.push(
      "L'horloge de Sovermap n'arrive pas, ce matin, à lire les exécutions de GitHub Actions : elle ne peut pas relancer les départs que GitHub saute.\n\nÀ regarder : la page d'état de GitHub, puis l'application sovermap-horloge et sa clé (docs/robot.md, « L'horloge »).\n",
    );
  if (pannes.etat)
    parties.push(
      `L'horloge de Sovermap n'arrive pas, ce matin, à lire l'état publié des données (etat.json de la branche donnees : ${pannes.etat}) : elle ne peut plus dire si les données vieillissent.\n\nÀ regarder : la dernière exécution de « Collecte » du dépôt, puis docs/robot.md, « L'horloge ».\n`,
    );
  return { sujet, texte: parties.join("\n") };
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
 * (the fresh review of PR 17). At the morning's alert, GitHub is read twice before writing; the published state is
 * always read twice. Without any state kept, a turn that Cloudflare would skip at the very hour of an e-mail loses that
 * e-mail of 36 hours (the one of 72 hours stays; docs/robot.md).
 */
export async function tour(maintenant, env) {
  const { fin, date, cause } = await lireEtat();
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
  const matin = alerteDuMatin(maintenant);
  const pannes = { github: false, etat: fin === null ? cause : null };
  // The day not published at 08:00 and at 12:00 UTC (chantier 6, B.2): the line in the issue, then the e-mail.
  const etape = etapeDuRetard(maintenant, date);
  // The e-mail of 12:00 goes before anything of GitHub's: it depends on the published day alone, so a turn that runs
  // out of time later never loses it (the fresh review of PR 89).
  if (etape === "12h") {
    const { sujet, texte } = courrielDuRetard(date);
    await ecrire(env, sujet, texte);
  }
  let jeton = null;
  if (env.APP_CLIENT_ID && env.INSTALLATION_ID && env.CLE_APPLICATION) {
    const lu = await lireGithub(env, maintenant, matin || etape !== null ? 2 : 1);
    if (lu === null) pannes.github = true;
    else {
      jeton = lu.jeton;
      await agir(lu.jeton, maintenant, lu.executions, date);
    }
  } else {
    console.log("horloge pas encore configurée (identifiants ou clé absents) : seule la fraîcheur est surveillée");
  }
  if (etape !== null && jeton !== null) await signalerRetard(jeton, etape);
  if (matin && (pannes.github || pannes.etat)) {
    const { sujet, texte } = courrielDuMatin(pannes);
    await ecrire(env, sujet, texte);
  }
}

const horloge = {
  async scheduled(controleur, env, ctx) {
    ctx.waitUntil(tour(controleur.scheduledTime, env));
  },
};

export default horloge;
