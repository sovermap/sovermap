// The last step of a build at Vercel (vercel.json, « buildCommand »): what the build gives to the deployment, weighed by
// family of pages and said in one line of the build's log. The deployment reads that line back
// (scripts/deploiement/poids.mjs) and holds it against the budget (docs/quotas.md). The storage of the deployments is
// shared by every project of the team, and Vercel blocks them all at its end: a family that swells is seen the same day.
//   node scripts/poids-deploiement.ts [folder of the build, .next by default]
// The log, and not a file of the site: Vercel gathers what it serves inside « next build », before this step. Never a
// reason to fail a build: whatever goes wrong, a line says it and the exit code is 0. No dependency: Node runs this file
// as it is.
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export type Famille = { pages: number; octets: number };
export type Poids = { octets: number; fichiers: number; pages: number; familles: Record<string, Famille> };

/** How the line of the log begins; the weight follows, in JSON. */
export const LIGNE = "poids : ";
/** The family of what is no page: the scripts of the site, its styles, its fonts, the code of its routes. */
export const CODE = "code";
/** The family of the pages that are one of a kind: the home, the lists, the texts. */
export const SEULES = "pages seules";

/**
 * What the production of 26/12/2026 weighed at Vercel, the first with the pages of the companies newly known (145 more),
 * and the most a deployment may weigh before an issue says it: ten per cent more. It weighed 371 MB on 23/12/2026, before
 * them, and that build 306.5 MB on a computer: Vercel's adapter gives each prepared file its settings, and each route
 * the list of all the prepared pages. Nothing is ever held back for its weight, neither the day's publication nor an
 * update of security.
 */
export const POIDS_ATTEINT = 395_900_000;
export const POIDS_MAX = Math.round(POIDS_ATTEINT * 1.1);

/** A weight as this script writes it, or null for anything else. */
export function lirePoids(texte: string): Poids | null {
  try {
    const lu = JSON.parse(texte) as Partial<Poids> | null;
    const nombre = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;
    if (!nombre(lu?.octets) || !nombre(lu.fichiers) || !nombre(lu.pages)) return null;
    if (typeof lu.familles !== "object" || lu.familles === null) return null;
    const familles = Object.entries(lu.familles).filter(
      ([nom, f]) => /^[a-z. -]{1,40}$/.test(nom) && nombre(f?.octets),
    );
    return { octets: lu.octets, fichiers: lu.fichiers, pages: lu.pages, familles: Object.fromEntries(familles) };
  } catch {
    return null;
  }
}

/** The weight that a build's log says, from its lines; null when no line says one that counts a page. */
export function poidsDuJournal(lignes: readonly string[]): Poids | null {
  const ligne = lignes.findLast((l) => l.startsWith(`${LIGNE}{`));
  return ligne === undefined ? null : lirePoids(ligne.slice(LIGNE.length));
}

/** What Next.js adds to the name of a prepared page or file: the page, its data, their pieces, their headers; and Vercel, after it. */
const SUITE = /\.(?:html|rsc|meta|body|segments)$/;
const SUITE_DE_VERCEL = /\.prerender-(?:config\.json|fallback(?:\.\w+)?)$/;

/** The family of a prepared file, from its path: the first name of a page that has a value, else « pages seules ». */
export function familleDe(chemin: string): string {
  const morceaux = chemin.split(/[\\/]/).filter((m) => !/^\(.*\)$/.test(m));
  const enPlus = morceaux.findIndex((m) => m.endsWith(".segments"));
  // The pieces of a page's data are in a folder of the page's own name: they weigh with it.
  const page = enPlus === -1 ? morceaux : morceaux.slice(0, enPlus + 1);
  const dernier = page.at(-1) ?? "";
  if (!SUITE.test(dernier) && !SUITE_DE_VERCEL.test(dernier)) return CODE;
  const noms = page.map((m) => m.replace(SUITE_DE_VERCEL, "").replace(SUITE, ""));
  if (noms[0] === "en") noms.shift();
  if (noms[0] === "preparees") noms.shift();
  return noms.length > 1 ? (noms.slice(0, -1).find((m) => !m.startsWith("[")) ?? SEULES) : SEULES;
}

/** Every file of a folder and of its folders: its path from there, and its size. A link to a file already there weighs nothing. */
function* fichiersDe(dossier: string, debut = ""): Generator<{ chemin: string; octets: number }> {
  for (const e of readdirSync(path.join(dossier, debut), { withFileTypes: true })) {
    const chemin = path.join(debut, e.name);
    if (e.isDirectory()) yield* fichiersDe(dossier, chemin);
    else if (e.isFile()) yield { chemin, octets: statSync(path.join(dossier, chemin)).size };
  }
}

/** What a build gives to its deployment: the prepared pages and the scripts of the site. */
export function peser(dossierNext: string): Poids {
  const poids: Poids = { octets: 0, fichiers: 0, pages: 0, familles: {} };
  const compter = (famille: string, octets: number, page: boolean) => {
    const f = (poids.familles[famille] ??= { pages: 0, octets: 0 });
    f.octets += octets;
    poids.octets += octets;
    poids.fichiers += 1;
    if (page) {
      f.pages += 1;
      poids.pages += 1;
    }
  };
  // At Vercel, « next build » hands everything over to Vercel's adapter, which gathers it in « output » (its Build Output
  // API: functions/ and static/); anywhere else, the pages stay where Next.js wrote them.
  const chezVercel = path.join(dossierNext, "output", "functions");
  const pages = existsSync(chezVercel) ? chezVercel : path.join(dossierNext, "server", "app");
  const fixes = existsSync(chezVercel) ? path.join(dossierNext, "output", "static") : path.join(dossierNext, "static");
  for (const { chemin, octets } of fichiersDe(pages)) compter(familleDe(chemin), octets, chemin.endsWith(".html"));
  for (const { octets } of fichiersDe(fixes)) compter(CODE, octets, false);
  return poids;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(`${LIGNE}${JSON.stringify(peser(process.argv[2] ?? ".next"))}`);
  } catch (erreur) {
    console.log(`${LIGNE}le déploiement n'a pas pu être pesé (${erreur instanceof Error ? erreur.name : "erreur"}).`);
  }
}
