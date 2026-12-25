// The firewall of the project sovermap, by the PC's verified CLI of Vercel (scripts/entretien/cli-vercel-pc.sh) and
// the user's own CLI session (its own login; no token here). One step at a time, each read before the next:
//   npx tsx scripts/entretien/pare-feu.ts liste            the rules (identifier, name, state), and whether a draft waits
//   npx tsx scripts/entretien/pare-feu.ts regle            the permanent rule as the code defines it
//                                                          (REGLE_PARE_FEU_ENTRAINEMENT, lib/robots-ia.ts), put in the
//                                                          draft, over its own identifier only
//   npx tsx scripts/entretien/pare-feu.ts defi             the challenge of the stale Chromes (REGLE_DEFI_CHROME,
//                                                          lib/pare-feu.ts), turned on in the draft, in the slot of
//                                                          the former emergency rule (a), over its identifier only
//   npx tsx scripts/entretien/pare-feu.ts urgence          the emergency rule (b) as the code defines it (REGLE_URGENCE_PORTE),
//                                                          in the draft, over its own identifier, in the state it has now
//   npx tsx scripts/entretien/pare-feu.ts apercu           what publishing the draft would change: how many effects,
//                                                          and their digest
//   npx tsx scripts/entretien/pare-feu.ts publie <digest>  the draft published, only if its effects still have that
//                                                          digest; the list read again
// A draft holds every change waiting, not only this tool's (an emergency rule turned on, docs/urgence.md): « liste »
// and « apercu » first, always. Identifiers, names, states, counts and codes only: the CLI's raw output can name the
// team, so it goes to logs in the temporary folder, never shown. Only the
// project sovermap's rules, never the team's. After a publication, probe:prod and the door's list in Edge prove
// the rule (REFUS_DU_PARE_FEU, lib/robots-ia.ts); around a merge that changes what it refuses, the rule is published just before the merge, outside 19:20 to 23:00 UTC (scripts/entretien/README.md).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { REGLE_DEFI_CHROME, REGLE_URGENCE_PORTE } from "../../lib/pare-feu";
import { REGLE_PARE_FEU_ENTRAINEMENT } from "../../lib/robots-ia";
import {
  changementsDuBrouillon,
  cheminCli,
  cliNonVerifiee,
  environnementCli,
  ID_REGLE_PERMANENTE,
  INSTALLER_CLI,
  jsonDeLaSortie,
  PROJET,
} from "../lib/vercel-cli.mjs";

type Regles = { hasDraft?: boolean; rules?: { id: string; name: string; active: boolean }[] };
type Apercu = { data?: { effectsDigest?: string; effects?: unknown[] } };

const [action, empreinteDemandee = ""] = process.argv.slice(2);
// The verified CLI (cheminCli: SOVERMAP_CLI_VERCEL, or %LOCALAPPDATA%\sovermap\cli-vercel; an absolute path only).
const vcTrouve = cheminCli();
const vc = vcTrouve ?? "";
const journaux = path.join(tmpdir(), "sovermap-pare-feu");

/** One command of « vercel firewall » for the project sovermap; its output kept in a log, its stdout returned. */
function cli(etape: string, args: string[]): { code: number | null; stdout: string } {
  const r = spawnSync(process.execPath, [vc, "firewall", ...args, "--project", PROJET], {
    encoding: "utf8",
    // A filtered copy of the environment (the system's variables only): what spawnSync takes as its whole environment.
    env: environnementCli(process.env) as NodeJS.ProcessEnv,
    maxBuffer: 1 << 24,
  });
  writeFileSync(path.join(journaux, `${etape}.log`), `${r.stdout ?? ""}\n${r.stderr ?? ""}\n`);
  return { code: r.status, stdout: r.stdout ?? "" };
}

/** The rules, printed and returned; null when the list cannot be read. */
function liste(): Regles | null {
  const r = cli("liste", ["rules", "list", "--json"]);
  const regles = jsonDeLaSortie(r.stdout) as Regles | null;
  if (r.code !== 0 || regles === null) {
    console.log(`rules list : code ${r.code}, illisible`);
    return null;
  }
  console.log(`brouillon en attente : ${regles.hasDraft === false ? "non" : "oui (ou inconnu)"}`);
  for (const regle of regles.rules ?? []) console.log(`  ${regle.id} ; ${regle.name} ; active : ${regle.active}`);
  return regles;
}

/**
 * How many draft changes publishing would make live (read in the CLI's sentence: null when it does not say), and their
 * digest ("" when there is nothing to publish).
 */
function apercu(): { changements: number | null; empreinte: string } {
  const lu = jsonDeLaSortie(cli("apercu", ["publish"]).stdout) as Apercu | null;
  const phrases = (lu?.data?.effects ?? []).map(String).join(" ");
  return { changements: changementsDuBrouillon(phrases), empreinte: lu?.data?.effectsDigest ?? "" };
}

/** The step asked for; its exit code. */
function principal(): number {
  switch (action) {
    case "liste":
      return liste() === null ? 1 : 0;
    case "regle": {
      // Over the permanent rule's own identifier only, never another rule (an emergency one).
      const regles = liste();
      if (regles === null) return 1;
      // Never mixed with another change waiting in the draft (an emergency rule): it would go out with it.
      if (regles.hasDraft !== false) {
        console.log("pare-feu regle : un brouillon attend déjà ; « apercu », puis le publier ou l'écarter d'abord");
        return 1;
      }
      if (!(regles.rules ?? []).some((r) => r.id === ID_REGLE_PERMANENTE)) {
        console.log("pare-feu regle : la règle permanente est introuvable ; rien n'est changé");
        return 1;
      }
      const regle = JSON.stringify({ ...REGLE_PARE_FEU_ENTRAINEMENT, active: true });
      const r = cli("regle", ["rules", "update", ID_REGLE_PERMANENTE, "--data", regle, "--yes"]);
      console.log(`rules update : code ${r.code} (dans le brouillon ; « apercu », puis « publie <empreinte> »)`);
      return r.code === 0 ? 0 : 1;
    }
    case "defi": {
      // The challenge takes the slot of the former emergency rule (a) (« rule_urgence_a_… »: Vercel keeps an identifier
      // when a rule is renamed), always on; its name checked, never mixed with another change waiting in the draft.
      const regles = liste();
      if (regles === null) return 1;
      if (regles.hasDraft !== false) {
        console.log("pare-feu defi : un brouillon attend déjà ; « apercu », puis le publier ou l'écarter d'abord");
        return 1;
      }
      const a = (regles.rules ?? []).filter((r) => r.id.startsWith("rule_urgence_a_"));
      const cible = a.length === 1 ? a[0] : undefined;
      if (
        cible === undefined ||
        !["Urgence (a) : robots hors des radiographies", REGLE_DEFI_CHROME.name].includes(cible.name)
      ) {
        console.log("pare-feu defi : la règle à remplacer est introuvable ; rien n'est changé");
        return 1;
      }
      const regle = JSON.stringify({ ...REGLE_DEFI_CHROME, active: true });
      const r = cli("defi", ["rules", "update", cible.id, "--data", regle, "--yes"]);
      console.log(`rules update : code ${r.code} (dans le brouillon ; « apercu », puis « publie <empreinte> »)`);
      return r.code === 0 ? 0 : 1;
    }
    case "urgence": {
      // The emergency rule (b) as the code defines it (REGLE_URGENCE_PORTE), over its own identifier only, and in the state
      // it has now (on or off): this step never turns the emergency on. Never mixed with another change in the draft.
      const regles = liste();
      if (regles === null) return 1;
      if (regles.hasDraft !== false) {
        console.log("pare-feu urgence : un brouillon attend déjà ; « apercu », puis le publier ou l'écarter d'abord");
        return 1;
      }
      const b = (regles.rules ?? []).filter((r) => r.id.startsWith("rule_urgence_b_"));
      const cible = b.length === 1 ? b[0] : undefined;
      if (cible === undefined || cible.name !== REGLE_URGENCE_PORTE.name) {
        console.log("pare-feu urgence : la règle (b) est introuvable ; rien n'est changé");
        return 1;
      }
      const regle = JSON.stringify({ ...REGLE_URGENCE_PORTE, active: cible.active });
      const r = cli("urgence", ["rules", "update", cible.id, "--data", regle, "--yes"]);
      console.log(`rules update : code ${r.code} (dans le brouillon ; « apercu », puis « publie <empreinte> »)`);
      return r.code === 0 ? 0 : 1;
    }
    case "apercu": {
      const { changements, empreinte } = apercu();
      console.log(
        empreinte === ""
          ? "rien à publier"
          : `changements du brouillon : ${changements ?? "?"} ; empreinte : ${empreinte}`,
      );
      return empreinte === "" ? 1 : 0;
    }
    case "publie": {
      if (!/^[A-Za-z0-9_-]{8,}$/.test(empreinteDemandee)) {
        console.log("pare-feu publie : l'empreinte d'« apercu » est attendue");
        return 2;
      }
      // The draft published only as it was seen: an emergency rule turned on since then changes the digest.
      if (apercu().empreinte !== empreinteDemandee) {
        console.log("pare-feu publie : le brouillon a changé depuis l'aperçu ; rien n'est publié");
        return 1;
      }
      const r = cli("publie", ["publish", "--confirm-name", PROJET, "--effects-digest", empreinteDemandee]);
      console.log(`publication : code ${r.code}`);
      return r.code === 0 && liste() !== null ? 0 : 1;
    }
    default:
      console.log("pare-feu : liste | regle | defi | urgence | apercu | publie <empreinte>");
      return 2;
  }
}

const refus = vcTrouve === null ? "SOVERMAP_CLI_VERCEL doit être un chemin absolu" : cliNonVerifiee(vc);
if (refus !== null) {
  console.log(`pare-feu : ${refus} ; d'abord : ${INSTALLER_CLI}`);
  process.exit(2);
}
try {
  mkdirSync(journaux, { recursive: true });
  process.exit(principal());
} catch (e) {
  // An error by its code only: its message or its stack could show a user's folder.
  const erreur = e as { code?: string; name?: string };
  console.log(`pare-feu : erreur (${erreur.code ?? erreur.name ?? "inconnue"})`);
  process.exit(1);
}
