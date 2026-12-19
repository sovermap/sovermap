// The rules of the daily and monthly checks (brief of chantier 3, A.5 and E.7), pure: no network, no file, no clock
// (each function takes « maintenant »). scripts/controle/controle.mjs applies them; tests/controle.test.ts checks them.
// Plain JavaScript without any dependency: the checks run with no `npm ci` (their token never meets a package).

/** Every scheduled workflow of the repository: each check enables them all again (E.7; the 60-day rule of GitHub). */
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
  "rotation.yml",
];

/**
 * What each check does with a scheduled workflow (E.7), from its state: an active one is enabled again, as prevention
 * (« enable »); one GitHub disabled for inactivity is enabled again and said (« reactiver »); one disabled by hand is a
 * decision (the collection's politeness lever, point 17 of chantier 2, § 3) and is left as it is (« laisser »), except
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
  workflows: "Workflow planifié désactivé",
  echeance: "Échéance proche",
  majeure: "Mise à jour majeure en attente",
  donnees: "La branche donnees grossit",
  cache: "Cache des Actions : il se remplit",
  securite: "Next.js ou React : une alerte de sécurité",
  archive: "Archive du mois absente",
  nonConcluant: "Production : contrôle non concluant",
  // Never « rouge »: a probe that could not run says nothing of the production (the second review of PR 5).
  impossible: "Production : contrôle impossible",
};

/** The one sentence the owner copies into the work session (E.7). */
export const geste = (numero) => `Dans ta session de travail du dépôt, écris : regarde l'issue n° ${numero}.`;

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
 * The open pull requests of Dependabot that need someone (A.5): a major version (never proposed for a version
 * update, so a security update), a check in failure, an npm update whose automatic merge is off while the merge
 * workflow exists, every update of GitHub Actions (the maintainer merges them: GITHUB_TOKEN may not touch workflows), and
 * any pull request older than 14 days. `prs`: { numero, titre, branche, creee, fusionAuto, echecs }.
 */
export function alertesDependabot(prs, maintenant, fusionAutomatique) {
  const alertes = [];
  for (const pr of prs) {
    const raisons = [];
    const actions = pr.branche.startsWith("dependabot/github_actions/");
    if (/\bfrom v?(\d+)\.[\w.-]* to v?(\d+)\./i.test(pr.titre)) {
      const [, avant, apres] = /\bfrom v?(\d+)\.[\w.-]* to v?(\d+)\./i.exec(pr.titre) ?? [];
      if (Number(apres) > Number(avant)) raisons.push("une version majeure");
    }
    if (pr.echecs > 0) raisons.push(`${pr.echecs} contrôle(s) en échec`);
    if (actions) raisons.push("une mise à jour des actions de GitHub, que seul le mainteneur fusionne");
    else if (fusionAutomatique && !pr.fusionAuto) {
      raisons.push(
        touchePipeline(pr.branche)
          ? "elle touche ce sur quoi la collecte tourne : sa fusion attend la publication du jour et un essai réel (règle 0.5), puis le mainteneur la fusionne"
          : "sa fusion automatique est éteinte",
      );
    }
    const age = Math.floor((maintenant.getTime() - Date.parse(pr.creee)) / JOUR);
    // A fixed text: an age that changes every day would make each daily comment « new », an e-mail a day.
    if (age > 14) raisons.push("ouverte depuis plus de 14 jours");
    if (raisons.length > 0) alertes.push({ numero: pr.numero, titre: pr.titre, raisons });
  }
  return alertes;
}

/** Days between two monthly checks, at most: a warning given at the last check before its time, never after it. */
export const CADENCE_MENSUELLE_JOURS = 31;

/** How a run of a workflow ends in red (a run cancelled or skipped gives no verdict at all). */
const ROUGES = new Set(["failure", "timed_out", "startup_failure"]);
const VERDICTS = new Set(["success", ...ROUGES]);

/**
 * The workflows still red (C.3 of chantier 4): those whose latest run with a verdict ended in red. A red run that a
 * later run of the same workflow repaired (a day lost, explained, then published) is no point of the bulletin: it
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
 * The workflows that failed again and again, even repaired each time (a check that fails every other day): at least
 * `seuil` red runs in the window. Nothing is hidden by the repair of the last one: the monthly bulletin says it.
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
 * Has the monthly bulletin already gone this month (a start by the clock after a skipped one, then GitHub's own late
 * run, as on 02/12 and 03/12/2026)? `autres`: the other runs of the monthly check that ended well, with their creation
 * date; the current run is not among them. A second bulletin in a month says nothing new: only the first goes.
 */
export function bulletinDejaEnvoye(autres, maintenant) {
  const mois = maintenant.toISOString().slice(0, 7);
  return autres.some(
    (r) => String(r.created_at).slice(0, 7) === mois && Date.parse(r.created_at) < maintenant.getTime(),
  );
}

/**
 * The deadlines of scripts/controle/echeances.json the monthly check warns of (E.7): a token or a key at least 30 days
 * before, the domain's renewal 60 days, the end of life of Node.js 90 days, a source read by hand (IPtoASN) 30 days. The check runs once a month: a deadline is
 * said as soon as its warning time begins before the next check (the fresh review of PR 5: 31 days left on the 2nd of
 * a month, and no word until 3 days were left). Passed deadlines too.
 */
export function alertesEcheances(echeances, maintenant) {
  const delais = { jeton: 30, domaine: 60, node: 90, source: 30 };
  return echeances
    .filter((e) => e.fin !== null)
    .map((e) => ({ ...e, jours: joursAvant(e.fin, maintenant) }))
    .filter((e) => e.jours <= (delais[e.genre] ?? 30) + CADENCE_MENSUELLE_JOURS)
    .sort((a, b) => a.jours - b.jours);
}

/** The next deadline of the list (the monthly bulletin names it), or null. */
export function prochaineEcheance(echeances, maintenant) {
  return (
    echeances
      .filter((e) => e.fin !== null && joursAvant(e.fin, maintenant) >= 0)
      .sort((a, b) => Date.parse(a.fin) - Date.parse(b.fin))[0] ?? null
  );
}

/** A certificate that ends in fewer than 20 days (E.7: a renewal refused by the CAA records fails silently). */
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

/** The month a monthly archive holds on the day of a check: the month before (archives.yml, the 1st at 00:13). */
export function moisArchive(maintenant) {
  const d = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 0));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The major versions waiting (A.5): the dependencies whose latest major is higher than the one in package.json. */
export function majeuresEnAttente(dependances, dernieres) {
  const majeure = (v) => Number(/^\D*(\d+)/.exec(String(v))?.[1] ?? Number.NaN);
  return Object.entries(dependances)
    .filter(([nom, v]) => dernieres[nom] !== undefined && majeure(dernieres[nom]) > majeure(v))
    .map(([nom, v]) => ({ nom, actuelle: v, derniere: dernieres[nom] }));
}

/**
 * The monthly bulletin (E.7): always sent, even when all is well; without it a given month, something no longer runs
 * (guide d'entretien). `points`: one line per thing to look at (an issue's number in it).
 */
export function bulletin({ derniereCollecte, dernierDeploiement, prochaine, points, rappels = [] }) {
  const collecte = derniereCollecte === null ? "aucune publiée" : dateFr(derniereCollecte);
  const deploiement = dernierDeploiement === null ? "inconnu" : dateFr(dernierDeploiement);
  const suite =
    prochaine === null
      ? "aucune échéance connue"
      : `prochaine échéance : ${prochaine.nom}, le ${dateFr(prochaine.fin)}`;
  const resume = `Dernière collecte : ${collecte}. Dernier déploiement : ${deploiement}. Pour la suite, ${suite}.`;
  // The standing reminders of every month (the quotas): said in the body, never counted as a point to look at.
  const chaqueMois = rappels.length === 0 ? "" : `\n\nChaque mois : ${rappels.join(" ; ")}`;
  if (points.length === 0) {
    return { objet: "Sovermap va bien", corps: `Sovermap va bien.\n\n${resume}\n\nRien à faire.${chaqueMois}` };
  }
  return {
    objet: points.length === 1 ? "1 point à regarder" : `${points.length} points à regarder`,
    corps: [
      `Sovermap tourne, avec ${points.length === 1 ? "un point" : `${points.length} points`} à regarder :`,
      "",
      ...points.map((p) => `- ${p}`),
      "",
      resume,
    ].join("\n") + chaqueMois,
  };
}

/**
 * The packages the collection runs on (chantier 6, B.6): what pipeline/ imports (dns-packet, hyparquet) and runs under
 * (tsx), with their runtime dependencies in package-lock.json. An update of one of them is merged by hand, after the
 * day's publication and a real trial (rule 0.5): tests/fusion-dependabot.test.ts checks this list against the lock file,
 * and .github/dependabot.yml gives them a group of their own, so they never hold back the others.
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

/** Whether a Dependabot branch (« dependabot/npm_and_yarn/<package or group>-<version or hash> ») is for those packages. */
export function touchePipeline(branche) {
  const dernier = String(branche).split("/").slice(2).join("/");
  if (dernier.startsWith("collecte-")) return true;
  return PAQUETS_DE_LA_COLLECTE.some((nom) =>
    nom.endsWith("/*") ? dernier.startsWith(nom.slice(0, -1)) : dernier.startsWith(`${nom}-`),
  );
}

/** The Actions cache of a repository holds 10 GB, then evicts the oldest entries (chantier 6, B.3): warned at 7 GB. */
export const SEUIL_CACHE_OCTETS = 7_000_000_000;
export const LIMITE_CACHE_OCTETS = 10_000_000_000;

/**
 * The quotas that the token of the Actions can read (chantier 6, docs/quotas.md): over half of a limit, a line in the
 * issue of its own (no e-mail); over 70 %, the issue and the alert e-mail, with the phrase to say in the work session.
 */
export const SEUIL_MOITIE = 0.5;
export const SEUIL_ALERTE = 0.7;
/** GitHub's own mark for a repository, branch « donnees » included: under 1 GB (docs/quotas.md, section 2). */
export const LIMITE_DEPOT_OCTETS = 1_000_000_000;
export const GESTE_QUOTA = "Dans ta session de travail du dépôt, écris : applique l'urgence du quota.";

/** « ok » under half of the limit, « moitie » from half, « alerte » from 70 %. */
export function niveauQuota(octets, limite) {
  if (!(limite > 0) || typeof octets !== "number" || !Number.isFinite(octets)) return "ok";
  const part = octets / limite;
  return part >= SEUIL_ALERTE ? "alerte" : part >= SEUIL_MOITIE ? "moitie" : "ok";
}

/** What the Actions cache holds, in gigabytes, in one decimal: « 3,2 Go ». */
export const gigaoctets = (octets) => `${(octets / 1e9).toFixed(1).replace(".", ",")} Go`;

/** The packages whose security advisories the daily check reads (chantier 6, B.6): the framework and the library. */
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
