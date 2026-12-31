// The rules of the daily and monthly checks, pure: no network, no file, no clock
// (each function takes « maintenant »). scripts/controle/controle.mjs applies them; tests/controle.test.ts checks them.
// Plain JavaScript without any dependency: the checks run with no `npm ci` (their token never meets a package).

/**
 * Every workflow of the repository that starts by itself, at a time or after another one ends: each check enables them
 * all again (the 60-day rule of GitHub). The merge of the updates (fusion-planifiee.yml) starts after the freshness
 * check ends: it is on the list so that a state other than « active » never leaves it off unseen.
 */
export const WORKFLOWS_PLANIFIES = [
  "collecte.yml",
  "fraicheur.yml",
  "archives.yml",
  "copies.yml",
  "annuaire.yml",
  "deploiement.yml",
  "controle-quotidien.yml",
  "controle-mensuel.yml",
  "scorecard.yml",
  "indexnow.yml",
  "rejeu.yml",
  "relecture.yml",
  "rotation.yml",
  "fusion-planifiee.yml",
];

/**
 * What each check does with a scheduled workflow, from its state: an active one is enabled again, as prevention
 * (« enable »); one GitHub disabled for inactivity is enabled again and said (« reactiver »); one disabled by hand is a
 * decision (the collection's politeness lever) and is left as it is (« laisser »), except
 * the workflow of a trial, disabled on purpose to prove the enabling; any other state is read again next time.
 */
export function decisionEntretien(etat, fichier, essai) {
  if (etat === "active") return "enable";
  if (etat === "disabled_inactivity") return "reactiver";
  if (etat === "disabled_manually") return fichier === essai ? "reactiver" : "laisser";
  return "illisible";
}

/** The fixed titles of the issues the checks open (one issue per kind, commented when it is already open). */
export const TITRES = {
  dependabot: "Dependabot : une mise à jour attend",
  certificat: "Certificat du domaine à surveiller",
  production: "Production : probe:prod rouge",
  deploiement: "Déploiement en échec",
  // The same failure when it has lasted a week: the one that sends an e-mail (the other is an issue the robot retries).
  deploiementGele: "Déploiement en échec depuis plus d'une semaine",
  workflows: "Workflow planifié désactivé",
  echeance: "Échéance proche",
  majeure: "Mise à jour majeure en attente",
  donnees: "La branche donnees grossit",
  cache: "Cache des Actions : il se remplit",
  securite: "Next.js ou React : une alerte de sécurité",
  archive: "Archive du mois absente",
  nonConcluant: "Production : contrôle non concluant",
  // Never « rouge »: a probe that could not run says nothing of the production.
  impossible: "Production : contrôle impossible",
  domaine: "Domaine : l'échéance approche",
  pause: "Production : Vercel a mis le projet en pause",
  pages: "Pages clés fermées aux moteurs de recherche",
  poids: "Le poids du déploiement",
  mois: "Contrôle mensuel : points ouverts",
  source: "Source de la collecte : une copie trop vieille",
  entretiens: "Un entretien automatique a échoué",
};

const JOUR = 86_400_000;

/** Whole days from `maintenant` to `date` (an ISO date or date-time); negative once passed. */
export function joursAvant(date, maintenant) {
  return Math.floor((Date.parse(date) - maintenant.getTime()) / JOUR);
}

/** A date as the French write it, JJ/MM/AAAA (UTC). */
export function dateFr(date) {
  const d = new Date(date);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

/**
 * The open pull requests of Dependabot that wait for a reason that lasts. The merge of the updates
 * (.github/workflows/fusion-planifiee.yml) takes the corrective and minor ones of npm by itself, those of the collection
 * after a real trial: a pull request it has not merged yet is no alert by itself. What is said here: a major version (never
 * merged by the robot: it stays open, the site goes on), a check in failure, an update of GitHub Actions (the robot may
 * not touch a workflow: it stays open, nothing is broken, it is harmless, and its age is no alarm), and any other pull
 * request older than 14 days (the merge has not taken it in that time).
 * `prs`: { numero, titre, branche, creee, echecs }. Each reason is a fact, never an instruction.
 */
export function alertesDependabot(prs, maintenant) {
  const alertes = [];
  for (const pr of prs) {
    const raisons = [];
    const actions = pr.branche.startsWith("dependabot/github_actions/");
    if (/\bfrom v?(\d+)\.[\w.-]* to v?(\d+)\./i.test(pr.titre)) {
      const [, avant, apres] = /\bfrom v?(\d+)\.[\w.-]* to v?(\d+)\./i.exec(pr.titre) ?? [];
      if (Number(apres) > Number(avant)) raisons.push("une version majeure : elle reste ouverte, le site continue");
    }
    if (pr.echecs > 0) raisons.push(`${pr.echecs} contrôle(s) en échec`);
    if (actions)
      raisons.push(
        "une mise à jour des actions de GitHub : elle reste ouverte, rien n'est cassé et c'est sans danger ; le robot n'a pas le droit de toucher aux workflows",
      );
    const age = Math.floor((maintenant.getTime() - Date.parse(pr.creee)) / JOUR);
    // A fixed text: an age that changes every day would make each daily comment « new ». An update of the actions waits
    // for the one who may touch a workflow, as long as it takes: its age says nothing.
    if (age > 14 && !actions) raisons.push("ouverte depuis plus de 14 jours");
    if (raisons.length > 0) alertes.push({ numero: pr.numero, titre: pr.titre, raisons });
  }
  return alertes;
}

/**
 * The name that GitHub gives the step of a trial of the collection that waits for its slot (pipeline/creneau.ts): a step
 * with no name of its own is called « Run » and the first line of its script, which is the one that counts the day's
 * collections. That step ends in red, with a sentence, when the slot is not free; the trial is then run again later.
 */
export const ETAPE_DU_CRENEAU = "Run en_cours=$(gh run list";

/**
 * Whether a job ended in red only because its trial was postponed for its slot: at least one step in failure, and every
 * step in failure is the one of the slot. A postponed trial is no failed trial: the check must not count it. Anything
 * else (no list of steps, another step in failure) is a failure. `etapes`: the `steps` of the job as GitHub gives them.
 */
export function essaiReporte(etapes) {
  if (!Array.isArray(etapes)) return false;
  const rouges = etapes.filter((e) => e?.conclusion === "failure" || e?.conclusion === "timed_out");
  return rouges.length > 0 && rouges.every((e) => typeof e.name === "string" && e.name.startsWith(ETAPE_DU_CRENEAU));
}

/**
 * Dependabot pauses its updates of a repository that has at least one of its pull requests open for more than 90 days,
 * when no user merged or closed one, changed dependabot.yml or used an @dependabot command in the last 90 days
 * (GitHub's page « Dependabot updates stopped », read on 19/12/2026). A pull request that stays open (a major version
 * the robot never merges) would end there if nothing else were merged: the daily check closes those older than this many
 * days. Dependabot opens a new one for a newer version only.
 */
export const DEPENDABOT_FERMER_JOURS = 80;

/** The numbers of the pull requests of Dependabot to close now: open for at least DEPENDABOT_FERMER_JOURS days. */
export function dependabotAFermer(prs, maintenant) {
  return prs
    .filter((pr) => Math.floor((maintenant.getTime() - Date.parse(pr.creee)) / JOUR) >= DEPENDABOT_FERMER_JOURS)
    .map((pr) => pr.numero);
}

/** Days between two monthly checks, at most: a warning given at the last check before its time, never after it. */
export const CADENCE_MENSUELLE_JOURS = 31;

/** How a run of a workflow ends in red (a run cancelled or skipped gives no verdict at all). */
const ROUGES = new Set(["failure", "timed_out", "startup_failure"]);
const VERDICTS = new Set(["success", ...ROUGES]);

/**
 * The workflows still red: those whose latest run with a verdict ended in red. A red run that a
 * later run of the same workflow repaired (a day lost, explained, then published) is no point of the monthly issue: it
 * rang for a month. A workflow whose last verdict is red always counts. `runs`: the runs of « main » read from the
 * API (`workflow_id`, `name`, `conclusion`, `created_at`).
 */
export function workflowsEnEchec(runs) {
  const derniere = new Map();
  for (const r of runs) {
    if (!VERDICTS.has(r.conclusion)) continue;
    const vue = derniere.get(r.workflow_id);
    if (vue === undefined || Date.parse(r.created_at) > Date.parse(vue.created_at)) derniere.set(r.workflow_id, r);
  }
  return [...derniere.values()]
    .filter((r) => ROUGES.has(r.conclusion))
    .map((r) => ({ nom: String(r.name), date: String(r.created_at) }))
    .sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0));
}

/**
 * The workflows whose failure nothing else says before the monthly check: the collection and the deployment have their own
 * issues. Each repairs itself at its next turn, unless what it reads is damaged: it would then stop there every time.
 */
export const ENTRETIENS_SANS_ALERTE = ["rejeu.yml", "relecture.yml", "annuaire.yml"];

/**
 * The workflows that failed again and again, even repaired each time (a check that fails every other day): at least
 * `seuil` red runs in the window. Nothing is hidden by the repair of the last one: the monthly issue says it.
 */
export function workflowsFragiles(runs, seuil = 3) {
  const comptes = new Map();
  for (const r of runs) {
    if (!ROUGES.has(r.conclusion)) continue;
    const nom = String(r.name);
    comptes.set(nom, (comptes.get(nom) ?? 0) + 1);
  }
  return [...comptes.entries()]
    .filter(([, echecs]) => echecs >= seuil)
    .map(([nom, echecs]) => ({ nom, echecs }))
    .sort((a, b) => b.echecs - a.echecs || (a.nom < b.nom ? -1 : 1));
}

/**
 * The deadlines of scripts/controle/echeances.json the monthly check warns of: a token or a key at least 30 days
 * before, the end of life of Node.js 90 days. The check runs once a month: a deadline is said as soon as its warning
 * time begins before the next check (31 days left on the 2nd of a month, and no word until 3
 * days were left). A passed deadline is said for one more month at most (one or two checks), then it is dropped, and the
 * issue closes by itself: a date that nobody moves must not ring for ever, and what a passed date breaks has its own issue.
 */
export function alertesEcheances(echeances, maintenant) {
  const delais = { jeton: 30, node: 90 };
  // The token that deploys the site has a window of its own (JETON_VERCEL_ISSUE_JOURS), whatever the cadence.
  const fenetre = (e) =>
    e.id === JETON_VERCEL_ID ? JETON_VERCEL_ISSUE_JOURS : (delais[e.genre] ?? 30) + CADENCE_MENSUELLE_JOURS;
  return echeances
    .filter((e) => e.fin !== null)
    .map((e) => ({ ...e, jours: joursAvant(e.fin, maintenant) }))
    .filter((e) => e.jours >= -CADENCE_MENSUELLE_JOURS && e.jours <= fenetre(e))
    .sort((a, b) => a.jours - b.jours);
}

/**
 * A deadline that only the account's holder can meet (a token to make again in a service's settings): the only kind of
 * the list that sends an e-mail (the monthly workflow's alert job). The token that deploys the site sends it from
 * JETON_VERCEL_COURRIEL_JOURS days before its end (the entry must carry its `jours`, as alertesEcheances gives it).
 * Any other token is an e-mail while its time is near, unless its note says « rien à faire » (it is left to run out); the
 * end of life of Node.js is a piece of work, an issue.
 */
export function echeanceDuTitulaire(echeance) {
  if (echeance.id === JETON_VERCEL_ID)
    return typeof echeance.jours === "number" && echeance.jours <= JETON_VERCEL_COURRIEL_JOURS;
  return echeance.genre === "jeton" && !/rien à faire/i.test(String(echeance.note ?? ""));
}

/**
 * The token that deploys the site (the secret VERCEL_TOKEN) ends on the date of its entry in
 * scripts/controle/echeances.json (`id` « jeton-vercel »): the team-scoped token cannot be asked when it ends, so the
 * date is written down. From JETON_VERCEL_ISSUE_JOURS days before the end, the monthly check says it in the issue of the
 * deadlines; from JETON_VERCEL_COURRIEL_JOURS days, it also writes an e-mail.
 */
export const JETON_VERCEL_ID = "jeton-vercel";
export const JETON_VERCEL_ISSUE_JOURS = 60;
export const JETON_VERCEL_COURRIEL_JOURS = 45;

/**
 * The end of that token, from the Actions variable VERCEL_JETON_FIN (plain text, not a secret) and the file's date: the
 * variable `aucune` says the token has no end (`fin` null: nothing to follow); a date AAAA-MM-JJ replaces the file's;
 * empty or absent keeps the file's; anything else keeps the file's too, and `source` says « illisible » so that the check
 * writes a line (never the value itself).
 */
export function finDuJetonVercel(variable, finDuFichier) {
  const valeur = String(variable ?? "").trim();
  if (valeur === "") return { fin: finDuFichier, source: "fichier" };
  if (valeur === "aucune") return { fin: null, source: "aucune" };
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.test(valeur) ? new Date(`${valeur}T00:00:00Z`) : null;
  if (date !== null && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(valeur)) {
    return { fin: valeur, source: "variable" };
  }
  return { fin: finDuFichier, source: "illisible" };
}

/**
 * A deployment that keeps failing: the issue « Déploiement en échec » (opened by the first failure, commented by the next
 * ones, closed by the first success that probe:prod sees) still open DEPLOIEMENT_BLOQUE_JOURS days after its opening. The
 * robot retries by itself three times a day at most, so a week of failures is no transient fault: the usual causes (the
 * token that deploys revoked or ended, the project paused) are the account holder's to mend.
 */
export const DEPLOIEMENT_BLOQUE_JOURS = 7;
export function deploiementBloque(creee, maintenant) {
  const debut = Date.parse(String(creee ?? ""));
  return Number.isFinite(debut) && maintenant.getTime() - debut >= DEPLOIEMENT_BLOQUE_JOURS * JOUR;
}

/** A certificate that ends in fewer than 20 days (a renewal refused by the CAA records fails silently). */
export function certificatAlerte(fin, maintenant) {
  return joursAvant(fin, maintenant) < 20;
}

/**
 * How long security.txt stays valid after a build, in days: lib/securite-txt.ts says it too (this file runs without
 * npm and cannot import it; a test keeps the two equal).
 */
export const DUREE_SECURITY_TXT_JOURS = 360;

/** The last successful deployment is too old once security.txt expires in fewer than 335 days (25 days of age). */
export function deploiementTropAncien(expires, maintenant) {
  return joursAvant(expires, maintenant) < DUREE_SECURITY_TXT_JOURS - 25;
}

/** The moment of the deployment that wrote a security.txt, from its Expires date. */
export function deploiementDe(expires) {
  return new Date(Date.parse(expires) - DUREE_SECURITY_TXT_JOURS * 86_400_000).toISOString();
}

/**
 * A source of the collection that no longer reads: the day's measurement then keeps its last copy (« de la veille »), and
 * the Quality page says its age. For good (a closed or moved address), nobody else would say it. Unread for this many
 * days, or as soon as no copy is left at all, an issue; it closes by itself when the source reads again. The date of the
 * file itself says nothing here: a producer may leave it as it is for months.
 */
export const SOURCE_NON_LUE_JOURS = 30;

/** The sources of a published state (etat.json, `sources`) that no longer read, each with the days since its last reading or null. */
export function sourcesPerdues(sources) {
  if (!Array.isArray(sources)) return [];
  return sources
    .filter(
      (s) =>
        /^[a-z0-9-]{1,40}$/.test(String(s?.id)) &&
        (s.etat === "en échec" || (s.etat === "de la veille" && Number(s.nonLueDepuisJours) >= SOURCE_NON_LUE_JOURS)),
    )
    .map((s) => ({ id: s.id, jours: s.etat === "en échec" ? null : Number(s.nonLueDepuisJours) }));
}

/** The month a monthly archive holds on the day of a check: the month before (archives.yml, the 1st at 00:13). */
export function moisArchive(maintenant) {
  const d = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 0));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The major versions waiting: the dependencies whose latest major is higher than the one in package.json. */
export function majeuresEnAttente(dependances, dernieres) {
  const majeure = (v) => Number(/^\D*(\d+)/.exec(String(v))?.[1] ?? Number.NaN);
  return Object.entries(dependances)
    .filter(([nom, v]) => dernieres[nom] !== undefined && majeure(dernieres[nom]) > majeure(v))
    .map(([nom, v]) => ({ nom, actuelle: v, derniere: dernieres[nom] }));
}

/**
 * The packages the collection runs on: what pipeline/ imports (dns-packet, hyparquet) and runs under
 * (tsx), with their runtime dependencies in package-lock.json. An update of one of them is merged by the planned merge
 * (.github/workflows/fusion-planifiee.yml), after the day's publication and a real trial: tests/controle.test.ts checks
 * this list against the lock file, and .github/dependabot.yml gives them groups of their own, so they never hold back the
 * others.
 */
export const PAQUETS_DE_LA_COLLECTE = [
  "dns-packet",
  "@leichtgewicht/ip-codec",
  "hyparquet",
  "tsx",
  "esbuild",
  "fsevents",
  "@esbuild/*",
];

/** The Actions cache of a repository holds 10 GB, then evicts the oldest entries: warned at 7 GB. */
export const SEUIL_CACHE_OCTETS = 7_000_000_000;
export const LIMITE_CACHE_OCTETS = 10_000_000_000;

/**
 * The quotas that the token of the Actions can read (docs/quotas.md): over half of a limit, a line in the issue of its
 * own; over 70 %, the robot does what it can undo by itself (the Actions cache: the caches of npm's packages, which the
 * next run rebuilds), and the issue says what it did. No e-mail: nobody can do more than the robot does.
 */
export const SEUIL_MOITIE = 0.5;
export const SEUIL_ALERTE = 0.7;
/** GitHub's own mark for a repository, branch « donnees » included: under 1 GB (docs/quotas.md, section 2). */
export const LIMITE_DEPOT_OCTETS = 1_000_000_000;

/**
 * The only caches the robot deletes to make room over 70 %: those that setup-node makes for npm's packages (key
 * « node-cache- »), rebuilt by the next run that installs them. Never the collection's recent markers and halves
 * (« collecte- »), nor the resolver's image (« knot-resolver- »): a deleted marker would make a day start again.
 */
export const CACHES_JETABLES = ["node-cache-"];

/**
 * CodeQL keeps one database of the code (100 to 140 MB) for each merge on main, and reads only the latest ones: five
 * merges in a day are half a gigabyte. The daily check deletes the older ones.
 */
export const BASES_CODEQL = "codeql-overlay-base-database-";
export const BASES_CODEQL_GARDEES = 2;

/**
 * The databases of CodeQL to delete: all but the latest made (BASES_CODEQL_GARDEES of them). `caches`:
 * { id, key, size_in_bytes, created_at } as the API lists them; an entry whose date cannot be read is never deleted.
 * @returns {{ id: number, octets: number }[]}
 */
export function basesCodeqlASupprimer(caches) {
  return caches
    .filter(
      (c) =>
        Number.isInteger(c?.id) &&
        typeof c.size_in_bytes === "number" &&
        String(c.key).startsWith(BASES_CODEQL) &&
        !Number.isNaN(Date.parse(c.created_at)),
    )
    .sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at) || y.id - x.id)
    .slice(BASES_CODEQL_GARDEES)
    .map((c) => ({ id: c.id, octets: c.size_in_bytes }));
}

/**
 * What the collection leaves in the cache each day (its halves, its marks, its previous day, its second opinion), by the
 * day written in the key. A start reads only its own day and the latest day before it: the older ones serve nothing.
 */
const CACHE_DE_COLLECTE =
  /^collecte-(veille|commencee|tranche-1-complete|tranche-1|tranche-2|second-avis)-(\d{4}-\d{2}-\d{2})-/;
export const CACHES_DE_COLLECTE_JOURS = 3;
/** A trial's caches stay longer: the planned merge may run a failed trial again days later, and it reads its own day. */
export const CACHES_D_ESSAI_JOURS = 7;

/**
 * The caches of the collection to delete: the days more than CACHES_DE_COLLECTE_JOURS before `maintenant` (ms),
 * CACHES_D_ESSAI_JOURS for a trial's, except the two latest days of each kind on main, whatever their age: after a long
 * stop, the collection still finds its previous day.
 * @returns {{ id: number, octets: number }[]}
 */
export function cachesDeCollecteASupprimer(caches, maintenant) {
  const limite = (jours) => new Date(maintenant - jours * 86_400_000).toISOString().slice(0, 10);
  const lus = caches.flatMap((c) => {
    const [, genre, jour] = CACHE_DE_COLLECTE.exec(String(c?.key)) ?? [];
    if (jour === undefined || !Number.isInteger(c.id) || typeof c.size_in_bytes !== "number") return [];
    // A trial's caches (a pull request) are read by no other run: they never count among the latest days.
    return [{ id: c.id, octets: c.size_in_bytes, genre, jour, principale: c.ref === "refs/heads/main" }];
  });
  const gardes = new Set(
    [...new Set(lus.map((c) => c.genre))].flatMap((genre) =>
      [...new Set(lus.filter((c) => c.genre === genre && c.principale).map((c) => c.jour))]
        .sort()
        .slice(-2)
        .map((jour) => `${genre} ${jour}`),
    ),
  );
  return lus
    .filter((c) =>
      c.principale
        ? c.jour < limite(CACHES_DE_COLLECTE_JOURS) && !gardes.has(`${c.genre} ${c.jour}`)
        : c.jour < limite(CACHES_D_ESSAI_JOURS),
    )
    .map(({ id, octets }) => ({ id, octets }));
}

/** The caches of npm's packages that no run has read for this long serve nothing: a merged pull request's, an old lockfile's. */
export const CACHES_NPM_JOURS = 2;

/**
 * The caches of npm's packages (CACHES_JETABLES, 150 MB each) that no run has read for CACHES_NPM_JOURS before
 * `maintenant` (ms). The one in use on main is read every day; a run that misses one makes it again. An entry whose last
 * read cannot be told is never deleted. `caches`: { id, key, size_in_bytes, last_accessed_at } as the API lists them.
 * @returns {{ id: number, octets: number }[]}
 */
export function cachesNpmASupprimer(caches, maintenant) {
  return caches
    .filter(
      (c) =>
        Number.isInteger(c?.id) &&
        typeof c.size_in_bytes === "number" &&
        CACHES_JETABLES.some((p) => String(c.key).startsWith(p)) &&
        Date.parse(c.last_accessed_at) < maintenant - CACHES_NPM_JOURS * 86_400_000,
    )
    .map((c) => ({ id: c.id, octets: c.size_in_bytes }));
}

/**
 * The caches to delete when the Actions cache holds `total` bytes of its `limite`: the ones listed as disposable
 * (CACHES_JETABLES), the least recently read first, and only as many as bring the total back under half of the limit.
 * `caches`: { id, key, size_in_bytes, last_accessed_at } as the API lists them.
 * @returns {{ ids: number[], octets: number }} the identifiers, and the bytes they free
 */
export function cachesAVider(caches, total, limite) {
  const cible = limite * SEUIL_MOITIE;
  let reste = total;
  const ids = [];
  const jetables = caches
    .filter(
      (c) =>
        Number.isInteger(c?.id) &&
        typeof c.size_in_bytes === "number" &&
        CACHES_JETABLES.some((p) => String(c.key).startsWith(p)),
    )
    .sort((x, y) => Date.parse(x.last_accessed_at) - Date.parse(y.last_accessed_at) || x.id - y.id);
  for (const c of jetables) {
    if (reste < cible) break;
    ids.push(c.id);
    reste -= c.size_in_bytes;
  }
  return { ids, octets: total - reste };
}

/** « ok » under half of the limit, « moitie » from half, « alerte » from 70 %. */
export function niveauQuota(octets, limite) {
  if (!(limite > 0) || typeof octets !== "number" || !Number.isFinite(octets)) return "ok";
  const part = octets / limite;
  return part >= SEUIL_ALERTE ? "alerte" : part >= SEUIL_MOITIE ? "moitie" : "ok";
}

/** What the Actions cache holds, in gigabytes, in one decimal: « 3,2 Go ». */
export const gigaoctets = (octets) => `${(octets / 1e9).toFixed(1).replace(".", ",")} Go`;

/**
 * The expiry date of the domain, read from the registry's public answer (RDAP, RFC 9083): the event « expiration » of the
 * JSON, or null when the answer has none or a date that does not read.
 */
export function expirationRdap(reponse) {
  const evenements = Array.isArray(reponse?.events) ? reponse.events : [];
  const e = evenements.find((x) => x?.eventAction === "expiration");
  return typeof e?.eventDate === "string" && !Number.isNaN(Date.parse(e.eventDate))
    ? new Date(Date.parse(e.eventDate)).toISOString()
    : null;
}

/**
 * The domain's renewal is automatic: the registrar (Cloudflare) first tries about 30 days before the end, then three more
 * times if the payment fails (its page « Renew domains », read on 19/12/2026). The date a registry gives moves a year
 * ahead once it has renewed. So: from 45 days before the end, a line in an issue (no e-mail: it is the normal course
 * between 45 and 30 days); under 21 days, the first attempt and its retries have failed, and only the maintainer can pay: one
 * e-mail; under 7 days, a second one.
 */
export const DOMAINE_ISSUE_JOURS = 45;
export const DOMAINE_COURRIEL_JOURS = 21;
export const DOMAINE_DERNIER_COURRIEL_JOURS = 7;

/** « ok », « proche » (an issue), « courriel » (under 21 days) or « dernier » (under 7 days). */
export function niveauDomaine(fin, maintenant) {
  const jours = joursAvant(fin, maintenant);
  if (jours < DOMAINE_DERNIER_COURRIEL_JOURS) return "dernier";
  if (jours < DOMAINE_COURRIEL_JOURS) return "courriel";
  if (jours < DOMAINE_ISSUE_JOURS) return "proche";
  return "ok";
}

/**
 * Has Vercel paused the project (a limit of the team's free plan reached)? A paused production answers 503 with the
 * header « x-vercel-error: DEPLOYMENT_PAUSED » (https://vercel.com/docs/errors/DEPLOYMENT_PAUSED, read on 19/12/2026).
 * Vercel does not resume a paused Hobby team by itself, and only its owner can resume it.
 */
export function pauseVercel(statut, enteteErreur) {
  return statut === 503 && String(enteteErreur ?? "").trim() === "DEPLOYMENT_PAUSED";
}

/** The commit that a page of the production comes from (seven hexadecimal digits), or null when it does not say it. */
export function versionServie(page) {
  return /<meta name="sovermap-version" content="([0-9a-f]{7})"/.exec(String(page))?.[1] ?? null;
}

/** The packages whose security advisories the daily check reads: the framework and the library. */
export const PAQUETS_SECURITE = ["next", "react", "react-dom"];

/**
 * « name@version » of each watched package, from the `dependencies` of package.json (exact versions: a leading ^ ~ = v
 * is dropped); a package whose version cannot be read is left out, and the check says so when none is left.
 */
export function paquetsSurveilles(dependances) {
  return PAQUETS_SECURITE.flatMap((nom) => {
    const brut = typeof dependances?.[nom] === "string" ? dependances[nom] : "";
    const version = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/.exec(brut.replace(/^[~^=v]+/, ""))?.[0];
    return version === undefined ? [] : [`${nom}@${version}`];
  });
}

/**
 * The advisories of GitHub's database (`advisories?affects=…`, answered for the exact versions) that are not withdrawn,
 * one line each (id, severity, a summary of 120 characters at most, the first patched version if the database says).
 * The summary comes from outside: it is shown as text, never read as an instruction.
 */
export function alertesSecurite(avis) {
  if (!Array.isArray(avis)) return [];
  return avis
    .filter((a) => a !== null && typeof a === "object" && typeof a.ghsa_id === "string" && !a.withdrawn_at)
    .map((a) => {
      const resume = String(a.summary ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120);
      const corrigees = (Array.isArray(a.vulnerabilities) ? a.vulnerabilities : [])
        .map((v) => (typeof v?.first_patched_version === "string" ? v.first_patched_version : null))
        .filter((v) => v !== null);
      // One fixing version a line of versions the advisory covers: the one of ours is among them.
      const suite = corrigees.length === 0 ? "" : ` ; versions qui corrigent : ${[...new Set(corrigees)].join(", ")}`;
      return `${a.ghsa_id} (${String(a.severity ?? "gravité inconnue")}) : ${resume}${suite}`;
    });
}
