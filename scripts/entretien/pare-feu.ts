// The firewall of the project sovermap, by the PC's verified CLI of Vercel (scripts/entretien/cli-vercel-pc.sh) and
// the owner's CLI session (its own login; no token here). One step at a time, each read before the next:
//   npx tsx scripts/entretien/pare-feu.ts liste            the rules (identifier, name, state), and whether a draft waits
//   npx tsx scripts/entretien/pare-feu.ts regle            the permanent rule as the code defines it
//                                                          (REGLE_PARE_FEU_ENTRAINEMENT, lib/robots-ia.ts), put in the
//                                                          draft, over its own identifier only
//   npx tsx scripts/entretien/pare-feu.ts apercu           what publishing the draft would change: how many effects,
//                                                          and their digest
//   npx tsx scripts/entretien/pare-feu.ts publie <digest>  the draft published, only if its effects still have that
//                                                          digest; the list read again
// A draft holds every change waiting, not only this tool's (an emergency rule turned on, docs/urgence.md): « liste »
// and « apercu » first, always. Identifiers, names, states, counts and codes only: the CLI's raw output can name the
// team, so it goes to logs in the temporary folder, never shown. The owner's standing authorization 5 (CLAUDE.md): the
// project sovermap's rules only, never the team's. After a publication, probe:prod and the door's list in Edge prove
// the rule (REFUS_DU_PARE_FEU, lib/robots-ia.ts); around a merge that changes what it refuses, the order of
// specs/001-sovermap/tasks.md (I.0 bis).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { REGLE_PARE_FEU_ENTRAINEMENT } from "../../lib/robots-ia";
import {
  changementsDuBrouillon,
  cliNonVerifiee,
  environnementCli,
  jsonDeLaSortie,
  PROJET,
} from "../lib/vercel-cli.mjs";

/** The permanent rule's identifier at Vercel (it keeps the one of its first name). */
const ID_REGLE_PERMANENTE = "rule_robots_d_entrainement_hors_des_radiographies_mEbYHb";

type Regles = { hasDraft?: boolean; rules?: { id: string; name: string; active: boolean }[] };
type Apercu = { data?: { effectsDigest?: string; effects?: unknown[] } };

const [action, empreinteDemandee = ""] = process.argv.slice(2);
// The verified CLI: SOVERMAP_CLI_VERCEL, or %LOCALAPPDATA%\sovermap\cli-vercel, which Windows never empties (trap 100).
const dossierCli =
  process.env["LOCALAPPDATA"] !== undefined
    ? path.join(process.env["LOCALAPPDATA"], "sovermap", "cli-vercel")
    : path.join(tmpdir(), "sovermap-cli-vercel");
const vc = path.resolve(
  process.env["SOVERMAP_CLI_VERCEL"] ?? path.join(dossierCli, "node_modules", "vercel", "dist", "vc.js"),
);
const journaux = path.join(tmpdir(), "sovermap-pare-feu");

/** One command of « vercel firewall » for the project sovermap; its output kept in a log, its stdout returned. */
function cli(etape: string, args: string[]): { code: number | null; stdout: string } {
  const r = spawnSync(process.execPath, [vc, "firewall", ...args, "--project", PROJET], {
    encoding: "utf8",
    env: environnementCli(process.env),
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
      console.log("pare-feu : liste | regle | apercu | publie <empreinte>");
      return 2;
  }
}

const refus = cliNonVerifiee(vc);
if (refus !== null) {
  console.log(`pare-feu : ${refus} ; d'abord : bash scripts/entretien/cli-vercel-pc.sh <dossier>`);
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
