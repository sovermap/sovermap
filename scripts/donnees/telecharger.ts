// The first step of the production build (package.json, « build »): the published tree of the branch « donnees »,
// downloaded ONCE as an archive instead of read file by file while the pages are prepared (about 83,000 files for
// 88,000 pages). The archive is the commit the deployment's workflow saw (SOVERMAP_DONNEES_REVISION), written into a
// folder, checked file by file against the checksums etat.json and each sommes.json publish, and marked complete only
// then (scripts/donnees/arbre.ts). The site's reader (lib/donnees/lecture.ts) reads that folder while the pages are
// prepared and GitHub otherwise.
//   node scripts/donnees/telecharger.ts
// Never a reason to fail a build: whatever goes wrong (a refusal of the robots.txt, a network error, an archive that does
// not match its checksums), the folder is removed, the line says so, the exit code is 0, and the reader goes back to
// reading each file by its address, as it did before. Nothing is downloaded behind a closed door (no data is read then),
// nor outside Vercel's builds. No secret, no token: the source is public. No dependency: Node runs this file as it is.
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { extraireArchive } from "./arbre.ts";

/** The folder of the tree, in the machine's temporary files (never in the project: nothing of it is deployed). */
export const NOM_DOSSIER_CONSTRUCTION = "sovermap-donnees-construction";
const HOTE = "codeload.github.com";
const ORGANISATION = "sovermap";
const MOTIF_COMPTE = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const DELAI_MS = 120_000;
const REDIRECTIONS_MAX = 5;
const TAILLE_MAX_ARCHIVE = 200 * 1024 * 1024;

type Env = Readonly<Record<string, string | undefined>>;
export type Resultat = { etat: "fait" | "ignore" | "echec"; ligne: string };

/** The folder the tree is written to (SOVERMAP_DONNEES_CONSTRUCTION in the tests). */
export function dossierDeConstruction(env: Env = process.env): string {
  const voulu = env["SOVERMAP_DONNEES_CONSTRUCTION"]?.trim();
  return voulu === undefined || voulu === "" ? path.join(tmpdir(), NOM_DOSSIER_CONSTRUCTION) : path.resolve(voulu);
}

/** The agent of the site's own reads (lib/donnees/lecture.ts): the project's name, its version, its method page. */
function agent(): string {
  const version = (
    JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }
  ).version;
  return `Sovermap-bot/${version} (+https://sovermap.com/methode)`;
}

/** What the robots.txt of the host forbids the archive's address (RFC 9309: a 4xx allows all, a 5xx or a failure none). */
async function robotsPermet(f: typeof fetch, chemin: string, agentHttp: string): Promise<boolean> {
  const reponse = await f(`https://${HOTE}/robots.txt`, {
    redirect: "error",
    headers: { "User-Agent": agentHttp },
    signal: AbortSignal.timeout(30_000),
  });
  if (reponse.status >= 400 && reponse.status < 500) return true;
  if (!reponse.ok) return false;
  const regles = (await reponse.text()).split(/\r?\n/);
  let applicable = false;
  for (const brute of regles) {
    const ligne = brute.replace(/#.*$/, "").trim();
    const deux = ligne.indexOf(":");
    if (deux < 0) continue;
    const cle = ligne.slice(0, deux).trim().toLowerCase();
    const valeur = ligne.slice(deux + 1).trim();
    if (cle === "user-agent") applicable = valeur === "*" || valeur.toLowerCase() === "sovermap-bot";
    else if (applicable && cle === "disallow" && valeur !== "" && chemin.startsWith(valeur.replace(/\*$/, ""))) {
      return false;
    }
  }
  return true;
}

/** The archive's bytes, each redirect (five at most) followed only to the same host over HTTPS. */
async function lireArchive(f: typeof fetch, adresse: string, agentHttp: string): Promise<Buffer> {
  let courante = adresse;
  for (let saut = 0; saut <= REDIRECTIONS_MAX; saut += 1) {
    const reponse = await f(courante, {
      redirect: "manual",
      headers: { "User-Agent": agentHttp },
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (reponse.status >= 300 && reponse.status < 400) {
      const vers = new URL(reponse.headers.get("location") ?? "", courante);
      if (vers.protocol !== "https:" || vers.hostname !== HOTE) throw new Error("redirection hors de l'hôte");
      courante = vers.href;
      continue;
    }
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const octets = Buffer.from(await reponse.arrayBuffer());
    if (octets.length > TAILLE_MAX_ARCHIVE) throw new Error("archive trop grande");
    return octets;
  }
  throw new Error("trop de redirections");
}

/**
 * Downloads and checks the tree, or says why it did not. `fait`: the folder is complete and marked; `ignore`: nothing to
 * do here (not a Vercel build, a closed door); `echec`: the folder is removed, the reader reads GitHub by address.
 */
export async function telechargerArbre(
  env: Env = process.env,
  f: typeof fetch = fetch,
  attente: (ms: number) => Promise<void> = (ms) => new Promise((fini) => setTimeout(fini, ms)),
): Promise<Resultat> {
  const dossier = dossierDeConstruction(env);
  const forcee = env["SOVERMAP_TELECHARGER_ARBRE"] === "1";
  if (!forcee && !env["VERCEL"])
    return { etat: "ignore", ligne: "arbre des données : hors d'une construction de Vercel, rien à télécharger." };
  if (env["SITE_PUBLIC"] !== "open")
    return { etat: "ignore", ligne: "arbre des données : porte fermée, aucune lecture." };
  if (!forcee && (env["SOVERMAP_DONNEES_LOCALES"]?.trim() ?? "") !== "") {
    return { etat: "ignore", ligne: "arbre des données : un dossier local est donné, rien à télécharger." };
  }
  rmSync(dossier, { recursive: true, force: true });
  const compte = env["SOVERMAP_GITHUB_OWNER"]?.trim() || ORGANISATION;
  const revision = /^[0-9a-f]{40}$/.test(env["SOVERMAP_DONNEES_REVISION"] ?? "")
    ? (env["SOVERMAP_DONNEES_REVISION"] ?? "")
    : "";
  const ref = revision === "" ? "donnees" : revision;
  try {
    if (!MOTIF_COMPTE.test(compte)) throw new Error("compte non valide");
    const chemin = `/${compte}/sovermap/tar.gz/${revision === "" ? "refs/heads/donnees" : revision}`;
    const agentHttp = agent();
    if (!(await robotsPermet(f, chemin, agentHttp)))
      throw new Error("robots.txt de l'hôte : téléchargement non permis");
    // At least a second between two requests to one host.
    await attente(1000);
    const archive = await lireArchive(f, `https://${HOTE}${chemin}`, agentHttp);
    const marque = extraireArchive(archive, dossier, ref);
    if (revision !== "" && marque.commit !== null && marque.commit !== revision) {
      throw new Error("l'archive n'est pas celle du commit demandé");
    }
    return {
      etat: "fait",
      ligne: `arbre des données : ${marque.fichiers} fichiers, état du ${marque.date}, vérifiés par leurs sommes ; les pages préparées les lisent ici.`,
    };
  } catch (erreur) {
    rmSync(dossier, { recursive: true, force: true });
    const raison = erreur instanceof Error ? erreur.message : "erreur";
    return {
      etat: "echec",
      ligne: `arbre des données : non téléchargé (${raison}) ; les pages préparées lisent chaque fichier par son adresse.`,
    };
  }
}

// Run as a script (« node scripts/donnees/telecharger.ts »), never when a test imports it.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { ligne } = await telechargerArbre();
  console.log(ligne);
}
