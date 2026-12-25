// The clock (docs/robot.md, « L'horloge »): a Cloudflare Worker, without any route, run every 15 minutes by its own cron
// trigger, outside GitHub, so that it still runs when GitHub's scheduler does not. Each turn it:
//  - enables again the workflows GitHub turned off after 60 days without activity (state « disabled_inactivity », never one
//    disabled by hand);
//  - reads the runs of the scheduled workflows of sovermap/sovermap, starts again (workflow_dispatch) those GitHub skipped,
//    and cancels a late scheduled run the clock already replaced;
//  - when the day is not published at 08:00 and at 12:00 UTC, asks the workflow « Fraîcheur » for a line in the issue
//    « Collecte du jour en retard ».
// It writes an e-mail in one case only: it can no longer act on GitHub for good (GitHub refuses its application, or the
// Worker has lost its secrets: a key, an application, an installation that only the maintainer can mend), once a week on
// Monday at 07:00 UTC. A key that cannot be read, a request for the token refused as it is made (422) and missing secrets
// count as a refusal; a rate limit (a 403 that says so) never does. Everything else is the robot's to repair, and its
// own issue says it. Its rules: horloge/horaires.mjs, proved by tests/horloge.test.ts.
// It acts as the clock's own GitHub App (Actions: read and write; Metadata: read), installed on this repository only. Its
// secrets (never in this repository): APP_CLIENT_ID, INSTALLATION_ID, CLE_APPLICATION (the App's private key, as GitHub
// gives it, PKCS#1 or PKCS#8), ALERTE_DESTINATION (the maintainer's verified address); its binding ALERTE (send_email, without
// destination_address). It logs counts and names of workflows only, never a secret, never an address.
// Free plan: 50 subrequests and 10 ms of processor a turn. Every subrequest is counted (creerCompteur): the reads (the
// published day, the token, the runs: 28 at the very most with the twelve workflows the clock may start, two tries each)
// always go; the optional work (the list of
// workflows and its enablings, the cancellations, the starts, the day's delay) stops at SOUS_REQUETES_OPTIONNELLES (40) and
// says so in the log; the e-mail is a binding, never refused. 41 at the very most.
import {
  aAnnuler,
  alerteDeLaSemaine,
  aReactiver,
  aRelancer,
  etapeDuRetard,
  HORAIRES,
  refusDefinitif,
  SOUS_REQUETES_OPTIONNELLES,
  statutLu,
  TOUR_MINUTES,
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

/** An answer of GitHub that is not the one expected: its status travels with it (0 when it is not an answer). */
class ErreurHttp extends Error {
  constructor(message, statut) {
    super(message);
    this.statut = statut;
  }
}

/**
 * The subrequests of one turn, counted as they are made (a counter of its own for each turn: a Worker's module lives
 * longer than a turn). `libre()` says whether optional work may still be done.
 */
function creerCompteur() {
  let utilisees = 0;
  return {
    appeler(adresse, init) {
      utilisees += 1;
      return fetch(adresse, init);
    },
    libre: () => utilisees < SOUS_REQUETES_OPTIONNELLES,
    utilisees: () => utilisees,
  };
}

/**
 * The status of an answer as the rules read it (statutLu): a 403 that is only GitHub's rate limit, its headers or its
 * message say so, is read as 429, an outage that ends by itself, never as a refusal.
 */
async function statutDe(r) {
  if (r.status !== 403) return r.status;
  let message = "";
  try {
    message = String(await r.text()).slice(0, 500);
  } catch {
    // no message to read: the headers alone speak
  }
  return statutLu(r.status, {
    retryAfter: r.headers.get("retry-after"),
    restant: r.headers.get("x-ratelimit-remaining"),
    message,
  });
}

const base64url = (octets) =>
  btoa(String.fromCharCode(...new Uint8Array(octets)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const texteBase64url = (texte) => base64url(new TextEncoder().encode(texte));

const longueurDer = (n) => (n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : [0x82, n >> 8, n & 0xff]);

/**
 * A private key given as PKCS#1 (the header of a key as GitHub lets one download it names RSA), wrapped as PKCS#8 (what
 * Web Crypto reads): the same key bytes, in a sequence made of the version, the RSA algorithm and an octet string. The
 * maintainer who has to replace the key then pastes the downloaded file as it is, with no tool to convert it.
 */
export function cleEnPkcs8(pkcs1) {
  const corps = [
    0x02,
    0x01,
    0x00,
    0x30,
    0x0d,
    0x06,
    0x09,
    0x2a,
    0x86,
    0x48,
    0x86,
    0xf7,
    0x0d,
    0x01,
    0x01,
    0x01,
    0x05,
    0x00,
    0x04,
    ...longueurDer(pkcs1.length),
  ];
  const tete = [0x30, ...longueurDer(corps.length + pkcs1.length)];
  const sortie = new Uint8Array(tete.length + corps.length + pkcs1.length);
  sortie.set(tete, 0);
  sortie.set(corps, tete.length);
  sortie.set(pkcs1, tete.length + corps.length);
  return sortie;
}

/**
 * The App's JSON Web Token (RS256, 9 minutes), signed with its private key (PKCS#8 or PKCS#1, PEM). Dated by the clock of the
 * moment, never by the turn's scheduled time: a turn that starts late would get a token already expired, and a false
 * e-mail. A key that cannot be read (badly pasted, empty, an OpenSSH key) is a refusal for good, as GitHub's own 401:
 * no retry mends it, and the Monday e-mail says it.
 */
async function jetonApplication(env) {
  let cle;
  try {
    const corps = env.CLE_APPLICATION.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
    const brut = Uint8Array.from(atob(corps), (c) => c.charCodeAt(0));
    const der = env.CLE_APPLICATION.includes("BEGIN RSA ") ? cleEnPkcs8(brut) : brut;
    cle = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  } catch {
    throw new ErreurHttp("clé de l'application illisible", 401);
  }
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
async function jetonInstallation(env, c) {
  const jwt = await jetonApplication(env);
  const r = await c.appeler(`${API}/app/installations/${env.INSTALLATION_ID}/access_tokens`, {
    method: "POST",
    headers: { ...entetes(jwt), "Content-Type": "application/json" },
    body: JSON.stringify({ repositories: ["sovermap"], permissions: { actions: "write" } }),
  });
  if (r.status !== 201) {
    const statut = await statutDe(r);
    throw new ErreurHttp(`jeton d'installation : HTTP ${statut}`, statut);
  }
  return (await r.json()).token;
}

/**
 * The runs of each scheduled workflow, created in the last day and a half, as the rules read them (100 a page: a burst
 * of trials never pushes the day's run out of the first page). A workflow that cannot be read (renamed, removed) is
 * left out alone, and the rules never start it; GitHub is unreadable when none can be read.
 */
async function lireExecutions(jeton, maintenant, c) {
  const depuis = new Date(maintenant - 36 * HEURE).toISOString().slice(0, 19) + "Z";
  const executions = new Map();
  const statuts = [];
  let lus = 0;
  for (const h of HORAIRES) {
    if (!h.relance) continue;
    const adresse = `${API}/repos/${DEPOT}/actions/workflows/${h.fichier}/runs?per_page=100&created=${encodeURIComponent(`>=${depuis}`)}`;
    let j;
    try {
      const r = await c.appeler(adresse, { headers: entetes(jeton) });
      if (r.status !== 200) {
        const statut = await statutDe(r);
        throw new ErreurHttp(`HTTP ${statut}`, statut);
      }
      j = await r.json();
    } catch (e) {
      statuts.push(e instanceof ErreurHttp ? e.statut : 0);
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
  // None readable: a refusal for good only when every read was refused by such an answer (the application lost its right).
  if (lus === 0) {
    throw new ErreurHttp(
      `aucun workflow lisible (${statuts.length} échecs)`,
      statuts.length > 0 && statuts.every(refusDefinitif) ? (statuts[0] ?? 0) : 0,
    );
  }
  return executions;
}

/**
 * The token and the runs, tried `essais` times: only these two are ever tried again, never a cancellation nor a start,
 * which GitHub may have received even when its answer was lost. When none succeeds, `erreur.definitif` is true if GitHub's
 * last answer was a refusal that no retry mends (refusDefinitif), false for an outage that ends by itself.
 */
async function lireGithub(env, maintenant, essais, c) {
  for (let essai = 1; ; essai += 1) {
    try {
      const jeton = await jetonInstallation(env, c);
      return { jeton, executions: await lireExecutions(jeton, maintenant, c) };
    } catch (e) {
      console.log(`GitHub illisible (essai ${essai}) : ${String(e?.message ?? e).slice(0, 120)}`);
      if (essai >= essais) return { erreur: { definitif: e instanceof ErreurHttp && refusDefinitif(e.statut) } };
      await pause();
    }
  }
}

/**
 * The workflows GitHub turned off after 60 days without activity, enabled again before anything else (a workflow that is
 * turned off takes no start). One list (100 a page), then one call each, REACTIVATIONS_MAX at most (horaires.mjs), while the
 * turn's budget of subrequests allows it: a failure is written to the log and tried again at the next turn, a quarter of
 * an hour later. Never one disabled by hand.
 */
async function reactiver(jeton, c) {
  if (!c.libre()) {
    console.log("sous-requêtes épuisées : aucun workflow réactivé dans ce tour");
    return;
  }
  let liste;
  try {
    const r = await c.appeler(`${API}/repos/${DEPOT}/actions/workflows?per_page=100`, { headers: entetes(jeton) });
    if (r.status !== 200) throw new ErreurHttp(`HTTP ${r.status}`, r.status);
    liste = (await r.json())?.workflows;
  } catch (e) {
    console.log(
      `liste des workflows illisible (${String(e?.message ?? "erreur").slice(0, 40)}), aucun réactivé dans ce tour`,
    );
    return;
  }
  for (const { id, fichier } of aReactiver(liste)) {
    if (!c.libre()) {
      console.log("sous-requêtes épuisées : les réactivations restantes attendent le prochain tour");
      return;
    }
    try {
      const r = await c.appeler(`${API}/repos/${DEPOT}/actions/workflows/${id}/enable`, {
        method: "PUT",
        headers: entetes(jeton),
      });
      if (r.status >= 200 && r.status < 300) {
        console.log(`réactivé : ${fichier}, coupé par GitHub faute d'activité (HTTP ${r.status})`);
      } else {
        console.log(`réactivation refusée (HTTP ${r.status}) : ${fichier}, refaite au prochain tour`);
      }
    } catch {
      console.log(`réactivation : échec (${fichier}), refaite au prochain tour`);
    }
  }
}

/**
 * The cancellations, then the new starts: each sent once, its failure written to the log, never sent again here. Each one
 * only while the turn's budget of subrequests allows it: what is left waits for the next turn, a quarter of an hour later.
 */
async function agir(jeton, maintenant, executions, jourPublie, c) {
  for (const { fichier, id } of aAnnuler(executions)) {
    if (!c.libre()) {
      console.log("sous-requêtes épuisées : les annulations et les départs restants attendent le prochain tour");
      return;
    }
    try {
      const r = await c.appeler(`${API}/repos/${DEPOT}/actions/runs/${id}/cancel`, {
        method: "POST",
        headers: entetes(jeton),
      });
      console.log(`annulé : ${fichier}, départ de GitHub en retard, encore en attente (HTTP ${r.status})`);
    } catch {
      console.log(`annulation : échec (${fichier}), rien n'est refait dans ce tour`);
    }
  }
  for (const { fichier, depart, entrees } of aRelancer(maintenant, executions, jourPublie)) {
    if (!c.libre()) {
      console.log("sous-requêtes épuisées : les départs restants attendent le prochain tour");
      return;
    }
    const heure = new Date(depart).toISOString().slice(11, 16);
    try {
      const r = await c.appeler(`${API}/repos/${DEPOT}/actions/workflows/${fichier}/dispatches`, {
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
 * The published day (« AAAA-MM-JJ », the `date` of the published state), read twice at most; null when it cannot be read.
 * Each failure is written to the log. Errors are never cached: a second try asks GitHub again. The collection's own rule
 * starts it again while that day is not today's (horaires.mjs); without a day, the reading by scheduled times stands.
 */
async function lireEtat(c) {
  for (let essai = 1; essai <= 2; essai += 1) {
    let cause;
    try {
      const r = await c.appeler(ETAT, {
        headers: { "User-Agent": AGENT },
        cf: { cacheTtlByStatus: { "200-299": 60, "300-599": -1 } },
      });
      if (r.status === 200) {
        const etat = await r.json();
        if (typeof etat?.date === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(etat.date)) return etat.date;
        cause = "sans jour publié";
      } else cause = `HTTP ${r.status}`;
    } catch (e) {
      cause = `erreur (${String(e?.name ?? "réseau").slice(0, 40)})`;
    }
    console.log(`état publié illisible (essai ${essai}) : ${cause}`);
    if (essai < 2) await pause();
  }
  return null;
}

/**
 * The day's delay: the line in the issue « Collecte du jour en retard », written by the workflow « Fraîcheur » (the
 * clock's App has no right on issues, only on Actions: it starts the workflow, which writes). Sent once, its failure
 * written to the log, never sent again here.
 */
async function signalerRetard(jeton, etape, c) {
  if (!c.libre()) {
    // A stage is told only in the first quarter of an hour (etapeDuRetard): the next turn will not ask it again, and the
    // next stage, if there is one, will tell the day's delay.
    console.log(
      `retard du jour (${etape} UTC) : sous-requêtes épuisées, la demande n'est pas envoyée (une étape ne se dit qu'au premier quart d'heure de son heure)`,
    );
    return;
  }
  try {
    const r = await c.appeler(`${API}/repos/${DEPOT}/actions/workflows/fraicheur.yml/dispatches`, {
      method: "POST",
      headers: { ...entetes(jeton), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { etape } }),
    });
    console.log(
      r.status >= 200 && r.status < 300
        ? `retard du jour (${etape} UTC) : ligne demandée au workflow Fraîcheur (HTTP ${r.status})`
        : `retard du jour (${etape} UTC) : demande refusée (HTTP ${r.status}), rien n'est refait dans ce tour`,
    );
  } catch {
    console.log(`retard du jour (${etape} UTC) : échec de la demande, rien n'est refait dans ce tour`);
  }
}

/**
 * The only e-mail: the clock can no longer act on GitHub for good, because GitHub refuses its application (its key, the
 * application or its installation on the repository), the key cannot be read, or the Worker has lost its secrets. Said as
 * facts, with the one gesture only the owner of the organisation can make (the key of an application is made in its
 * settings, with the owner's account, and pasted into the Worker's secrets).
 */
function courrielDuRefus() {
  return {
    sujet: "Sovermap : l'horloge ne peut plus agir sur GitHub",
    texte:
      "L'horloge ne peut plus agir sur GitHub : GitHub refuse l'accès de son application (sa clé, l'application ou son installation sur le dépôt), ou la clé collée dans le Worker ne se lit pas, ou le Worker a perdu ses secrets (APP_CLIENT_ID, INSTALLATION_ID, CLE_APPLICATION). Tant que cela dure, l'horloge ne relance plus les départs que GitHub saute et ne réactive plus les workflows qu'il coupe après 60 jours sans activité. Le site continue de se mettre à jour avec le planificateur de GitHub seul, parfois en retard.\n\nSeul le titulaire du compte de l'organisation peut y remédier : dans les réglages de l'organisation sur GitHub, « Developer settings », « GitHub Apps », l'application de l'horloge : vérifier qu'elle est installée sur le dépôt, puis « Generate a private key ». Le fichier de clé reçu se colle tel quel dans le secret CLE_APPLICATION du Worker de l'horloge, dans le tableau de bord de Cloudflare (les réglages du Worker, la section des variables et des secrets). Si les trois secrets ont disparu, APP_CLIENT_ID et INSTALLATION_ID sont à remettre aussi (leurs valeurs se lisent dans les réglages de l'application et de son installation sur GitHub).\n\nCe message revient chaque lundi tant que cela dure.\n",
  };
}

/** An e-mail to the maintainer, by the send_email binding (an address and a name, as Cloudflare's Workers API takes them). */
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
 * One turn of the clock. The published day first (the stages of the day's delay and the collection's rule need it). Then,
 * with GitHub read (twice on the turn of the weekly e-mail and of a stage of the delay): the workflows turned off for
 * inactivity enabled again, then the starts and the cancellations. The e-mail goes after everything else, and only when
 * GitHub refused the application for good. Without any state kept: a turn that Cloudflare would skip at the hour of that
 * e-mail loses it; the next Monday's turn writes it again.
 */
export async function tour(maintenant, env) {
  const c = creerCompteur();
  const date = await lireEtat(c);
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
  const semaine = alerteDeLaSemaine(maintenant);
  // The day not published at 08:00 and at 12:00 UTC: a line in the issue, by the workflow « Fraîcheur ».
  const etape = etapeDuRetard(maintenant, date);
  let jeton = null;
  let refuse = false;
  if (env.APP_CLIENT_ID && env.INSTALLATION_ID && env.CLE_APPLICATION) {
    const lu = await lireGithub(env, maintenant, semaine || etape !== null ? 2 : 1, c);
    if (lu.erreur) refuse = lu.erreur.definitif;
    else {
      jeton = lu.jeton;
      await reactiver(lu.jeton, c);
      await agir(lu.jeton, maintenant, lu.executions, date, c);
    }
  } else {
    // Missing secrets are a refusal too: without them the clock never acts again, and the Monday e-mail says it.
    console.log("horloge sans ses secrets (identifiants ou clé absents) : rien n'est relancé");
    refuse = true;
  }
  if (etape !== null && jeton !== null) await signalerRetard(jeton, etape, c);
  console.log(`sous-requêtes du tour : ${c.utilisees()}`);
  if (semaine && refuse) {
    const { sujet, texte } = courrielDuRefus();
    await ecrire(env, sujet, texte);
  }
}

const horloge = {
  async scheduled(controleur, env, ctx) {
    ctx.waitUntil(tour(controleur.scheduledTime, env));
  },
};

export default horloge;
