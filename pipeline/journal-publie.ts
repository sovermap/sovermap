// The days of the journal already published (the « donnees » branch keeps them all, journal/AAAA/MM/AAAA-MM-JJ.json).
// The state of the day lists them with its own, with their checksums: the site reads only what the state lists, so a
// day left out of it would be shown nowhere (C.1 of chantier 5).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const dossiers = (racine: string, motif: RegExp): string[] =>
  readdirSync(racine, { withFileTypes: true })
    .filter((e) => e.isDirectory() && motif.test(e.name))
    .map((e) => e.name);

/** The path and the text of each day published before `date`, in the folder of the published data. */
export function journalPublie(donnees: string | undefined, date: string): [string, string][] {
  if (donnees === undefined) return [];
  const racine = path.join(donnees, "journal");
  if (!existsSync(racine)) return [];
  return dossiers(racine, /^\d{4}$/).flatMap((annee) =>
    dossiers(path.join(racine, annee), /^\d{2}$/).flatMap((mois) =>
      readdirSync(path.join(racine, annee, mois))
        .filter(
          (f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.startsWith(`${annee}-${mois}-`) && f.slice(0, 10) < date,
        )
        .map((f): [string, string] => [
          `journal/${annee}/${mois}/${f}`,
          readFileSync(path.join(racine, annee, mois, f), "utf8"),
        ]),
    ),
  );
}
