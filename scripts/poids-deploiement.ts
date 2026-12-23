// The last step of a build at Vercel (vercel.json, « buildCommand »): what the build gives to the deployment, weighed by
// family of pages, printed in one line and written beside the scripts of the site (/_next/static/poids.json), where the
// daily check reads it (scripts/controle/controle.mjs, « pages »; docs/quotas.md). The storage of the deployments is shared
// by every project of the team, and Vercel blocks them all at its end: a family that swells is seen the same day.
//   node scripts/poids-deploiement.ts [folder of the build, .next by default]
// Never a reason to fail a build: whatever goes wrong, a line says it and the exit code is 0. Behind a closed door nothing
// is written, since nothing may tell what the site holds (lib/porte.ts). No dependency: Node runs this file as it is.
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export type Famille = { pages: number; octets: number };
export type Poids = { octets: number; fichiers: number; pages: number; familles: Record<string, Famille> };

/** The address of the file, under the origin. */
export const ADRESSE_DU_POIDS = "/_next/static/poids.json";
/** The family of what is no page: the scripts of the site, its styles, its fonts, the code of its routes. */
export const CODE = "code";
/** The family of the pages that are one of a kind: the home, the lists, the texts. */
export const SEULES = "pages seules";

/**
 * What a deployment weighed when its pages were last made lighter (23/12/2026, the data of 22/12), and the most it may
 * weigh before an issue says it: ten per cent more. Nothing is ever held back for its weight, neither the day's
 * publication nor an update of security.
 */
export const POIDS_ATTEINT = 306_500_000;
export const POIDS_MAX = Math.round(POIDS_ATTEINT * 1.1);

/** The file as the daily check reads it, or null when it is not what this script writes. */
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

/** An extension that Next.js gives to a prepared page or file: the page, its data, their pieces, their headers. */
const SUITE = /\.(?:html|rsc|meta|body|segments)$/;

/** The family of a file of « server/app », from its path there: the first name of a page that has a value, else « pages seules ». */
export function familleDe(chemin: string): string {
  const morceaux = chemin.split(/[\\/]/).filter((m) => !/^\(.*\)$/.test(m));
  const enPlus = morceaux.findIndex((m) => m.endsWith(".segments"));
  // The pieces of a page's data are in a folder of the page's own name: they weigh with it.
  const page = enPlus === -1 ? morceaux : morceaux.slice(0, enPlus + 1);
  const dernier = page.at(-1) ?? "";
  if (!SUITE.test(dernier)) return CODE;
  const noms = page.map((m) => m.replace(SUITE, ""));
  if (noms[0] === "en") noms.shift();
  if (noms[0] === "preparees") noms.shift();
  return noms.length > 1 ? (noms.slice(0, -1).find((m) => !m.startsWith("[")) ?? SEULES) : SEULES;
}

/** Every file of a folder and of its folders: its path from there, and its size. */
function* fichiersDe(dossier: string, debut = ""): Generator<{ chemin: string; octets: number }> {
  for (const e of readdirSync(path.join(dossier, debut), { withFileTypes: true })) {
    const chemin = path.join(debut, e.name);
    if (e.isDirectory()) yield* fichiersDe(dossier, chemin);
    else yield { chemin, octets: statSync(path.join(dossier, chemin)).size };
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
  for (const { chemin, octets } of fichiersDe(path.join(dossierNext, "server", "app")))
    compter(familleDe(chemin), octets, chemin.endsWith(".html"));
  for (const { octets } of fichiersDe(path.join(dossierNext, "static"))) compter(CODE, octets, false);
  return poids;
}

function ecrire(dossierNext: string): void {
  if (process.env["SITE_PUBLIC"] !== "open") {
    console.log("poids : porte fermée, rien n'est écrit.");
    return;
  }
  const poids = peser(dossierNext);
  const sortie = path.join(dossierNext, ADRESSE_DU_POIDS.replace("/_next/", ""));
  mkdirSync(path.dirname(sortie), { recursive: true });
  writeFileSync(sortie, `${JSON.stringify(poids)}\n`);
  console.log(
    `poids : ${(poids.octets / 1e6).toFixed(1)} Mo, ${poids.pages} pages, ${poids.fichiers} fichiers (${ADRESSE_DU_POIDS}).`,
  );
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    ecrire(process.argv[2] ?? ".next");
  } catch (erreur) {
    console.log(`poids : le déploiement n'a pas pu être pesé (${erreur instanceof Error ? erreur.name : "erreur"}).`);
  }
}
