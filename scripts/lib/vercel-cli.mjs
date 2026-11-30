// What the maintenance tools (scripts/entretien/) need from Vercel's CLI and API: pure functions, or reading only the
// CLI's own folder. Plain JavaScript, so that the .mjs tools import it without a build (types: vercel-cli.d.mts).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** The CLI's version, as scripts/entretien/cli-vercel-pc.sh and scripts/deploiement/cli-vercel.sh install it (a test). */
export const VERSION_CLI = "68.0.0";

/** The project at Vercel: every tool works on it alone. */
export const PROJET = "sovermap";

/** The production's own addresses: a deployment that answers on one of them is never deleted. */
export const ALIAS_PRODUCTION = ["sovermap.com", "www.sovermap.com", "sovermap.vercel.app"];

/**
 * The JSON object that the CLI prints among its own lines of text (from the first « { » to the last « } »), or null
 * when there is none or it does not parse.
 * @param {string} sortie
 */
export function jsonDeLaSortie(sortie) {
  const debut = sortie.indexOf("{");
  const fin = sortie.lastIndexOf("}");
  if (debut < 0 || fin < debut) return null;
  try {
    return JSON.parse(sortie.slice(debut, fin + 1));
  } catch {
    return null;
  }
}

/**
 * Why the CLI at vc.js must not run, or null. Its launcher and its Windows binary must be those the install script
 * verified, at VERSION_CLI, side by side: the launcher then runs that binary, never one of its cache nor a download,
 * so the token or the owner's session only ever reach the verified binary (the review of PR 12).
 * @param {string} vc
 */
export function cliNonVerifiee(vc) {
  const modules = path.resolve(path.dirname(vc), "..", "..");
  const natif = path.join(modules, "@vercel", "vc-native-win32-x64");
  /** @param {string} fichier */
  const version = (fichier) => {
    try {
      return JSON.parse(readFileSync(fichier, "utf8")).version ?? null;
    } catch {
      return null;
    }
  };
  if (!existsSync(vc)) return "la CLI de Vercel est absente";
  if (version(path.join(modules, "vercel", "package.json")) !== VERSION_CLI)
    return `le lanceur n'est pas la ${VERSION_CLI}`;
  if (version(path.join(natif, "package.json")) !== VERSION_CLI) return `le binaire n'est pas la ${VERSION_CLI}`;
  if (!existsSync(path.join(natif, "bin", "vercel.exe"))) return "le binaire vérifié manque (vercel.exe)";
  return null;
}

/**
 * The CLI's environment: never a binary downloaded (the switch of the deployment's workflow), never the token (it goes
 * as the CLI's option only), no telemetry.
 * @param {Record<string, string | undefined>} env
 */
export function environnementCli(env) {
  const e = { ...env, VERCEL_TELEMETRY_DISABLED: "1", __VERCEL_NATIVE_DOWNLOAD: "0" };
  delete e.VERCEL_TOKEN;
  return e;
}

/**
 * The CLI's arguments for a preview of one commit: never « --prod » nor a target. « ouverte »: the open door and
 * indexing for this preview alone, at build and at run time.
 * @param {string} jeton
 * @param {string} sha
 * @param {string} mode
 */
export function argumentsPreversion(jeton, sha, mode) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("un sha complet est attendu");
  if (mode !== "fermee" && mode !== "ouverte") throw new Error("le mode est fermee ou ouverte");
  const porte =
    mode === "ouverte" ? ["SITE_PUBLIC=open", "SITE_INDEXING=open"].flatMap((v) => ["--build-env", v, "--env", v]) : [];
  return [
    "deploy",
    "--yes",
    "--token",
    jeton,
    "--build-env",
    `GITHUB_SHA=${sha}`,
    "--build-env",
    "NEXT_PUBLIC_SITE_URL=https://sovermap.com",
    ...porte,
  ];
}

/**
 * The preview's own address in the CLI's output (never the production's), or null.
 * @param {string} sortie
 */
export function adresseDeLaSortie(sortie) {
  const adresses = sortie.match(/https:\/\/[a-z0-9-]+\.vercel\.app/g) ?? [];
  return adresses.find((a) => a !== "https://sovermap.vercel.app") ?? null;
}

/**
 * The door that a pulled environment file gives (« vercel pull » writes .vercel/.env.preview.local): open only for the
 * exact value « open », as lib/porte.ts reads it.
 * @param {string} texte
 */
export function porteDesVariables(texte) {
  /** @param {string} nom */
  const valeur = (nom) => new RegExp(`^${nom}="?([^"\\r\\n]*)"?[ \\t]*$`, "m").exec(texte)?.[1] ?? "";
  return { public: valeur("SITE_PUBLIC") === "open", indexation: valeur("SITE_INDEXING") === "open" };
}

/**
 * Why a deployment read from Vercel's API (GET /v13/deployments/<id>) may not be deleted, or null: unread, another
 * project, the production's target, or one of the production's addresses among its aliases.
 * @param {unknown} deploiement
 * @param {string} projectId
 */
export function suppressionRefusee(deploiement, projectId) {
  if (deploiement === null || typeof deploiement !== "object") return "lecture impossible";
  const d = /** @type {{ projectId?: unknown, target?: unknown, alias?: unknown }} */ (deploiement);
  if (typeof projectId !== "string" || projectId === "" || d.projectId !== projectId) return "autre projet";
  if (d.target === "production") return "la production";
  const alias = Array.isArray(d.alias) ? d.alias : [];
  if (alias.some((a) => ALIAS_PRODUCTION.includes(String(a).toLowerCase()))) return "une adresse de la production";
  return null;
}
