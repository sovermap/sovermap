// Once a week (.github/workflows/relecture.yml): the open registers that support an identity, a link to a parent or a
// network of the hand-kept tables are read again, record by record (docs/sources.md, « Ce qui est relu chaque semaine »).
// What changed is written in relecture/sources.json (branch « donnees »), whose marks the collection applies the next day:
// a level falls when a source says something else, and only a source of the written list
// (referentiels/relecture-sources.json) can raise one. Nothing is guessed: a record that does not read keeps what was
// known of it, and a register that seems to have changed its form is left aside until the next week.
//   npx tsx scripts/relecture/relire.ts --sortie <dossier> [--donnees <dossier>] [--referentiels <dossier>]
// --donnees   a folder with the last published day and the last re-reading (a worktree of the branch « donnees »): the
//             effect of the new marks on the State's sites is counted on it; without it, nothing is compared.
// --sortie    receives relecture/sources.json, and the report in French (rapport.md).
// --referentiels   the tables to check (default: referentiels/).
// Exit 0: the file and the report are written; 1: an error, nothing to publish. In GitHub Actions, two outputs: « publier »
// (false when more than ten of the State's sites would change at once) and « signaler » (something is for a person to look at).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  avecRelecture,
  CHEMIN_RELECTURE,
  ecrireRelecture,
  ficheDe,
  lireRelecture,
  REGISTRES,
  type Registre,
} from "../../pipeline/relecture";
import { agentUtilisateur, RefusRobots, Telechargeur } from "../../pipeline/sources";
import { lireJour, lireReferentiels } from "../historique/lire";
import { aRegarder, type EtatRelecture, rapportDe, relectureDe, SITES_AU_PLUS } from "./bilan";
import { sitesTouches } from "./effet";
import { attendusDe, registreDe, type ReferentielRelecture, verifierSecondes } from "./regles";
import { type Faits, type Obtenir, relireRegistre } from "./registres";

const { values: o } = parseArgs({
  options: {
    sortie: { type: "string" },
    donnees: { type: "string" },
    referentiels: { type: "string", default: "referentiels" },
  },
});
if (o.sortie === undefined)
  throw new Error("usage : tsx scripts/relecture/relire.ts --sortie <dossier> [--donnees <dossier>]");
const sortie = o.sortie;
const date = new Date().toISOString().slice(0, 10);
const json = <T>(fichier: string): T => JSON.parse(readFileSync(fichier, "utf8")) as T;

const tables = lireReferentiels(o.referentiels);
const referentiel = json<ReferentielRelecture>(path.join(o.referentiels, "relecture-sources.json"));
const erreurs = verifierSecondes(referentiel, tables);
if (erreurs.length > 0) throw new Error(`relecture-sources.json :\n- ${erreurs.join("\n- ")}`);
const { secondes } = referentiel;
const attendus = attendusDe(tables);

// The last re-reading. A damaged file stops everything: starting again from nothing would forget what it had seen change.
const fichier = o.donnees === undefined ? null : path.join(o.donnees, CHEMIN_RELECTURE);
const publie = fichier !== null && existsSync(fichier) ? lireRelecture(readFileSync(fichier, "utf8")) : undefined;
if (publie === null) throw new Error(`${CHEMIN_RELECTURE} ne se lit pas : rien n'est relu`);
const ancien: EtatRelecture | null =
  publie === undefined ? null : ({ ...publie.corps, marques: publie.marques } as EtatRelecture);

// One host at a time for each register, 1.6 seconds between two requests, robots.txt first (pipeline/sources.ts).
const telechargeur = new Telechargeur({
  agent: agentUtilisateur(json<{ version: string }>("package.json").version),
  tailleMax: 20 * 1024 * 1024,
  delaiMs: 60_000,
  espacementMs: 1600,
});
const attendre = (ms: number) => new Promise((fin) => setTimeout(fin, ms));
/** Failures in a row before a register is left alone: it is down, or it does not want to be read. */
const ECHECS_AU_PLUS = 5;
function lecteurPoli(): Obtenir {
  let echecs = 0;
  return async (adresse) => {
    for (let essai = 0; essai < 3 && echecs < ECHECS_AU_PLUS; essai += 1) {
      if (essai > 0) await attendre(20_000 * essai);
      try {
        const r = await telechargeur.obtenir(adresse, { accept: "application/json, text/html;q=0.9" });
        if (r.statut !== 429 && r.statut < 500) {
          echecs = 0;
          return { statut: r.statut, texte: r.corps.toString("utf8") };
        }
      } catch (erreur) {
        if (erreur instanceof RefusRobots) break;
      }
    }
    echecs += 1;
    return { statut: 0, texte: "" };
  };
}

const lire = async (registre: Registre, fiches: readonly string[], obtenir: Obtenir) =>
  relireRegistre(registre, fiches, new Set(fiches.filter((f) => attendus.get(f)?.lien === true)), obtenir);

const suivies = new Set([...attendus.keys(), ...secondes.flatMap((s) => ficheDe(s.adresse) ?? [])]);
const lus = new Map<string, Faits | null>();
await Promise.all(
  REGISTRES.map(async (registre) => {
    const obtenir = lecteurPoli();
    const fiches = [...suivies].filter((f) => registreDe(f) === registre).sort();
    const premiers = await lire(registre, fiches, obtenir);
    // What would be a new mark is read a second time: a fault of a moment is not a contradiction.
    const { nouvelles } = relectureDe({ date, attendus, secondes, ancien, lus: premiers });
    const douteuses = fiches.filter((f) =>
      nouvelles.some((m) => [`-${f}`, `-${f}:mere`, `~${f}`].includes(m) || m.endsWith(`:${f}`)),
    );
    const seconds = douteuses.length === 0 ? new Map<string, Faits | null>() : await lire(registre, douteuses, obtenir);
    for (const f of fiches) {
      const [a, b] = [premiers.get(f) ?? null, seconds.get(f)];
      lus.set(f, b === undefined || JSON.stringify(a) === JSON.stringify(b) ? a : null);
    }
    console.log(`${registre} : ${fiches.length} fiches relues, ${douteuses.length} lues deux fois`);
  }),
);

const relu = relectureDe({ date, attendus, secondes, ancien, lus });
// The effect on the State's sites, from the records of the last published day: the tables with the marks in force, then
// with the new ones; the web name, the name servers and the mail servers (effet.ts).
const avant = avecRelecture(tables, { date, marques: ancien?.marques ?? [] }).tables;
const apres = avecRelecture(tables, { date, marques: relu.etat.marques });
const sites = o.donnees === undefined ? [] : sitesTouches(lireJour(o.donnees), avant, apres.tables);
const publier = sites.length <= SITES_AU_PLUS;
const signaler = !publier || aRegarder(relu, sites);

mkdirSync(path.join(sortie, path.dirname(CHEMIN_RELECTURE)), { recursive: true });
writeFileSync(path.join(sortie, CHEMIN_RELECTURE), ecrireRelecture(relu.etat), "utf8");
const usages = new Map([...attendus].map(([fiche, a]) => [fiche, a.usages]));
const rapport = rapportDe(relu, { sites, publier, usages });
writeFileSync(path.join(sortie, "rapport.md"), rapport, "utf8");
console.log(rapport);
const sorties = process.env["GITHUB_OUTPUT"];
if (sorties !== undefined) appendFileSync(sorties, `publier=${publier}\nsignaler=${signaler}\n`);
