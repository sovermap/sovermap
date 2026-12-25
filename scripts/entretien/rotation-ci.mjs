// The rotation of the « donnees » branch as the workflow « Rotation » runs it (.github/workflows/rotation.yml,
// docs/rotation-donnees.md). One file, no dependency and no npm install: the only code that meets the robot's key is this
// repository's own, read from « main ».
//   decider   no secret. Reads the repository's size and the running collections with the job's own read token, and writes
//             « faire=oui|non » and the reason to GITHUB_OUTPUT. It never fails the job for a « non ».
//   essai     no secret. A dry run on the public repository: clone, bundle, checks; nothing is written anywhere.
//   ecrire    with the key of the robot's GitHub App (ROTATION_CLE, a secret of the environment « rotation », which only
//             « main » can reach). It makes a token that holds the contents, the issues and the reading of the Actions of
//             this repository and nothing else, archives to a Release, rewrites « donnees » once, and writes an issue that
//             says what was done (or where it stopped). Every step can be redone: a run that fails leaves the branch as it was.
// Never shown: the key, the token, the header that carries it. They never reach a command line, a file or a log line.
import { createPrivateKey, createSign } from "node:crypto";
import { appendFileSync, createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";
import { creneauEssaiLibre } from "../../pipeline/creneau.ts";
import {
  ECART_MIN_JOURS,
  ecritureReelleVoulue,
  masquer,
  rotation,
  rotationNecessaire,
  RotationRefusee,
  SEUIL_OCTETS,
} from "./rotation-donnees.mjs";

export const DEPOT = "sovermap/sovermap";
export const ADRESSES = { api: "https://api.github.com", envois: "https://uploads.github.com" };
const DEPOT_GIT = `https://github.com/${DEPOT}.git`;
/** The workflows that write « donnees »: none may run or wait while the rotation rewrites it. */
export const ECRIVAINS = ["collecte.yml", "rejeu.yml", "annuaire.yml", "relecture.yml", "archives.yml"];
/** What the token of a run may do, and nothing more (the App holds more; the token is made smaller). */
export const DROITS_DU_JETON = { contents: "write", issues: "write", actions: "read" };
const AGENT = "sovermap-rotation";
const MOTIF_ARCHIVE = /^(donnees-archive-\d{4}-\d{2}-\d{2}(?:-[0-9a-f]{7})?)\.(bundle|json)$/;
export const TITRE_ECHEC = "La rotation de la branche donnees s'est arrêtée";
export const TITRE_CLE = "La clé de la rotation de la branche donnees ne passe plus";
/** The GitHub environment that holds the key (docs/rotation-donnees.md, § 10). */
const ENVIRONNEMENT = "rotation";
/** A call to the API that failed (a status, never a body): not a quiet « not now », a human must hear of it. */
export class ErreurApi extends Error {
  name = "ErreurApi";
}
/** A request that gets no answer in this long is cut (the group « donnees-ecriture » is never held by a hung call). */
const DELAI_API_MS = 60_000;
const DELAI_ENVOI_MS = 25 * 60_000;
const CORPS_RELEASE =
  "Archive de l'historique de la branche donnees : un paquet Git (.bundle) et son manifeste (.json). " +
  "ARCHIVE.md, à la racine de la branche donnees, dit comment la relire.";

const mo = (octets) => Math.round(octets / 1e6);
const base64url = (octets) => Buffer.from(octets).toString("base64url");

function entetes(jeton) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${jeton}`,
    "User-Agent": AGENT,
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

/** One call of the API: the status and the JSON body (null when there is none). Never throws for an HTTP status. */
async function appeler({ fetchFn, adresses = ADRESSES }, jeton, methode, chemin, corps) {
  const reponse = await fetchFn(`${adresses.api}${chemin}`, {
    method: methode,
    headers: { ...entetes(jeton), ...(corps === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(corps === undefined ? {} : { body: JSON.stringify(corps) }),
    signal: AbortSignal.timeout(DELAI_API_MS),
  });
  let json = null;
  try {
    json = await reponse.json();
  } catch {
    json = null;
  }
  return { statut: reponse.status, json };
}

// --- reading the repository ----------------------------------------------------------------------------------------

/** GitHub's size of the repository, in kilobytes. */
export async function lireTailleKo(contexte, jeton) {
  const { statut, json } = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}`);
  if (statut !== 200 || typeof json?.size !== "number") {
    throw new RotationRefusee(`la taille du dépôt est illisible (HTTP ${statut}) : rien n'est fait`);
  }
  return json.size;
}

/** Does a collection, a replay, the directory's update or an archive run or wait? Unreadable counts as « yes ». */
export async function collecteEnCours(contexte, jeton) {
  for (const fichier of ECRIVAINS) {
    const { statut, json } = await appeler(
      contexte,
      jeton,
      "GET",
      `/repos/${DEPOT}/actions/workflows/${fichier}/runs?per_page=100`,
    );
    if (statut !== 200 || !Array.isArray(json?.workflow_runs)) {
      throw new RotationRefusee(
        `les exécutions de ${fichier} sont illisibles (HTTP ${statut}) : on suppose qu'une collecte tourne`,
      );
    }
    // A trial of a pull request writes nothing to « donnees ».
    if (json.workflow_runs.some((r) => r.status !== "completed" && r.event !== "pull_request")) return true;
  }
  return false;
}

/**
 * The day of the last rotation (« AAAA-MM-JJ »), read from the ARCHIVE.md at the root of the branch (« Cette branche
 * repart d'un seul commit, le AAAA-MM-JJ. »); null when the branch was never rotated. An unreadable answer stops the day.
 */
export async function derniereRotation(contexte, jeton) {
  const { statut, json } = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/contents/ARCHIVE.md?ref=donnees`);
  if (statut === 404) return null;
  if (statut !== 200 || typeof json?.content !== "string") {
    throw new RotationRefusee(`ARCHIVE.md est illisible (HTTP ${statut}) : rien n'est fait`);
  }
  const texte = Buffer.from(json.content, "base64").toString("utf8");
  const jour = /repart d'un seul commit, le (\d{4}-\d{2}-\d{2})\./.exec(texte)?.[1];
  const date = jour === undefined ? Number.NaN : Date.parse(`${jour}T00:00:00Z`);
  if (!Number.isFinite(date))
    throw new RotationRefusee("ARCHIVE.md ne dit pas la date de la rotation : rien n'est fait");
  return date;
}

/**
 * Is a rotation to be made now? The same answers as the rotation's own checks, read first and cheaply, so that the job that
 * holds the key starts only on a day when it is needed.
 */
export async function decider({ contexte, jeton, maintenant, forcer = false }) {
  const tailleKo = await lireTailleKo(contexte, jeton);
  if (!forcer && !rotationNecessaire({ tailleDepotKo: tailleKo })) {
    return {
      faire: false,
      tailleKo,
      raison: `le dépôt pèse ${mo(tailleKo * 1024)} Mo, sous le seuil de ${mo(SEUIL_OCTETS)} Mo`,
    };
  }
  if (await collecteEnCours(contexte, jeton)) {
    return {
      faire: false,
      tailleKo,
      raison:
        "une collecte, un rejeu, la mise à jour de l'annuaire, la relecture des sources ou une archive tourne ou attend",
    };
  }
  if (!creneauEssaiLibre(maintenant, 0)) {
    return {
      faire: false,
      tailleKo,
      raison: "l'heure d'une collecte (00:00, 03:17, 09:47 ou 15:17 UTC) est trop proche",
    };
  }
  if (!forcer) {
    const derniere = await derniereRotation(contexte, jeton);
    if (derniere !== null) {
      const jours = Math.floor((maintenant.getTime() - derniere) / 86_400_000);
      if (jours < ECART_MIN_JOURS) {
        return {
          faire: false,
          tailleKo,
          raison: `la dernière rotation date de ${jours} jour(s) : pas avant ${ECART_MIN_JOURS} jours`,
        };
      }
    }
  }
  return { faire: true, tailleKo, raison: `le dépôt pèse ${mo(tailleKo * 1024)} Mo : une rotation est due` };
}

// --- the token -----------------------------------------------------------------------------------------------------

/** The App's JSON Web Token (RS256, ten minutes at most), signed with its private key (PEM). */
export function jwtApplication({ cle, clientId, maintenant }) {
  const iat = Math.floor(maintenant.getTime() / 1000) - 60;
  const entete = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const charge = base64url(JSON.stringify({ iat, exp: iat + 540, iss: clientId }));
  const signature = createSign("RSA-SHA256").update(`${entete}.${charge}`).sign(createPrivateKey(cle));
  return `${entete}.${charge}.${base64url(signature)}`;
}

const RANG = { read: 1, write: 2, admin: 3 };

/**
 * An installation token for this repository alone, with the rights asked for alone (DROITS_DU_JETON unless the check of the
 * settings asks to read them). Refuses a token that carries a right that was not asked for, or at a higher level. Errors say
 * a status, never a body.
 */
export async function jetonInstallation({ contexte, cle, clientId, maintenant, droits = DROITS_DU_JETON }) {
  const jwt = jwtApplication({ cle, clientId, maintenant });
  const installation = await appeler(contexte, jwt, "GET", `/repos/${DEPOT}/installation`);
  if (installation.statut !== 200 || typeof installation.json?.id !== "number") {
    throw new ErreurApi(`l'installation de l'application est illisible (HTTP ${installation.statut})`);
  }
  const jeton = await appeler(contexte, jwt, "POST", `/app/installations/${installation.json.id}/access_tokens`, {
    repositories: [DEPOT.split("/")[1]],
    permissions: droits,
  });
  if (jeton.statut === 422) {
    // GitHub refuses a token that asks for a right the application does not hold.
    throw new ErreurApi(
      "l'application n'a pas tous les droits que la rotation demande (contenu et issues en écriture, Actions en lecture) : le jeton est refusé (HTTP 422)",
    );
  }
  if (jeton.statut !== 201 || typeof jeton.json?.token !== "string") {
    throw new ErreurApi(`le jeton de l'installation est refusé (HTTP ${jeton.statut})`);
  }
  for (const [droit, niveau] of Object.entries(jeton.json.permissions ?? {})) {
    if (droit === "metadata") continue;
    const demande = droits[droit];
    if (demande === undefined || (RANG[niveau] ?? 99) > (RANG[demande] ?? 0)) {
      throw new ErreurApi("le jeton porte un droit qui n'a pas été demandé : rien n'est fait");
    }
  }
  if (jeton.json.repository_selection !== undefined && jeton.json.repository_selection !== "selected") {
    throw new ErreurApi("le jeton vaut pour plus que ce dépôt : rien n'est fait");
  }
  return jeton.json.token;
}

/** What Git needs to write to GitHub with the token, as the environment of its processes: never on a command line. */
export function environnementGit(jeton) {
  const entete = `Authorization: Basic ${Buffer.from(`x-access-token:${jeton}`).toString("base64")}`;
  // A transfer that stalls (under 1 kB/s for 5 minutes) is cut, so that a hung network never holds the run for 90 minutes.
  // The clone is quiet: the server may say nothing while it counts the objects, hence the long time.
  return {
    GIT_CONFIG_COUNT: "3",
    GIT_CONFIG_KEY_0: "http.lowSpeedLimit",
    GIT_CONFIG_VALUE_0: "1000",
    GIT_CONFIG_KEY_1: "http.lowSpeedTime",
    GIT_CONFIG_VALUE_1: "300",
    GIT_CONFIG_KEY_2: "http.https://github.com/.extraheader",
    GIT_CONFIG_VALUE_2: entete,
  };
}

// --- the store of Release assets -----------------------------------------------------------------------------------

/**
 * The store of the real run: the Release « donnees-archive-AAAA-MM-JJ », made on the head of « main » (never a tag on
 * « donnees », which would keep the history that is archived), with the bundle and the manifest as assets. An asset is sent
 * as a stream; it comes back by the API, whose redirect to the storage never carries the token.
 */
export function magasinGitHub({ contexte, jeton, cible = "main" }) {
  const adresses = contexte.adresses ?? ADRESSES;
  const etiquetteDe = (nom) => {
    const m = MOTIF_ARCHIVE.exec(nom);
    if (m === null) throw new ErreurApi("le nom d'un fichier du magasin n'est pas celui d'une archive");
    return m[1];
  };
  const release = async (etiquette) => {
    const r = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/releases/tags/${etiquette}`);
    if (r.statut === 404) return null;
    if (r.statut !== 200 || !Array.isArray(r.json?.assets)) {
      throw new ErreurApi(`la Release ${etiquette} est illisible (HTTP ${r.statut})`);
    }
    return r.json;
  };
  return {
    async existe(nom) {
      const rel = await release(etiquetteDe(nom));
      return rel !== null && rel.assets.some((a) => a.name === nom && a.state === "uploaded");
    },
    async deposer(nom, fichier) {
      const etiquette = etiquetteDe(nom);
      let rel = await release(etiquette);
      if (rel === null) {
        const cree = await appeler(contexte, jeton, "POST", `/repos/${DEPOT}/releases`, {
          tag_name: etiquette,
          target_commitish: cible,
          name: etiquette,
          body: CORPS_RELEASE,
          draft: false,
          prerelease: false,
          make_latest: "false",
        });
        if (cree.statut !== 201 || typeof cree.json?.id !== "number") {
          throw new ErreurApi(`la Release ${etiquette} n'a pas pu être créée (HTTP ${cree.statut})`);
        }
        rel = { ...cree.json, assets: cree.json.assets ?? [] };
      }
      // A file of that name left half sent by an earlier run is replaced.
      for (const ancien of rel.assets.filter((a) => a.name === nom)) {
        await appeler(contexte, jeton, "DELETE", `/repos/${DEPOT}/releases/assets/${ancien.id}`);
      }
      const { size } = await stat(fichier);
      const reponse = await contexte.fetchFn(
        `${adresses.envois}/repos/${DEPOT}/releases/${rel.id}/assets?name=${encodeURIComponent(nom)}`,
        {
          method: "POST",
          headers: { ...entetes(jeton), "Content-Type": "application/octet-stream", "Content-Length": String(size) },
          body: Readable.toWeb(createReadStream(fichier)),
          duplex: "half",
          signal: AbortSignal.timeout(DELAI_ENVOI_MS),
        },
      );
      if (reponse.status !== 201) throw new ErreurApi(`l'envoi de ${nom} est refusé (HTTP ${reponse.status})`);
    },
    async recuperer(nom, destination) {
      const rel = await release(etiquetteDe(nom));
      const fichier = rel?.assets.find((a) => a.name === nom && a.state === "uploaded");
      if (fichier === undefined) throw new ErreurApi(`${nom} n'est pas dans la Release`);
      const reponse = await contexte.fetchFn(`${adresses.api}/repos/${DEPOT}/releases/assets/${fichier.id}`, {
        headers: { ...entetes(jeton), Accept: "application/octet-stream" },
        redirect: "follow",
        signal: AbortSignal.timeout(DELAI_ENVOI_MS),
      });
      if (reponse.status !== 200 || reponse.body === null) {
        throw new ErreurApi(`la reprise de ${nom} est refusée (HTTP ${reponse.status})`);
      }
      await pipeline(Readable.fromWeb(reponse.body), createWriteStream(destination));
    },
  };
}

// --- what the issue says ---------------------------------------------------------------------------------------------

/** The issue of a rotation that was made: facts only. */
export function issueDeReussite(rapport, { tailleAvantKo }) {
  const nom = rapport.nom ?? `donnees-archive-${rapport.jour}`;
  const lignes = [
    `La branche donnees a été archivée et recommencée à partir d'un seul commit, le ${rapport.jour}.`,
    "",
    `- Commits archivés : ${rapport.commits}.`,
    `- Archive : la Release \`${nom}\` du dépôt (paquet Git de ${mo(rapport.octetsPaquet ?? 0)} Mo et manifeste), relue et vérifiée avant toute réécriture.`,
    `- Tête avant : \`${rapport.tete}\`. Tête après : \`${rapport.racine}\`.`,
    `- Taille du dépôt lue par GitHub avant la rotation : ${mo(tailleAvantKo * 1024)} Mo. GitHub rend la place à une date qu'il ne donne pas.`,
    `- Étiquettes déplacées sur le nouveau commit : ${rapport.etiquettes?.length ? rapport.etiquettes.join(", ") : "aucune"}.`,
    "",
    "L'arbre du jour est resté identique, hors `ARCHIVE.md`. Un déploiement du site suit.",
  ];
  return { titre: `Rotation de la branche donnees (${rapport.jour})`, corps: lignes.join("\n") };
}

/** The issue of a rotation that stopped: where, and what the branch holds. Never a request to anyone. */
export function issueDEchec(erreur, lignes) {
  const message = masquer(erreur instanceof Error ? erreur.message : "erreur").slice(0, 300);
  const corps = [
    "La rotation de la branche donnees s'est arrêtée.",
    "",
    `Raison : ${message}`,
    "",
    "Ce qui avait été fait avant l'arrêt :",
    ...(lignes.length === 0 ? ["- rien"] : lignes.map((l) => `- ${masquer(l)}`)),
    "",
    "La branche donnees n'est modifiée que par la dernière étape, en une seule poussée : si l'arrêt a eu lieu avant elle, la branche est inchangée. Chaque étape se refait sans dégât : le workflow Rotation recommence au prochain départ et reprend l'archive déjà déposée si elle est entière.",
  ];
  return { titre: TITRE_ECHEC, corps: corps.join("\n") };
}

/** The open issue of that title that a robot wrote (never one a person wrote: a title can be copied), or null. */
async function trouverIssue(contexte, jeton, titre) {
  const liste = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/issues?state=open&per_page=100`);
  if (liste.statut !== 200 || !Array.isArray(liste.json)) return null;
  const issue = liste.json.find(
    (i) => i?.title === titre && i.pull_request === undefined && i.user?.type === "Bot" && typeof i.number === "number",
  );
  return issue === undefined ? null : issue.number;
}

/**
 * An issue that says what was done. A stop is told once and then commented (the same title is never opened twice while it
 * is open); a success is opened and closed at once. Returns the issue's number and whether it was just opened (only a new
 * issue sends the alert e-mail), or null when nothing could be written: the job « signaler » then writes it.
 */
async function ouvrirIssue(contexte, jeton, { titre, corps }, { fermer }) {
  if (!fermer) {
    const existante = await trouverIssue(contexte, jeton, titre);
    if (existante !== null) {
      const commentaire = await appeler(contexte, jeton, "POST", `/repos/${DEPOT}/issues/${existante}/comments`, {
        body: corps,
      });
      return commentaire.statut === 201 ? { numero: existante, nouvelle: false } : null;
    }
  }
  const cree = await appeler(contexte, jeton, "POST", `/repos/${DEPOT}/issues`, { title: titre, body: corps });
  if (cree.statut !== 201 || typeof cree.json?.number !== "number") return null;
  if (fermer) {
    await appeler(contexte, jeton, "PATCH", `/repos/${DEPOT}/issues/${cree.json.number}`, {
      state: "closed",
      state_reason: "completed",
    });
  }
  return { numero: cree.json.number, nouvelle: !fermer };
}

/** What was announced is no longer true: the open issue of that title is closed. */
async function fermerIssues(contexte, jeton, titre) {
  const liste = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/issues?state=open&per_page=100`);
  if (liste.statut !== 200 || !Array.isArray(liste.json)) return;
  for (const issue of liste.json) {
    if (issue?.title === titre && issue.pull_request === undefined && issue.user?.type === "Bot") {
      await appeler(contexte, jeton, "PATCH", `/repos/${DEPOT}/issues/${issue.number}`, {
        state: "closed",
        state_reason: "completed",
      });
    }
  }
}

/** The same, for a step that must never turn a finished rotation red: its failure is written to the log (and gives null). */
async function sansEchec(noter, texte, action) {
  try {
    return await action();
  } catch (erreur) {
    noter(`${texte} : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
    return null;
  }
}

// --- the check of the settings that keep the key safe ------------------------------------------------------------------

/**
 * The key and the settings around it, read (nothing is written): the key is accepted by GitHub and the token has the three
 * rights; the environment « rotation » opens to the branch « main » alone; the ruleset of « donnees » lets the application
 * through, and no other ruleset does. The token is the one of a real rotation (contents, issues, Actions in reading): Actions
 * opens the environment, Metadata the rules; nothing more is asked of the application. Returns the problems (red) and the
 * notices (not red: what could not be read), in plain words.
 * GitHub gives the list of the exceptions of a ruleset only to a token that can write the rules, which this one cannot: when
 * the list is there it is compared whole; when it is not, what GitHub says the application itself can do (« current_user_can_bypass »)
 * is read instead, and the exceptions of other actors are not checked.
 */
export async function verifierReglages({ contexte, cle, clientId, maintenant }) {
  const jwt = jwtApplication({ cle, clientId, maintenant });
  const app = await appeler(contexte, jwt, "GET", "/app");
  if (app.statut !== 200 || typeof app.json?.id !== "number") {
    throw new ErreurApi(`GitHub ne reconnaît plus l'application (HTTP ${app.statut})`);
  }
  // The key works and the three rights are held: this is the token of a real rotation.
  const lecture = await jetonInstallation({ contexte, cle, clientId, maintenant });
  const problemes = [];
  const avis = [];
  const environnement = await appeler(contexte, lecture, "GET", `/repos/${DEPOT}/environments/${ENVIRONNEMENT}`);
  const regle = environnement.json?.deployment_branch_policy;
  if (environnement.statut === 403) {
    problemes.push(
      `l'application ne peut pas lire l'environnement ${ENVIRONNEMENT} (HTTP 403) : son droit Actions en lecture est à vérifier`,
    );
  } else if (environnement.statut !== 200) {
    problemes.push(`l'environnement ${ENVIRONNEMENT} est introuvable (HTTP ${environnement.statut})`);
  } else if (regle?.custom_branch_policies !== true || regle?.protected_branches !== false) {
    problemes.push(`l'environnement ${ENVIRONNEMENT} n'est pas limité à des branches nommées`);
  }
  const politiques = await appeler(
    contexte,
    lecture,
    "GET",
    `/repos/${DEPOT}/environments/${ENVIRONNEMENT}/deployment-branch-policies`,
  );
  const noms = Array.isArray(politiques.json?.branch_policies)
    ? politiques.json.branch_policies.map((p) => `${p?.type ?? "branch"}:${p?.name}`)
    : [];
  if (politiques.statut !== 200) {
    problemes.push(
      `les branches qui ouvrent l'environnement ${ENVIRONNEMENT} ne se lisent pas (HTTP ${politiques.statut})`,
    );
  } else if (noms.length !== 1 || noms[0] !== "branch:main") {
    problemes.push(`l'environnement ${ENVIRONNEMENT} doit n'être ouvert qu'à la branche main`);
  }
  const regles = await appeler(contexte, lecture, "GET", `/repos/${DEPOT}/rulesets?per_page=100`);
  if (regles.statut !== 200 || !Array.isArray(regles.json)) {
    throw new ErreurApi(`les règles du dépôt sont illisibles (HTTP ${regles.statut})`);
  }
  let regleDeDonnees = false;
  let listesAbsentes = 0;
  let sansRien = 0;
  for (const resume of regles.json) {
    const detail = await appeler(contexte, lecture, "GET", `/repos/${DEPOT}/rulesets/${resume.id}`);
    if (detail.statut !== 200) throw new ErreurApi(`une règle du dépôt est illisible (HTTP ${detail.statut})`);
    const refs = detail.json?.conditions?.ref_name?.include ?? [];
    const liste = Array.isArray(detail.json?.bypass_actors) ? detail.json.bypass_actors : null;
    const peut = typeof detail.json?.current_user_can_bypass === "string" ? detail.json.current_user_can_bypass : null;
    const nom = String(detail.json?.name ?? resume.id).slice(0, 80);
    const estLApplication = (e) => e?.actor_type === "Integration" && e?.actor_id === app.json.id;
    const deDonnees =
      refs.includes("refs/heads/donnees") && (detail.json?.rules ?? []).some((r) => r?.type === "non_fast_forward");
    if (deDonnees) regleDeDonnees = true;
    if (liste !== null) {
      const lApplication = liste.filter(estLApplication);
      if (deDonnees) {
        if (liste.length !== 1 || lApplication.length !== 1 || lApplication[0]?.bypass_mode !== "always") {
          problemes.push("la règle de donnees doit laisser passer l'application, et elle seule");
        }
      } else if (lApplication.length > 0) {
        problemes.push(`la règle « ${nom} » laisse passer l'application`);
      }
      continue;
    }
    // The list is not given to this token: what the application itself may do is what GitHub still says.
    listesAbsentes += 1;
    if (peut === null) {
      sansRien += 1;
    } else if (deDonnees) {
      if (peut !== "always") problemes.push("la règle de donnees ne laisse pas passer l'application");
    } else if (peut !== "never") {
      problemes.push(`la règle « ${nom} » laisse passer l'application`);
    }
  }
  if (!regleDeDonnees) problemes.push("la règle qui protège la branche donnees est introuvable");
  if (listesAbsentes > 0) {
    avis.push(
      "GitHub ne donne pas à ce jeton la liste des exceptions des règles : seul ce que l'application peut contourner est lu, pas qui d'autre le peut",
    );
  }
  if (sansRien > 0) {
    avis.push(`l'exception de l'application ne se lit pas sur ${sansRien} règle(s) : GitHub ne dit rien de ses droits`);
  }
  return { problemes, avis };
}

// --- the commands ----------------------------------------------------------------------------------------------------

function ecrireSortie(env, nom, valeur) {
  const fichier = env["GITHUB_OUTPUT"];
  if (fichier) appendFileSync(fichier, `${nom}=${String(valeur).replace(/[\r\n]+/g, " ")}\n`);
}
function resume(env, lignes) {
  const fichier = env["GITHUB_STEP_SUMMARY"];
  if (fichier) appendFileSync(fichier, `${lignes.join("\n")}\n`);
}
/**
 * Tells the job « signaler » that the script itself wrote the issue (so that it writes none), and which one when it is a new
 * one: only a new issue sends the alert e-mail.
 */
function noterIssue(env, ouverte) {
  if (ouverte === null || ouverte === undefined) return;
  ecrireSortie(env, "signalee", "oui");
  if (ouverte.nouvelle) ecrireSortie(env, "nouvelle", ouverte.numero);
}

/**
 * @param {string[]} argv  « decider », « essai », « ecrire » or « cle », then --forcer (a manual start only)
 * @param {object} deps    env, fetchFn, maintenant(), journal(line), adresses, rotation (the rotation itself, for the tests)
 * @returns {Promise<number>} the exit code
 */
export async function principal(argv, deps = {}) {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetchFn ?? fetch;
  const maintenant = deps.maintenant ?? (() => new Date());
  const journal = deps.journal ?? ((ligne) => console.log(ligne));
  const adresses = deps.adresses ?? ADRESSES;
  const contexte = { fetchFn, adresses };
  const [commande, ...options] = argv;
  const forcer = options.includes("--forcer");
  if (options.some((o) => o !== "--forcer") || !["decider", "essai", "ecrire", "cle"].includes(commande ?? "")) {
    journal("usage : rotation-ci.mjs decider | essai | ecrire | cle [--forcer]");
    return 1;
  }

  if (commande === "decider") {
    const jeton = env["GH_TOKEN"];
    if (!jeton) {
      journal("rotation : pas de jeton de lecture, rien n'est décidé");
      ecrireSortie(env, "faire", "non");
      return 1;
    }
    let decision;
    try {
      decision = await decider({ contexte, jeton, maintenant: maintenant(), forcer });
    } catch (erreur) {
      decision = { faire: false, raison: masquer(erreur instanceof Error ? erreur.message : "lecture impossible") };
    }
    ecrireSortie(env, "faire", decision.faire ? "oui" : "non");
    ecrireSortie(env, "raison", decision.raison);
    journal(`rotation : ${decision.faire ? "à faire" : "rien à faire"} : ${decision.raison}`);
    resume(env, [`Rotation : ${decision.faire ? "à faire" : "rien à faire"} : ${decision.raison}.`]);
    return 0;
  }

  if (commande === "essai") {
    try {
      const rapport = await rotation(
        { depot: DEPOT_GIT, ecrire: false, forcer },
        { env, collecteEnCours: async () => false, maintenant, journal },
      );
      resume(env, ["Rotation, essai à blanc : rien n'a été écrit.", "", ...rapport.lignes.map((l) => `- ${l}`)]);
      return 0;
    } catch (erreur) {
      journal(`rotation : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
      return erreur instanceof RotationRefusee ? 0 : 1;
    }
  }

  // « ecrire » and « cle »: the commands that hold the key.
  if (!ecritureReelleVoulue(env) || (commande === "ecrire" && env["ROTATION_CONFIRMEE"] !== "oui")) {
    journal("rotation : ce n'est pas le workflow Rotation de main, ou la confirmation manque : rien n'est fait");
    return 1;
  }
  const cle = env["ROTATION_CLE"];
  const clientId = env["ROTATION_CLIENT_ID"];
  // The key is read once; no process that this one starts inherits it.
  if (env === process.env) delete process.env["ROTATION_CLE"];
  if (!cle || !clientId) {
    journal("rotation : la clé de l'application ou son identifiant client manque : rien n'est fait");
    return 1;
  }
  const lignes = [];
  const noter = (ligne) => {
    lignes.push(ligne);
    journal(ligne);
    // The branch is rewritten from this line on: the site must be deployed again, whatever follows.
    if (/^\(d\)/.test(ligne)) ecrireSortie(env, "faite", "true");
  };
  let jeton = null;
  try {
    if (commande === "cle") {
      const { problemes, avis } = await verifierReglages({ contexte, cle, clientId, maintenant: maintenant() });
      jeton = await jetonInstallation({ contexte, cle, clientId, maintenant: maintenant() });
      journal(`::add-mask::${jeton}`);
      // What the daily decision reads: if one of these cannot be read for weeks, the rotation never starts and nothing says so.
      let tailleKo = null;
      for (const [quoi, lire] of [
        [
          "la taille du dépôt",
          async () => {
            tailleKo = await lireTailleKo(contexte, jeton);
          },
        ],
        ["la date de la dernière rotation", () => derniereRotation(contexte, jeton)],
        ["les exécutions des workflows qui écrivent donnees", () => collecteEnCours(contexte, jeton)],
      ]) {
        try {
          await lire();
        } catch (erreur) {
          problemes.push(`${quoi} ne se lit pas : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
        }
      }
      for (const a of avis) noter(`à noter : ${a}`);
      if (problemes.length > 0) {
        for (const p of problemes) noter(`à corriger : ${p}`);
        resume(env, [
          "La clé de la rotation : à corriger.",
          "",
          ...problemes.map((p) => `- ${p}`),
          ...avis.map((a) => `- (à noter) ${a}`),
        ]);
        const ouverte = await sansEchec(noter, "l'issue n'a pas pu être écrite", () =>
          ouvrirIssue(
            contexte,
            jeton,
            {
              titre: TITRE_CLE,
              corps: [
                "La rotation de la branche donnees ne pourrait pas se faire :",
                "",
                ...problemes.map((p) => `- ${p}`),
              ].join("\n"),
            },
            { fermer: false },
          ),
        );
        noterIssue(env, ouverte);
        return 1;
      }
      noter("la clé, ses trois droits, l'environnement et les règles de la branche donnees sont en ordre");
      resume(env, ["La clé de la rotation : tout est en ordre.", ...avis.map((a) => `- (à noter) ${a}`)]);
      await sansEchec(noter, "l'issue n'a pas pu être fermée", () => fermerIssues(contexte, jeton, TITRE_CLE));
      // A stop of the rotation that nothing closed (the next rotation closes it, weeks later) is moot once the repository is
      // under the threshold: no rotation is due.
      if (tailleKo !== null && !rotationNecessaire({ tailleDepotKo: tailleKo })) {
        await sansEchec(noter, "l'issue d'arrêt n'a pas pu être fermée", () =>
          fermerIssues(contexte, jeton, TITRE_ECHEC),
        );
      }
      return 0;
    }

    jeton = await jetonInstallation({ contexte, cle, clientId, maintenant: maintenant() });
    // Masked in the logs, whatever happens next (GitHub's own masking of a secret does not cover what is derived from it).
    journal(`::add-mask::${jeton}`);
    const entete = environnementGit(jeton);
    journal(`::add-mask::${String(entete["GIT_CONFIG_VALUE_2"]).replace(/^Authorization: Basic /, "")}`);
    Object.assign(process.env, entete);
    const decision = await decider({ contexte, jeton, maintenant: maintenant(), forcer });
    if (!decision.faire) {
      noter(`rien à faire : ${decision.raison}`);
      resume(env, [`Rotation : rien à faire : ${decision.raison}.`]);
      return 0;
    }
    const tailleAvantKo = decision.tailleKo;
    const rapport = await (deps.rotation ?? rotation)(
      {
        depot: DEPOT_GIT,
        ecrire: true,
        magasin: magasinGitHub({ contexte, jeton }),
        forcer,
        tailleDepotKo: tailleAvantKo,
        depotReelAutorise: true,
      },
      { env, collecteEnCours: () => collecteEnCours(contexte, jeton), maintenant, journal: noter },
    );
    if (rapport.statut === "faite") {
      ecrireSortie(env, "faite", "true");
      // Told after the fact: nothing here may turn a finished rotation red.
      await sansEchec(noter, "l'issue n'a pas pu être écrite", () =>
        ouvrirIssue(contexte, jeton, issueDeReussite(rapport, { tailleAvantKo }), { fermer: true }),
      );
      await sansEchec(noter, "les issues d'arrêt n'ont pas pu être fermées", () =>
        fermerIssues(contexte, jeton, TITRE_ECHEC),
      );
      resume(env, ["Rotation faite.", "", ...lignes.map((l) => `- ${l}`)]);
    } else {
      resume(env, [`Rotation : ${rapport.statut}.`, "", ...lignes.map((l) => `- ${l}`)]);
    }
    return 0;
  } catch (erreur) {
    noter(`rotation : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
    resume(env, ["Rotation arrêtée.", "", ...lignes.map((l) => `- ${l}`)]);
    // Only a plain refusal before anything was written (a collection runs, the branch moved, the hour is close) is a quiet
    // « not now »: the next start tries again. Everything else (a call that failed, an archive that does not check, a push
    // the repository refused) is told in an issue, and ends the job in red.
    const ecritureCommencee = lignes.some((l) => /^\([b-e]\)/.test(l));
    const arret = !(erreur instanceof RotationRefusee) || ecritureCommencee;
    if (arret && jeton !== null && commande === "ecrire") {
      const ouverte = await sansEchec(noter, "l'issue d'arrêt n'a pas pu être écrite", () =>
        ouvrirIssue(contexte, jeton, issueDEchec(erreur, lignes), { fermer: false }),
      );
      noterIssue(env, ouverte);
    }
    return arret ? 1 : 0;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  principal(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (erreur) => {
      console.error(`rotation : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
      process.exitCode = 1;
    },
  );
}
