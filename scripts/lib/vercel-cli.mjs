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

/** The permanent rule's identifier at Vercel (scripts/entretien/pare-feu.ts sets it from the code): never an emergency's. */
export const ID_REGLE_PERMANENTE = "rule_robots_d_entrainement_hors_des_radiographies_mEbYHb";

/** What a value of an emergency's command may be: a pattern, or a test. */
const VARIABLE_PORTE = /^(?:SITE_PUBLIC|SITE_INDEXING)$/;
/**
 * A rule these commands may change, by the start of its identifier (read on 30/11/2026): « rule_urgence_a_… », which the
 * challenge of the stale Chromes took over (lib/pare-feu.ts), and the emergency « rule_urgence_b_… »: the CLI finds a rule by its exact identifier, then its name, then any piece of either, whatever the case
 * (its resolveRule), so a piece of the permanent rule's identifier would reach it (the third fresh review of PR 22).
 * @param {string} v
 */
const regleUrgence = (v) => /^rule_urgence_[ab]_[A-Za-z0-9_]{1,80}$/.test(v) && v !== ID_REGLE_PERMANENTE;
const DEPLOIEMENT = /^dpl_[A-Za-z0-9]{10,40}$/;
const PROJET_SEUL = /^sovermap$/;
/** The effects' digest: never a leading dash, which the CLI would read as an option (the second fresh review of PR 22). */
const EMPREINTE = /^[A-Za-z0-9_][A-Za-z0-9_-]{7,127}$/;
/** @param {string} v */
const objetJson = (v) => {
  if (v.length > 4000) return null;
  try {
    const o = JSON.parse(v);
    return o !== null && typeof o === "object" && !Array.isArray(o) ? o : null;
  } catch {
    return null;
  }
};
/**
 * « --condition »: only the condition of docs/urgence.md, § 3.1, every path refused (the rule (b) widened to the whole
 * site), whatever its spacing.
 * @param {string} v
 */
const conditionToutLeSite = (v) => {
  const o = objetJson(v);
  return (
    o !== null &&
    Object.keys(o).sort().join(",") === "op,type,value" &&
    o.type === "path" &&
    o.op === "pre" &&
    o.value === "/"
  );
};
/**
 * « --data » replaces a whole rule (the CLI's help: « Replace rule with a JSON payload »): only a rule that refuses
 * (« deny »), with the keys of the code's rules (lib/pare-feu.ts), conditions on a path, an agent or a network (the
 * code's rule (b) spares Google's robots by agent and network, chantier 8); never a redirection, a bypass or a
 * challenge (the second fresh review of PR 22). Refusing too much shuts the site, which an emergency allows.
 * @param {string} v
 */
const regleQuiRefuse = (v) => {
  const o = objetJson(v);
  if (o === null) return false;
  const cles = Object.keys(o).sort().join(",");
  if (cles !== "action,conditionGroup,description,name" && cles !== "action,active,conditionGroup,description,name")
    return false;
  if (JSON.stringify(o.action) !== JSON.stringify({ mitigate: { action: "deny" } })) return false;
  if (typeof o.name !== "string" || typeof o.description !== "string") return false;
  if ("active" in o && typeof o.active !== "boolean") return false;
  if (!Array.isArray(o.conditionGroup) || o.conditionGroup.length === 0) return false;
  return o.conditionGroup.every(
    (/** @type {unknown} */ g) =>
      g !== null &&
      typeof g === "object" &&
      Object.keys(g).join(",") === "conditions" &&
      Array.isArray(/** @type {{ conditions: unknown }} */ (g).conditions) &&
      /** @type {{ conditions: unknown[] }} */ (g).conditions.every(
        (c) =>
          c !== null &&
          typeof c === "object" &&
          ["path", "user_agent", "geo_as_number"].includes(/** @type {{ type?: string }} */ (c).type ?? "") &&
          Object.keys(c).every((k) => ["type", "op", "value", "neg"].includes(k)),
      ),
  );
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
 * variables; « --value open » only with the tool's own « --ouverture », after the owner's « ouvre ». The rules: the
 * emergency ones only, never the permanent one. The deployments of « rollback » and « promote »: read from Vercel by
 * the tool before the CLI runs (cibleRefusee).
 * @type {{ mots: string[], valeurs?: (RegExp | ((v: string) => boolean))[], options: Record<string, RegExp | ((v: string) => boolean) | null>, requises?: string[], ensemble?: string[] }[]}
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
    valeurs: [regleUrgence],
    options: { "--project": PROJET_SEUL, "--yes": null },
    requises: ["--project"],
  },
  {
    mots: ["firewall", "rules", "disable"],
    valeurs: [regleUrgence],
    options: { "--project": PROJET_SEUL, "--yes": null },
    requises: ["--project"],
  },
  {
    mots: ["firewall", "rules", "update"],
    valeurs: [regleUrgence],
    options: { "--project": PROJET_SEUL, "--condition": conditionToutLeSite, "--data": regleQuiRefuse, "--yes": null },
    requises: ["--project"],
  },
  {
    mots: ["firewall", "publish"],
    options: { "--project": PROJET_SEUL, "--confirm-name": PROJET_SEUL, "--effects-digest": EMPREINTE },
    requises: ["--project"],
    // The publication itself takes both, or neither (a look at the draft): the CLI asks the digest only of an agent.
    ensemble: ["--confirm-name", "--effects-digest"],
  },
  { mots: ["rollback"], valeurs: [DEPLOIEMENT], options: { "--yes": null } },
  { mots: ["promote"], valeurs: [DEPLOIEMENT], options: {} },
];

/**
 * Why the deployment that « rollback » or « promote » names must not be their target, or null (the second fresh
 * review of PR 22): the CLI acts on the deployment's own project, which may be another of the team, so it must be the
 * linked project's (sovermap's); and a production deployment (promoting a preview would rebuild it with the
 * production's variables).
 * @param {unknown} deploiement the deployment as Vercel's API gives it (/v13/deployments/…)
 * @param {unknown} projectId the linked project's identifier (.vercel/project.json)
 * @returns {string | null}
 */
export function cibleRefusee(deploiement, projectId) {
  if (deploiement === null || typeof deploiement !== "object") return "le déploiement ne se lit pas";
  const d = /** @type {{ projectId?: unknown, target?: unknown }} */ (deploiement);
  if (typeof projectId !== "string" || projectId === "" || d.projectId !== projectId) {
    return "un déploiement d'un autre projet";
  }
  if (d.target !== "production") return "pas un déploiement de production";
  return null;
}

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
  const passe = (/** @type {RegExp | ((v: string) => boolean) | undefined} */ r, /** @type {string} */ v) =>
    r !== undefined && (typeof r === "function" ? r(v) : r.test(v));
  if (valeurs.length !== attendues.length || !valeurs.every((v, i) => passe(attendues[i], v))) {
    return `les valeurs de « ${forme.mots.join(" ")} » ne sont pas celles des urgences`;
  }
  for (const r of forme.requises ?? []) if (!vues.has(r)) return `${r} est requis pour « ${forme.mots.join(" ")} »`;
  const ensemble = forme.ensemble ?? [];
  if (ensemble.some((o) => vues.has(o)) && !ensemble.every((o) => vues.has(o))) {
    return `${ensemble.join(" et ")} vont ensemble pour « ${forme.mots.join(" ")} »`;
  }
  return null;
}

/**
 * The system's variables a CLI needs on Windows (its paths, its user's folders, its temporary folder). Every other
 * variable is left out (the third fresh review of PR 22: a list of the secrets' names would miss a name it does not
 * know): .env.local's secrets, NODE_OPTIONS (which could load code into the CLI), the token, and CLAUDECODE, with which
 * the CLI writes a hint that suggests installing a third-party plugin (the fourth review): AI_AGENT says instead that an
 * agent runs it (the CLI reads it first; it then still asks the digest of a firewall's publication).
 */
const VARIABLES_DU_SYSTEME =
  /^(?:PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|TEMP|TMP|HOME|HOMEDRIVE|HOMEPATH|USERPROFILE|USERNAME|USERDOMAIN|COMPUTERNAME|APPDATA|LOCALAPPDATA|PROGRAMDATA|ALLUSERSPROFILE|PUBLIC|PROGRAMFILES|PROGRAMFILES\(X86\)|PROGRAMW6432|COMMONPROGRAMFILES|COMMONPROGRAMFILES\(X86\)|COMMONPROGRAMW6432|OS|PROCESSOR_ARCHITECTURE|NUMBER_OF_PROCESSORS|TERM|LANG)$/i;

/**
 * The CLI's environment: the system's variables only (VARIABLES_DU_SYSTEME), never a binary downloaded (the switch of
 * the deployment's workflow), no telemetry, an agent said by AI_AGENT. Never the token: preversion.mjs gives it as the
 * CLI's option, vercel.mjs in the CLI's own environment, after this; pare-feu.ts uses the owner's CLI session.
 * @param {Record<string, string | undefined>} env
 */
export function environnementCli(env) {
  /** @type {Record<string, string | undefined>} */
  const e = {};
  for (const [cle, valeur] of Object.entries(env)) if (VARIABLES_DU_SYSTEME.test(cle)) e[cle] = valeur;
  return { ...e, VERCEL_TELEMETRY_DISABLED: "1", __VERCEL_NATIVE_DOWNLOAD: "0", AI_AGENT: "sovermap-entretien" };
}

/**
 * The CLI's arguments for a preview of one commit: never « --prod » nor a target. « ouverte »: the open door and
 * indexing for this preview alone, at build and at run time.
 * @param {string} jeton
 * @param {string} sha
 * @param {string} mode
 */
export function argumentsPreversion(jeton, sha, mode, revision = "") {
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
    // As the production's workflow does (chantier 7, B.1): the commit of the publication the pages are built from.
    ...(/^[0-9a-f]{40}$/.test(revision) ? ["--build-env", `SOVERMAP_DONNEES_REVISION=${revision}`] : []),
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

/** How many of the newest successful production deployments are kept: the current one and the three before it. */
export const PRODUCTIONS_GARDEES = 4;

/**
 * The ids of the production deployments to keep, from Vercel's list (GET /v6/deployments, target production): the
 * newest successful ones, the current production first. An unreadable list keeps everything (null).
 * @param {unknown} liste
 * @returns {string[] | null}
 */
export function productionsGardees(liste) {
  if (liste === null || typeof liste !== "object") return null;
  const brut = /** @type {{ deployments?: unknown }} */ (liste).deployments;
  if (!Array.isArray(brut)) return null;
  const lus = brut
    .map(
      (x) =>
        /** @type {{ uid?: unknown, created?: unknown, state?: unknown, readyState?: unknown, target?: unknown }} */ (
          x
        ),
    )
    .filter((x) => typeof x?.uid === "string" && x.target === "production" && (x.state ?? x.readyState) === "READY");
  if (lus.length === 0) return null;
  lus.sort((a, b) => Number(b.created) - Number(a.created));
  return lus.slice(0, PRODUCTIONS_GARDEES).map((x) => String(x.uid));
}

/**
 * Why an OLD production deployment (GET /v13/deployments/<id>) may not be deleted, or null: unread, another project,
 * not a production, one of those to keep, or carrying an address NOW (the aliases read from
 * /v2/deployments/<id>/aliases). The owner's rule of 09/12/2026: never the current production, the three before it, nor
 * a deployment that still carries an address. The `alias` field of the record is NOT used: it keeps the addresses a
 * deployment once got (the production's own, moved on to every newer deployment since), so it would refuse them all.
 * @param {unknown} deploiement
 * @param {string} projectId
 * @param {string[] | null} gardees
 * @param {unknown[] | null} aliasActuels
 */
export function suppressionAncienneRefusee(deploiement, projectId, gardees, aliasActuels) {
  if (deploiement === null || typeof deploiement !== "object") return "lecture impossible";
  const d =
    /** @type {{ id?: unknown, projectId?: unknown, target?: unknown, alias?: unknown, readyState?: unknown }} */ (
      deploiement
    );
  if (typeof projectId !== "string" || projectId === "" || d.projectId !== projectId) return "autre projet";
  if (d.target !== "production") return "pas une production";
  // One that is still being built is never deleted: it would cancel it.
  if (d.readyState !== "READY" && d.readyState !== "ERROR" && d.readyState !== "CANCELED") return "pas fini";
  if (gardees === null) return "liste des productions illisible";
  if (typeof d.id !== "string" || d.id === "" || gardees.includes(d.id)) return "à garder";
  if (aliasActuels === null) return "adresses illisibles";
  if (aliasActuels.length > 0) return "porte une adresse";
  return null;
}
