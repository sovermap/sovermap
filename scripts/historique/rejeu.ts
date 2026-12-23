// Replays every published day with the method and the referentials of the last published state, and writes the file the site
// reads apart from the day's state (rejeu/historique-rejoue.json, K.2). Offline: no DNS, no HTTP; it reads git only.
//   npx tsx scripts/historique/rejeu.ts --sortie <fichier> [--depot <dossier>] [--depot-ref <ref>]
//                                       [--donnees <dossier>] [--ref <ref>] [--precedent <fichier>] [--tmp <dossier>]
// --depot, --depot-ref  the repository whose history holds the referentials (referentiels/*.json), and the ref to read it from.
// --donnees, --ref      the repository whose history is the branch `donnees` (one commit per day), and its ref.
// --precedent           the file written by the last run: the days it holds are kept when it was replayed with the very same rules.
// --sans-garde-methode  a trial only: replay even when the method of the code is not the one of the last published state.
// The replay applies the code of the repository: when its method (pipeline/cli/collecter.ts) is not the one of the last
// published state (a method merged and not yet collected), nothing is replayed and nothing is written, so the file never
// claims a method it was not made with.
// A day is replayed with the referentials of its own rules (etat.json, versions.regles), found in the history of the repository
// as the commit whose three tables carry those versions: a day whose set is not found is left out, with its reason. The links
// that the providers' own files raised (versions.regles.fournisseurs) are raised again, on the day's side and on today's. The
// published days are never touched: the result is one file, replaced as a whole (the series is its own).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { CHEMIN_REJEU, type CorpsRejeu, ecrireFichier, lirePrecedent, VERSION_REJEU } from "./fichier-rejeu";
import { avecLiensReleves, marquesDesRegles } from "./liens-releves";
import { lireEtatJour, lireReferentiels } from "./lire";
import { type Exclu, type JourSerie, recalculerJours } from "./serie";

const { values: o } = parseArgs({
  options: {
    sortie: { type: "string" },
    depot: { type: "string", default: "." },
    "depot-ref": { type: "string", default: "HEAD" },
    donnees: { type: "string", default: "." },
    ref: { type: "string", default: "HEAD" },
    precedent: { type: "string" },
    "sans-garde-methode": { type: "boolean", default: false },
    tmp: { type: "string" },
  },
});
if (o.sortie === undefined)
  throw new Error("usage : tsx scripts/historique/rejeu.ts --sortie <fichier> [--depot …] [--donnees …]");
const sortie = o.sortie;

const TAMPON = 1024 * 1024 * 1024;
const git = (cwd: string, args: string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: TAMPON });
const TABLES = ["cdn.json", "as-societes.json", "societes.json"] as const;
type Versions = { cdn: string; as: string; societes: string };
const etiquette = (v: Versions) => `cdn${v.cdn}-as${v.as}-societes${v.societes}`;

const racine = o.tmp === undefined ? mkdtempSync(path.join(tmpdir(), "rejeu-")) : o.tmp;
const racineRef = path.join(racine, "referentiels");
const racineJours = path.join(racine, "jours");
mkdirSync(racineRef, { recursive: true });
mkdirSync(racineJours, { recursive: true });

/** The commit of the repository whose three tables carry these versions (the most recent one), once for all the days. */
let commitsDesReferentiels: Map<string, string> | null = null;
function commitDe(v: Versions): string | undefined {
  if (commitsDesReferentiels === null) {
    commitsDesReferentiels = new Map();
    const chemins = TABLES.map((t) => `referentiels/${t}`);
    for (const c of git(o.depot ?? ".", ["log", "--format=%H", o["depot-ref"] ?? "HEAD", "--", ...chemins])
      .split("\n")
      .filter(Boolean)) {
      try {
        const [cdn, as, societes] = TABLES.map(
          (t) => (JSON.parse(git(o.depot ?? ".", ["show", `${c}:referentiels/${t}`])) as { version?: unknown }).version,
        );
        if (typeof cdn === "string" && typeof as === "string" && typeof societes === "string") {
          const e = etiquette({ cdn, as, societes });
          if (!commitsDesReferentiels.has(e)) commitsDesReferentiels.set(e, c);
        }
      } catch {
        // A commit where one of the tables did not exist yet or is not JSON: it holds no set.
      }
    }
  }
  return commitsDesReferentiels.get(etiquette(v));
}

/** The folder holding the three tables of a set, written once; false when no commit of the repository carries these versions. */
function referentielsDe(v: Versions): boolean {
  const dossier = path.join(racineRef, etiquette(v));
  if (existsSync(dossier)) return true;
  const commit = commitDe(v);
  if (commit === undefined) return false;
  mkdirSync(dossier, { recursive: true });
  for (const t of TABLES)
    writeFileSync(path.join(dossier, t), git(o.depot ?? ".", ["show", `${commit}:referentiels/${t}`]), "utf8");
  return true;
}

/** The published days: for each date of an etat.json in the branch's history, the last commit that carried it. */
function joursPublies(): { date: string; commit: string }[] {
  const parDate = new Map<string, string>();
  for (const commit of git(o.donnees ?? ".", ["log", "--format=%H", o.ref ?? "HEAD", "--", "etat.json"])
    .split("\n")
    .filter(Boolean)) {
    try {
      const date = (JSON.parse(git(o.donnees ?? ".", ["show", `${commit}:etat.json`])) as { date?: unknown }).date;
      if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !parDate.has(date)) parDate.set(date, commit);
    } catch {
      // A commit without a readable etat.json is not a day.
    }
  }
  return [...parDate].map(([date, commit]) => ({ date, commit })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * The folders a replay reads, from one commit of the branch, into a folder (git archive, read by tar on its standard
 * input). A folder the commit does not hold is not asked for (serie.ts then leaves the day out as incomplete); any other
 * failure (git, tar, a full disk) stops the script, and nothing is written: a day is never left out for a passing fault.
 * Every published day weighs about 135 MB before tar and takes about 30 seconds: a full replay of a year takes about 3 hours,
 * within the workflow's 330 minutes (GitHub's limit is 360); beyond, read only the buckets of the State's domains instead
 * of whole folders, or replay by ranges of dates.
 */
function extraire(commit: string, dossier: string): void {
  const presents = git(o.donnees ?? ".", ["ls-tree", "--name-only", commit, "--", "index", "domaines", "noms"])
    .split("\n")
    .filter((nom) => nom !== "");
  if (presents.length === 0) return;
  const archive = execFileSync("git", ["archive", "--format=tar", commit, ...presents], {
    cwd: o.donnees ?? ".",
    maxBuffer: TAMPON,
  });
  execFileSync("tar", ["-xf", "-"], { cwd: dossier, input: archive, maxBuffer: TAMPON });
}

// The rules of today: those of the last published state (the very ones the site compares the file with).
const etatDuBout = JSON.parse(git(o.donnees ?? ".", ["show", `${o.ref ?? "HEAD"}:etat.json`])) as {
  date?: unknown;
  versions?: { regles?: Record<string, unknown> };
};
const r = etatDuBout.versions?.regles;
if (r === undefined || ![r["cdn"], r["as"], r["societes"], r["methode"]].every((x) => typeof x === "string")) {
  throw new Error("le dernier état publié ne dit pas les versions de ses règles : rien à rejouer");
}
const aujourdhuiVersions: Versions = {
  cdn: r["cdn"] as string,
  as: r["as"] as string,
  societes: r["societes"] as string,
};
const methode = r["methode"] as string;
if (!referentielsDe(aujourdhuiVersions)) {
  throw new Error(
    `les référentiels du dernier état (${etiquette(aujourdhuiVersions)}) ne sont dans aucun commit de ${o["depot-ref"] ?? "HEAD"}`,
  );
}
const tablesDAujourdhui = lireReferentiels(path.join(racineRef, etiquette(aujourdhuiVersions)));
const fournisseurs = marquesDesRegles(r["fournisseurs"]);
const leves =
  fournisseurs === null
    ? { inexpliquee: "liste illisible" }
    : avecLiensReleves(tablesDAujourdhui.tableAs, fournisseurs, String(etatDuBout.date));
if (fournisseurs === null || "inexpliquee" in leves) {
  // An annotation of the run (« ::warning:: »): this stop would otherwise last unseen.
  console.log(
    `::warning::un lien relevé du dernier état publié ne s'explique pas (${"inexpliquee" in leves ? leves.inexpliquee : ""}) : rien n'est rejoué avant la prochaine collecte`,
  );
  if (o.tmp === undefined) rmSync(racine, { recursive: true, force: true });
  process.exit(0);
}
const aujourdhui = { ...tablesDAujourdhui, tableAs: leves.tableAs };
const methodeDuCode = /^const METHODE = "([^"]+)";/m.exec(
  git(o.depot ?? ".", ["show", `${o["depot-ref"] ?? "HEAD"}:pipeline/cli/collecter.ts`]),
)?.[1];
if (methodeDuCode === undefined) throw new Error("la méthode du code ne se lit pas dans pipeline/cli/collecter.ts");
if (methodeDuCode !== methode && !o["sans-garde-methode"]) {
  console.log(
    `la méthode du code (${methodeDuCode}) n'est pas celle du dernier état publié (${methode}) : rien n'est rejoué avant la prochaine collecte`,
  );
  if (o.tmp === undefined) rmSync(racine, { recursive: true, force: true });
  process.exit(0);
}
const regle = { methode, referentiels: aujourdhuiVersions, fournisseurs };

const precedent =
  o.precedent !== undefined && existsSync(o.precedent) ? lirePrecedent(readFileSync(o.precedent, "utf8"), regle) : null;
const jours: JourSerie[] = precedent?.jours ?? [];
const exclus: Exclu[] = precedent?.exclus ?? [];
const faits = new Set([...jours, ...exclus].map((j) => j.date));
console.log(
  `règles d'aujourd'hui : ${etiquette(aujourdhuiVersions)}, méthode ${methode}, ${fournisseurs.length} lien(s) relevé(s) par le fichier d'un fournisseur ; ${precedent === null ? "tout est rejoué" : `${faits.size} jour(s) déjà rejoués, gardés`}`,
);

for (const { date, commit } of joursPublies()) {
  if (faits.has(date)) continue;
  const dossier = path.join(racineJours, date);
  mkdirSync(dossier, { recursive: true });
  // The state first: a day of an old schema, without its versions or whose set of referentials is missing is left out
  // (serie.ts says why) without reading anything else of it.
  writeFileSync(path.join(dossier, "etat.json"), git(o.donnees ?? ".", ["show", `${commit}:etat.json`]), "utf8");
  let e: ReturnType<typeof lireEtatJour> | null = null;
  try {
    e = lireEtatJour(dossier);
  } catch {
    // An etat.json that does not read: serie.ts leaves the day out with its reason.
  }
  if (e !== null && e.schema !== null && e.schema >= 3 && e.versions !== null && referentielsDe(e.versions)) {
    extraire(commit, dossier);
  }
  const r2 = recalculerJours([dossier], { aujourdhui, duJour: racineRef, commeLeJour: false, methode });
  jours.push(...r2.jours);
  exclus.push(...r2.exclus);
  console.log(
    `${date} : ${
      r2.jours.length === 1
        ? "rejoué"
        : `laissé de côté (${r2.exclus
            .map((x) => x.pourquoi)
            .join(" ; ")
            .slice(0, 160)})`
    }`,
  );
  rmSync(dossier, { recursive: true, force: true });
}

const corps: CorpsRejeu = { ...regle, version: VERSION_REJEU, jours, exclus };
mkdirSync(path.dirname(path.resolve(sortie)), { recursive: true });
writeFileSync(sortie, ecrireFichier(corps), "utf8");
console.log(
  `${jours.length} jour(s) rejoué(s), ${exclus.length} laissé(s) de côté : ${sortie} (${CHEMIN_REJEU} dans la branche)`,
);
if (o.tmp === undefined) rmSync(racine, { recursive: true, force: true });
