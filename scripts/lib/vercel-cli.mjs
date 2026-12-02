// What the maintenance tools (scripts/entretien/) need from Vercel's CLI and API: pure functions, or reading only the
// CLI's own folder and a lock file. Plain JavaScript, so that the .mjs tools import it without a build (types:
// vercel-cli.d.mts).
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** The CLI's version, as scripts/entretien/cli-vercel-pc.sh and scripts/deploiement/cli-vercel.sh install it (a test). */
export const VERSION_CLI = "68.0.0";

/** The project at Vercel: every tool works on it alone. */
export const PROJET = "sovermap";

/** The production's own addresses: a deployment that answers on one of them is never deleted. */
export const ALIAS_PRODUCTION = ["sovermap.com", "www.sovermap.com", "sovermap.vercel.app"];

/** The Windows binary's package, beside the launcher. */
const NATIF = ["@vercel", "vc-native-win32-x64"];

/** The command that installs the verified CLI where the tools look for it first. */
export const INSTALLER_CLI = 'bash scripts/entretien/cli-vercel-pc.sh "$LOCALAPPDATA/sovermap/cli-vercel"';

/**
 * The verified CLI's vc.js, as the maintenance tools look for it: SOVERMAP_CLI_VERCEL (its vc.js), else
 * %LOCALAPPDATA%\sovermap\cli-vercel (outside the temporary folder, which Windows emptied, probably by its Storage
 * Sense), else the temporary folder. A relative path is never taken: it would be read from the current folder, the
 * repository itself (the fresh review of PR 19); a relative SOVERMAP_CLI_VERCEL gives null, and the tool refuses.
 * @param {Record<string, string | undefined>} env
 * @param {string} temporaire
 * @returns {string | null}
 */
export function cheminCli(env = process.env, temporaire = tmpdir()) {
  const absolu = (/** @type {string | undefined} */ p) => typeof p === "string" && p !== "" && path.isAbsolute(p);
  const donne = env["SOVERMAP_CLI_VERCEL"];
  if (donne !== undefined && donne !== "") return absolu(donne) ? path.resolve(donne) : null;
  const dossier = absolu(env["LOCALAPPDATA"])
    ? path.join(env["LOCALAPPDATA"] ?? "", "sovermap", "cli-vercel")
    : path.join(temporaire, "sovermap-cli-vercel");
  return path.join(dossier, "node_modules", "vercel", "dist", "vc.js");
}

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
 * Why the CLI at vc.js must not run, or null. vc.js must sit at <folder>/node_modules/vercel/dist/vc.js, with the
 * launcher and the Windows binary that the install script verified, at VERSION_CLI, side by side; and none of the
 * folders the launcher reads first may hold another binary (its resolveTarget). The launcher then runs the verified
 * binary, never one of its cache nor a download, so the token or the owner's session only ever reach it (the two
 * reviews of PR 12).
 * @param {string} vc
 */
export function cliNonVerifiee(vc, plateforme = `${process.platform}-${process.arch}`) {
  // The verified binary is Windows's: elsewhere, the launcher would read its cache before any check.
  if (plateforme !== "win32-x64") return "ces outils ne vérifient que la CLI de Windows (x64)";
  const morceaux = path.resolve(vc).split(path.sep);
  if (morceaux.slice(-4).join("/") !== "node_modules/vercel/dist/vc.js") {
    return "la CLI n'est pas à sa place (<dossier>/node_modules/vercel/dist/vc.js)";
  }
  const modules = morceaux.slice(0, -3).join(path.sep);
  const lanceur = path.join(modules, "vercel");
  /** @param {string} fichier */
  const version = (fichier) => {
    try {
      return JSON.parse(readFileSync(fichier, "utf8")).version ?? null;
    } catch {
      return null;
    }
  };
  if (!existsSync(vc)) return "la CLI de Vercel est absente";
  const fantomes = [
    path.join(lanceur, "dist", "node_modules"),
    path.join(lanceur, "node_modules"),
    path.join(modules, "node_modules"),
  ];
  if (fantomes.some((dossier) => existsSync(path.join(dossier, ...NATIF))))
    return "un autre binaire précède le binaire vérifié";
  if (version(path.join(lanceur, "package.json")) !== VERSION_CLI) return `le lanceur n'est pas la ${VERSION_CLI}`;
  if (version(path.join(modules, ...NATIF, "package.json")) !== VERSION_CLI)
    return `le binaire n'est pas la ${VERSION_CLI}`;
  if (!existsSync(path.join(modules, ...NATIF, "bin", "vercel.exe"))) return "le binaire vérifié manque (vercel.exe)";
  return null;
}

/** What a value of an emergency's command may be: a pattern, or a test (a rule's JSON). */
const VARIABLE_PORTE = /^(?:SITE_PUBLIC|SITE_INDEXING)$/;
const REGLE = /^rule_[A-Za-z0-9_]{1,80}$/;
const DEPLOIEMENT = /^dpl_[A-Za-z0-9]{10,40}$/;
const PROJET_SEUL = /^sovermap$/;
const EMPREINTE = /^[A-Za-z0-9_-]{8,128}$/;
/** @param {string} v */
const json = (v) => {
  if (v.length > 4000 || v.startsWith("-")) return false;
  try {
    JSON.parse(v);
    return true;
  } catch {
    return false;
  }
};

/**
 * The commands of the emergencies (docs/urgence.md), shape by shape: the only ones scripts/entretien/vercel.mjs lets
 * reach the CLI (the fresh reviews of PR 19 and PR 22). A shape: its words, its values in order, the options it may
 * take with what each value may be (null: a flag), and those it needs. Any other argument is refused: an option the CLI
 * hides (« --api » would send the token elsewhere, « -Q » another configuration), « -- » (it would turn the options
 * after it into plain words), a short form, « --scope », « --cwd », another project, « --json ». Never « whoami »: with
 * the project's token, Vercel answers « User not found » (01/12/2026); « env ls » proves the CLI and its token.
 * Production deploys by the workflow alone; a deletion and a preview have their own tools (supprimer-deploiement.mjs,
 * preversion.mjs); « promote » never takes « --yes », which would build a preview again with the production's
 * variables; « --value open » only with the tool's own « --ouverture », after the owner's « ouvre ».
 * @type {{ mots: string[], valeurs?: RegExp[], options: Record<string, RegExp | ((v: string) => boolean) | null>, requises?: string[] }[]}
 */
const FORMES_URGENCE = [
  { mots: ["env", "ls"], options: {} },
  {
    mots: ["env", "update"],
    valeurs: [VARIABLE_PORTE],
    options: { "--environment": /^production$/, "--value": /^closed$/, "--yes": null },
    requises: ["--environment", "--value"],
  },
  { mots: ["firewall", "rules", "list"], options: { "--project": PROJET_SEUL }, requises: ["--project"] },
  {
    mots: ["firewall", "rules", "enable"],
    valeurs: [REGLE],
    options: { "--project": PROJET_SEUL, "--yes": null },
    requises: ["--project"],
  },
  {
    mots: ["firewall", "rules", "disable"],
    valeurs: [REGLE],
    options: { "--project": PROJET_SEUL, "--yes": null },
    requises: ["--project"],
  },
  {
    mots: ["firewall", "rules", "update"],
    valeurs: [REGLE],
    options: { "--project": PROJET_SEUL, "--condition": json, "--data": json, "--yes": null },
    requises: ["--project"],
  },
  {
    mots: ["firewall", "publish"],
    options: { "--project": PROJET_SEUL, "--confirm-name": PROJET_SEUL, "--effects-digest": EMPREINTE },
    requises: ["--project"],
  },
  { mots: ["rollback"], valeurs: [DEPLOIEMENT], options: { "--yes": null } },
  { mots: ["promote"], valeurs: [DEPLOIEMENT], options: {} },
];

/**
 * Why these arguments must never reach the CLI from scripts/entretien/vercel.mjs, or null. A refusal never repeats an
 * argument (a token given by mistake), only the names of the options this list knows.
 * @param {string[]} args
 * @param {{ ouverture?: boolean }} [contexte] « ouverture »: the door may be set to « open » (the owner's « ouvre »)
 * @returns {string | null}
 */
export function argumentsRefuses(args, { ouverture = false } = {}) {
  if (args.length === 0) return "les arguments de la CLI sont attendus (docs/urgence.md)";
  if (args.includes("--")) return "« -- » est interdit ici";
  const forme = FORMES_URGENCE.find((f) => f.mots.every((m, i) => args[i] === m));
  if (forme === undefined) {
    return "ce n'est pas une commande des urgences (docs/urgence.md) ; une préversion : preversion.mjs ; une suppression : supprimer-deploiement.mjs";
  }
  const reste = args.slice(forme.mots.length);
  /** @type {string[]} */
  const valeurs = [];
  const vues = new Set();
  for (let i = 0; i < reste.length; i += 1) {
    const a = reste[i] ?? "";
    if (!a.startsWith("-")) {
      valeurs.push(a);
      continue;
    }
    const egal = a.indexOf("=");
    const nom = egal < 0 ? a : a.slice(0, egal);
    if (!Object.hasOwn(forme.options, nom)) return `une option n'est pas permise pour « ${forme.mots.join(" ")} »`;
    if (vues.has(nom)) return `${nom} est répété`;
    vues.add(nom);
    const regle = forme.options[nom];
    if (regle === null || regle === undefined) {
      if (egal >= 0) return `${nom} ne prend pas de valeur`;
      continue;
    }
    const valeur = egal >= 0 ? a.slice(egal + 1) : reste[(i += 1)];
    const permise = nom === "--value" && ouverture ? /^(?:closed|open)$/ : regle;
    const ok = valeur !== undefined && (typeof permise === "function" ? permise(valeur) : permise.test(valeur));
    if (!ok) return `la valeur de ${nom} n'est pas permise ici`;
  }
  const attendues = forme.valeurs ?? [];
  if (valeurs.length !== attendues.length || !valeurs.every((v, i) => attendues[i]?.test(v) === true)) {
    return `les valeurs de « ${forme.mots.join(" ")} » ne sont pas celles des urgences`;
  }
  for (const r of forme.requises ?? []) if (!vues.has(r)) return `${r} est requis pour « ${forme.mots.join(" ")} »`;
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
 * The state of one door variable in a pulled environment file (« vercel pull » writes .vercel/.env.preview.local):
 * « ouverte » for the exact « open », as lib/porte.ts reads it; « inconnue » when it is there but unreadable (a
 * Sensitive variable comes as « [SENSITIVE] » or empty: the review of PR 12); « fermee » otherwise.
 * @param {string} texte
 * @param {string} nom
 * @returns {"ouverte" | "fermee" | "inconnue"}
 */
export function etatVariable(texte, nom) {
  const ligne = new RegExp(`^${nom}=(?:"([^"\\r\\n]*)"|([^\\r\\n]*?))[ \\t]*$`, "m").exec(texte);
  if (ligne === null) return "fermee";
  const valeur = ligne[1] ?? ligne[2] ?? "";
  if (valeur === "open") return "ouverte";
  return valeur === "" || valeur === "[SENSITIVE]" ? "inconnue" : "fermee";
}

/**
 * The door and the indexing that a pulled environment file gives.
 * @param {string} texte
 */
export function porteDesVariables(texte) {
  return { public: etatVariable(texte, "SITE_PUBLIC"), indexation: etatVariable(texte, "SITE_INDEXING") };
}

/**
 * How many draft changes publishing would make live, read in the CLI's sentence (« Makes 2 draft changes live… »), or
 * null when it does not say.
 * @param {string} texte
 */
export function changementsDuBrouillon(texte) {
  const n = /\b(\d+) draft changes?\b/i.exec(texte)?.[1];
  return n === undefined ? null : Number(n);
}

/**
 * Whether a process still runs (a lock's owner).
 * @param {number} pid
 */
export function processusVivant(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return /** @type {{ code?: string }} */ (e).code === "EPERM";
  }
}

/** A lock older than this is stale whatever its process (Windows soon gives a dead process's id to another one). */
export const VERROU_PERIME_MS = 2 * 60 * 60 * 1000;

/**
 * Takes a lock file for this process: true when taken, false when a live process holds it. A lock left by a stopped
 * run (Ctrl+C, a timeout), or older than two hours, is removed, then taken again exclusively: of two runs that find it
 * stale at once, one only takes it (the reviews of PR 12).
 * @param {string} fichier
 * @param {number} pid
 * @param {(pid: number) => boolean} [vivant]
 * @param {number} [maintenant]
 */
export function prendreVerrou(fichier, pid, vivant = processusVivant, maintenant = Date.now()) {
  const prendre = () => {
    try {
      writeFileSync(fichier, String(pid), { flag: "wx" });
      return true;
    } catch (e) {
      if (/** @type {{ code?: string }} */ (e).code !== "EEXIST") throw e;
      return false;
    }
  };
  if (prendre()) return true;
  let ancien = 0;
  let age = 0;
  try {
    ancien = Number.parseInt(readFileSync(fichier, "utf8"), 10);
    age = maintenant - statSync(fichier).mtimeMs;
  } catch {
    return prendre();
  }
  const tenu = Number.isInteger(ancien) && ancien > 0 && ancien !== pid && vivant(ancien) && age < VERROU_PERIME_MS;
  if (tenu) return false;
  rmSync(fichier, { force: true });
  return prendre();
}

/**
 * Whether one of these addresses is the production's.
 * @param {unknown[]} alias
 */
export const aliasDeProduction = (alias) =>
  alias.some((a) => {
    const nom = String(a).toLowerCase();
    // A preview's addresses are Vercel's own (*.vercel.app); any other domain is refused, the production's first.
    return ALIAS_PRODUCTION.includes(nom) || !nom.endsWith(".vercel.app");
  });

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
  if (aliasDeProduction(Array.isArray(d.alias) ? d.alias : [])) return "une adresse de la production";
  return null;
}
