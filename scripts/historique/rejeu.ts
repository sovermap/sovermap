// Replays every published day with the method and the referentials of the last published state, and writes the file the site
// reads apart from the day's state (rejeu/historique-rejoue.json). Offline: no DNS, no HTTP; it reads git only.
//   npx tsx scripts/historique/rejeu.ts --sortie <fichier> [--depot <dossier>] [--depot-ref <ref>]
//                                       [--donnees <dossier>] [--ref <ref>] [--precedent <fichier>] [--tmp <dossier>]
//                                       [--base <dossier>] [--sortie-base <dossier>]
// --depot, --depot-ref  the repository whose history holds the referentials (referentiels/*.json), and the ref to read it from.
// --donnees, --ref      the repository whose history is the branch `donnees` (one commit per day), and its ref.
// --precedent           the file written by the last run: the days it holds are kept when it was replayed with the very same rules.
// --base, --sortie-base the compact base of the days already read (base.ts), and the folder it is written to: a day it holds
//                       is not read from git again, and a day that git no longer shows is still replayed.
// --sans-garde-methode  a trial only: replay even when the method of the code is not the one of the last published state.
// The replay applies the code of the repository: when its method (pipeline/cli/collecter.ts) is not the one of the last
// published state (a method merged and not yet collected), nothing is replayed and nothing is written, so the file never
// claims a method it was not made with.
// A day is replayed with the referentials of its own rules (etat.json, versions.regles), found in the history of the repository
// as the commit whose three tables carry those versions: a day whose set is not found is left out, with its reason. The links
// that the providers' own files raised (versions.regles.fournisseurs) are raised again, and what the weekly re-reading of the
// registers says of the tables (versions.regles.relecture) is applied again, on the day's side and on today's. The published
// days are never touched: the result is one file, replaced as a whole (the series is its own), and the base.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { avecRelecture, marquesLues } from "../../pipeline/relecture";
import { CHEMIN_REJEU, type CorpsRejeu, ecrireFichier, lirePrecedent, VERSION_REJEU } from "./fichier-rejeu";
import { ecrireBase, etatDeBase, jourDe, type JourDeBase, lireBase, reduire } from "./base";
import { avecLiensReleves, marquesDesRegles } from "./liens-releves";
import { type Jour, JourIncomplet, lireEtat, lireJour, lireReferentiels } from "./lire";
import { type Exclu, type JourSerie, recalculerJour } from "./serie";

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
    base: { type: "string" },
    "sortie-base": { type: "string" },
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
 * Every published day weighs about 135 MB before tar and takes about 30 seconds: each is read once, for the base (base.ts).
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
const relecture = marquesLues(r["relecture"]);
const { tables: tablesDAujourdhui, utiles } = avecRelecture(
  lireReferentiels(path.join(racineRef, etiquette(aujourdhuiVersions))),
  { date: String(etatDuBout.date), marques: relecture ?? [] },
);
const fournisseurs = marquesDesRegles(r["fournisseurs"]);
const leves =
  fournisseurs === null || relecture === null || utiles.length !== relecture.length
    ? { inexpliquee: "liste illisible" }
    : avecLiensReleves(tablesDAujourdhui.tableAs, fournisseurs, String(etatDuBout.date));
if (fournisseurs === null || relecture === null || "inexpliquee" in leves) {
  // An annotation of the run (« ::warning:: »): this stop would otherwise last unseen.
  console.log(
    `::warning::un lien relevé ou une marque de la relecture du dernier état publié ne s'explique pas (${"inexpliquee" in leves ? leves.inexpliquee : ""}) : rien n'est rejoué avant la prochaine collecte`,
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
const regle = {
  methode,
  referentiels: aujourdhuiVersions,
  fournisseurs,
  ...(relecture.length > 0 ? { relecture } : {}),
};

const precedent =
  o.precedent !== undefined && existsSync(o.precedent) ? lirePrecedent(readFileSync(o.precedent, "utf8"), regle) : null;
const jours: JourSerie[] = precedent?.jours ?? [];
const exclus: Exclu[] = precedent?.exclus ?? [];
const faits = new Set([...jours, ...exclus].map((j) => j.date));
console.log(
  `règles d'aujourd'hui : ${etiquette(aujourdhuiVersions)}, méthode ${methode}, ${fournisseurs.length} lien(s) relevé(s) par le fichier d'un fournisseur, ${relecture.length} marque(s) de la relecture des sources ; ${precedent === null ? "tout est rejoué" : `${faits.size} jour(s) déjà rejoués, gardés`}`,
);

// The base first: every day that git shows and that the base does not hold yet (or that was published again) is read once.
const base = o.base === undefined ? new Map<string, JourDeBase>() : lireBase(o.base);
for (const { date, commit } of joursPublies()) {
  const garde = base.get(date);
  if (garde?.commit === commit || (o["sortie-base"] === undefined && faits.has(date))) continue;
  // Published again since: what the previous file says of it was drawn from its first publication, it is replayed too.
  if (garde !== undefined && faits.delete(date)) {
    for (const liste of [jours, exclus]) {
      const i = liste.findIndex((j) => j.date === date);
      if (i >= 0) liste.splice(i, 1);
    }
    console.log(`${date} : publié de nouveau, à rejouer`);
  }
  const dossier = path.join(racineJours, date);
  mkdirSync(dossier, { recursive: true });
  // The state first: a day of an old schema or without its versions can never be replayed (serie.ts says why), and nothing
  // else of it is read.
  const texte = git(o.donnees ?? ".", ["show", `${commit}:etat.json`]);
  const etat = JSON.parse(texte) as JourDeBase["etat"];
  const e = lireEtat(etat, date);
  let lu: Jour | { incomplet: string } | null = null;
  if (e.schema !== null && e.schema >= 3 && e.versions !== null) {
    writeFileSync(path.join(dossier, "etat.json"), texte, "utf8");
    extraire(commit, dossier);
    try {
      lu = lireJour(dossier);
    } catch (erreur) {
      if (!(erreur instanceof JourIncomplet)) throw erreur;
      lu = { incomplet: erreur.manque };
    }
  }
  base.set(date, reduire(date, commit, etat, lu));
  rmSync(dossier, { recursive: true, force: true });
}

const options = { aujourdhui, duJour: racineRef, commeLeJour: false, methode };
for (const j of [...base.values()].sort((a, b) => (a.date < b.date ? -1 : 1))) {
  if (faits.has(j.date)) continue;
  const e = etatDeBase(j);
  if (e.versions !== null) referentielsDe(e.versions);
  const r2 = recalculerJour(e, () => jourDe(j), options);
  if ("jour" in r2) jours.push(r2.jour);
  else exclus.push(r2.exclu);
  console.log(`${j.date} : ${"jour" in r2 ? "rejoué" : `laissé de côté (${r2.exclu.pourquoi.slice(0, 160)})`}`);
}
if (o["sortie-base"] !== undefined) ecrireBase(o["sortie-base"], base.values());

const corps: CorpsRejeu = { ...regle, version: VERSION_REJEU, jours, exclus };
mkdirSync(path.dirname(path.resolve(sortie)), { recursive: true });
writeFileSync(sortie, ecrireFichier(corps), "utf8");
console.log(
  `${jours.length} jour(s) rejoué(s), ${exclus.length} laissé(s) de côté : ${sortie} (${CHEMIN_REJEU} dans la branche)`,
);
if (o.tmp === undefined) rmSync(racine, { recursive: true, force: true });
