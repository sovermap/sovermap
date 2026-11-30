// The firewall of the project sovermap, by the PC's CLI of Vercel (scripts/entretien/cli-vercel-pc.sh) and the owner's
// CLI session (its own login; no token here). Its rules listed; the permanent rule, as the code defines it
// (REGLE_PARE_FEU_ENTRAINEMENT, lib/robots-ia.ts), put in the draft; the draft published in two steps (its effects and
// their digest, then the publication), and the list read again. Identifiers, names, states and codes only: the CLI's
// raw output can name the team, so it goes to logs in the temporary folder, never shown.
//   npx tsx scripts/entretien/pare-feu.ts liste
//   npx tsx scripts/entretien/pare-feu.ts regle <rule_…>      (the draft only)
//   npx tsx scripts/entretien/pare-feu.ts publie
// The owner's standing authorization 5 (CLAUDE.md): the project sovermap's rules only, never « --team-level ». After a
// publication, probe:prod and the door's list in Edge prove the rule (REFUS_DU_PARE_FEU, lib/robots-ia.ts). Around a
// merge that changes what the rule refuses, the order of tasks.md (I.0 bis): published just before the merge.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { REGLE_PARE_FEU_ENTRAINEMENT } from "../../lib/robots-ia";
import { jsonDeLaSortie } from "../lib/vercel-cli";

type Regles = { hasDraft?: boolean; rules?: { id: string; name: string; active: boolean }[] };
type Apercu = { data?: { effectsDigest?: string; effects?: string[] } };

const [action, identifiant = ""] = process.argv.slice(2);
const vc =
  process.env["SOVERMAP_CLI_VERCEL"] ??
  path.join(tmpdir(), "sovermap-cli-vercel", "node_modules", "vercel", "dist", "vc.js");
if (!existsSync(vc)) {
  console.log("pare-feu : CLI de Vercel absente ; d'abord : bash scripts/entretien/cli-vercel-pc.sh <dossier>");
  process.exit(2);
}
const journaux = path.join(tmpdir(), "sovermap-pare-feu");
mkdirSync(journaux, { recursive: true });

/** One command of « vercel firewall » for the project sovermap; its output kept in a log, its stdout returned. */
function cli(etape: string, args: string[]): { code: number | null; stdout: string } {
  const r = spawnSync(process.execPath, [vc, "firewall", ...args, "--project", "sovermap"], {
    encoding: "utf8",
    env: { ...process.env, VERCEL_TELEMETRY_DISABLED: "1" },
    maxBuffer: 1 << 24,
  });
  writeFileSync(path.join(journaux, `${etape}.log`), `${r.stdout ?? ""}\n${r.stderr ?? ""}\n`);
  return { code: r.status, stdout: r.stdout ?? "" };
}

function liste(): boolean {
  const r = cli("liste", ["rules", "list", "--json"]);
  const regles = jsonDeLaSortie(r.stdout) as Regles | null;
  if (r.code !== 0 || regles === null) {
    console.log(`rules list : code ${r.code}, illisible`);
    return false;
  }
  console.log(`brouillon en attente : ${regles.hasDraft === true ? "oui" : "non"}`);
  for (const regle of regles.rules ?? []) console.log(`  ${regle.id} ; ${regle.name} ; active : ${regle.active}`);
  return true;
}

/** The step asked for; its exit code. */
function principal(): number {
  switch (action) {
    case "liste":
      return liste() ? 0 : 1;
    case "regle": {
      if (!/^rule_[A-Za-z0-9_]+$/.test(identifiant)) {
        console.log("pare-feu regle : identifiant rule_… attendu (voir « pare-feu liste »)");
        return 2;
      }
      const regle = JSON.stringify({ ...REGLE_PARE_FEU_ENTRAINEMENT, active: true });
      const r = cli("regle", ["rules", "update", identifiant, "--data", regle, "--yes"]);
      console.log(`rules update : code ${r.code} (dans le brouillon ; « publie » le met en ligne)`);
      return r.code === 0 ? 0 : 1;
    }
    case "publie": {
      const apercu = jsonDeLaSortie(cli("apercu", ["publish"]).stdout) as Apercu | null;
      const empreinte = apercu?.data?.effectsDigest ?? "";
      if (empreinte === "") {
        console.log("pare-feu publie : pas d'empreinte des effets (rien à publier ?)");
        return 1;
      }
      console.log(`effets : ${(apercu?.data?.effects ?? []).join(" ; ")}`);
      const r = cli("publie", ["publish", "--confirm-name", "sovermap", "--effects-digest", empreinte]);
      console.log(`publication : code ${r.code}`);
      return r.code === 0 && liste() ? 0 : 1;
    }
    default:
      console.log("pare-feu : liste | regle <rule_…> | publie");
      return 2;
  }
}

process.exit(principal());
