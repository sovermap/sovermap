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
export const ECRIVAINS = ["collecte.yml", "rejeu.yml", "annuaire.yml", "archives.yml"];
/** What the token of a run may do, and nothing more (the App holds more; the token is made smaller). */
export const DROITS_DU_JETON = { contents: "write", issues: "write", actions: "read" };
const AGENT = "sovermap-rotation";
const MOTIF_ARCHIVE = /^(donnees-archive-\d{4}-\d{2}-\d{2})\.(bundle|json)$/;
const TITRE_ECHEC = "La rotation de la branche donnees s'est arrêtée";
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

/** The date (ms) of the last archive's Release, or null. */
export async function derniereArchive(contexte, jeton) {
  const { statut, json } = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/releases?per_page=100`);
  if (statut !== 200 || !Array.isArray(json)) {
    throw new RotationRefusee(`les Releases sont illisibles (HTTP ${statut}) : rien n'est fait`);
  }
  const dates = json
    .filter((r) => typeof r?.tag_name === "string" && r.tag_name.startsWith("donnees-archive-"))
    .map((r) => Date.parse(r.published_at ?? r.created_at ?? ""))
    .filter(Number.isFinite);
  return dates.length === 0 ? null : Math.max(...dates);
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
      raison: "une collecte, un rejeu, la mise à jour de l'annuaire ou une archive tourne ou attend",
    };
  }
  if (!creneauEssaiLibre(maintenant, 0)) {
    return { faire: false, tailleKo, raison: "l'heure d'une collecte (03:17, 09:47 ou 15:17 UTC) est trop proche" };
  }
  if (!forcer) {
    const derniere = await derniereArchive(contexte, jeton);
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

/**
 * An installation token for this repository alone, with DROITS_DU_JETON alone. Refuses a token that carries a right that
 * was not asked for. Errors say a status, never a body.
 */
export async function jetonInstallation({ contexte, cle, clientId, maintenant }) {
  const jwt = jwtApplication({ cle, clientId, maintenant });
  const installation = await appeler(contexte, jwt, "GET", `/repos/${DEPOT}/installation`);
  if (installation.statut !== 200 || typeof installation.json?.id !== "number") {
    throw new RotationRefusee(`l'installation de l'application est illisible (HTTP ${installation.statut})`);
  }
  const jeton = await appeler(contexte, jwt, "POST", `/app/installations/${installation.json.id}/access_tokens`, {
    repositories: [DEPOT.split("/")[1]],
    permissions: DROITS_DU_JETON,
  });
  if (jeton.statut !== 201 || typeof jeton.json?.token !== "string") {
    throw new RotationRefusee(`le jeton de l'installation est refusé (HTTP ${jeton.statut})`);
  }
  for (const [droit, niveau] of Object.entries(jeton.json.permissions ?? {})) {
    if (droit === "metadata") continue;
    const demande = DROITS_DU_JETON[droit];
    if (demande === undefined || (niveau === "write" && demande !== "write")) {
      throw new RotationRefusee("le jeton porte un droit qui n'a pas été demandé : rien n'est fait");
    }
  }
  return jeton.json.token;
}

/** What Git needs to write to GitHub with the token, as the environment of its processes: never on a command line. */
export function environnementGit(jeton) {
  const entete = `Authorization: Basic ${Buffer.from(`x-access-token:${jeton}`).toString("base64")}`;
  return {
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
    GIT_CONFIG_VALUE_0: entete,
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
    if (m === null) throw new RotationRefusee("le nom d'un fichier du magasin n'est pas celui d'une archive");
    return m[1];
  };
  const release = async (etiquette) => {
    const r = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/releases/tags/${etiquette}`);
    if (r.statut === 404) return null;
    if (r.statut !== 200 || !Array.isArray(r.json?.assets)) {
      throw new RotationRefusee(`la Release ${etiquette} est illisible (HTTP ${r.statut})`);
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
          throw new RotationRefusee(`la Release ${etiquette} n'a pas pu être créée (HTTP ${cree.statut})`);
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
        },
      );
      if (reponse.status !== 201) throw new RotationRefusee(`l'envoi de ${nom} est refusé (HTTP ${reponse.status})`);
    },
    async recuperer(nom, destination) {
      const rel = await release(etiquetteDe(nom));
      const fichier = rel?.assets.find((a) => a.name === nom && a.state === "uploaded");
      if (fichier === undefined) throw new RotationRefusee(`${nom} n'est pas dans la Release`);
      const reponse = await contexte.fetchFn(`${adresses.api}/repos/${DEPOT}/releases/assets/${fichier.id}`, {
        headers: { ...entetes(jeton), Accept: "application/octet-stream" },
        redirect: "follow",
      });
      if (reponse.status !== 200 || reponse.body === null) {
        throw new RotationRefusee(`la reprise de ${nom} est refusée (HTTP ${reponse.status})`);
      }
      await pipeline(Readable.fromWeb(reponse.body), createWriteStream(destination));
    },
  };
}

// --- what the issue says ---------------------------------------------------------------------------------------------

/** The issue of a rotation that was made: facts only. */
export function issueDeReussite(rapport, { tailleAvantKo }) {
  const nom = `donnees-archive-${rapport.jour}`;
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

async function ouvrirIssue(contexte, jeton, { titre, corps }, { fermer }) {
  const cree = await appeler(contexte, jeton, "POST", `/repos/${DEPOT}/issues`, { title: titre, body: corps });
  if (cree.statut !== 201 || typeof cree.json?.number !== "number") return null;
  if (fermer) {
    await appeler(contexte, jeton, "PATCH", `/repos/${DEPOT}/issues/${cree.json.number}`, {
      state: "closed",
      state_reason: "completed",
    });
  }
  return cree.json.number;
}

/** A rotation went well: the issues that announced a stop are closed, they are no longer true. */
async function fermerIssuesDEchec(contexte, jeton) {
  const liste = await appeler(contexte, jeton, "GET", `/repos/${DEPOT}/issues?state=open&per_page=100`);
  if (liste.statut !== 200 || !Array.isArray(liste.json)) return;
  for (const issue of liste.json) {
    if (issue?.title === TITRE_ECHEC && issue.pull_request === undefined) {
      await appeler(contexte, jeton, "PATCH", `/repos/${DEPOT}/issues/${issue.number}`, {
        state: "closed",
        state_reason: "completed",
      });
    }
  }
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
 * @param {string[]} argv  « decider », « essai » or « ecrire », then --forcer (a manual start only)
 * @param {object} deps    env, fetchFn, maintenant(), journal(line)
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
  if (options.some((o) => o !== "--forcer") || !["decider", "essai", "ecrire"].includes(commande ?? "")) {
    journal("usage : rotation-ci.mjs decider | essai | ecrire [--forcer]");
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

  // ecrire: the only command that holds the key.
  if (!ecritureReelleVoulue(env) || env["ROTATION_CONFIRMEE"] !== "oui") {
    journal("rotation : ce n'est pas le workflow Rotation de main, ou la confirmation manque : rien n'est écrit");
    return 1;
  }
  const cle = env["ROTATION_CLE"];
  const clientId = env["ROTATION_CLIENT_ID"];
  if (!cle || !clientId) {
    journal("rotation : la clé de l'application ou son identifiant client manque : rien n'est écrit");
    return 1;
  }
  const lignes = [];
  const noter = (ligne) => {
    lignes.push(ligne);
    journal(ligne);
  };
  let jeton = null;
  try {
    jeton = await jetonInstallation({ contexte, cle, clientId, maintenant: maintenant() });
    // Masked in the logs, whatever happens next (GitHub's own masking of a secret does not cover what is derived from it).
    journal(`::add-mask::${jeton}`);
    const entete = environnementGit(jeton);
    journal(
      `::add-mask::${Object.values(entete)
        .at(-1)
        ?.replace(/^Authorization: Basic /, "")}`,
    );
    Object.assign(process.env, entete);
    const decision = await decider({ contexte, jeton, maintenant: maintenant(), forcer });
    if (!decision.faire) {
      noter(`rien à faire : ${decision.raison}`);
      resume(env, [`Rotation : rien à faire : ${decision.raison}.`]);
      return 0;
    }
    const tailleAvantKo = decision.tailleKo;
    const rapport = await rotation(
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
      await ouvrirIssue(contexte, jeton, issueDeReussite(rapport, { tailleAvantKo }), { fermer: true });
      await fermerIssuesDEchec(contexte, jeton);
      resume(env, ["Rotation faite.", "", ...lignes.map((l) => `- ${l}`)]);
    } else {
      resume(env, [`Rotation : ${rapport.statut}.`, "", ...lignes.map((l) => `- ${l}`)]);
    }
    return 0;
  } catch (erreur) {
    const refus = erreur instanceof RotationRefusee;
    noter(`rotation : ${masquer(erreur instanceof Error ? erreur.message : "erreur")}`);
    resume(env, ["Rotation arrêtée.", "", ...lignes.map((l) => `- ${l}`)]);
    // A refusal before anything was written (a collection runs, the branch moved, the hour is close) is a normal « not now »:
    // the next start tries again. Anything else (an archive that does not check, a push the repository refused, an unreadable
    // API) is told in an issue.
    const ecritureCommencee = lignes.some((l) => /^\([b-e]\)/.test(l));
    const arret = !refus || ecritureCommencee;
    if (arret && jeton !== null) {
      try {
        await ouvrirIssue(contexte, jeton, issueDEchec(erreur, lignes), { fermer: false });
      } catch {
        noter("rotation : l'issue d'échec n'a pas pu être écrite");
      }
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
