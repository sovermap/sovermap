// Reads, in the repository, what the list of the sites people look for is made of (scripts/lib/sites-cherches.ts): the
// last dated copy of the SIG's list, the Observatoire's démarches, and the tables that turn a site's name into its
// registered domain. Shared by scripts/sites-cherches.ts and its test.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { lireCopiePerimetre, uniteDe } from "../../pipeline/perimetre";
import { lireListeSuffixes } from "../../pipeline/psl";
import { sitesCherches } from "./sites-cherches";

/** The last file of a folder whose name ends in a date, by that date. */
function dernier(dossier: string, motif: RegExp): string {
  const noms = readdirSync(dossier)
    .filter((n) => motif.test(n))
    .sort();
  const nom = noms.at(-1);
  if (nom === undefined) throw new Error(`sites cherchés : aucun fichier ${motif} dans ${dossier}`);
  return nom;
}

export function lireLesSites(racine: string): string[] {
  const dossier = (...segments: string[]) => path.join(racine, "referentiels", ...segments);
  const lire = (...segments: string[]) => readFileSync(dossier(...segments), "utf8");
  const sig = dernier(dossier("perimetre"), /^sig-\d{4}-\d{2}-\d{2}\.csv$/);
  const psl = dernier(dossier("psl"), /^public_suffix_list-\d{4}-\d{2}-\d{2}\.dat$/);
  const suffixes = lireListeSuffixes(lire("psl", psl));
  const { domaines } = JSON.parse(lire("plateformes-tierces.json")) as { domaines: string[] };
  const plateformes = new Set(domaines);
  const { demarches } = JSON.parse(lire("demarches.json")) as { demarches: { hote: string | null }[] };
  return sitesCherches(
    {
      audience: lireCopiePerimetre("sig", sig.slice(4, 14), lire("perimetre", sig)).sites,
      demarches: demarches.flatMap((d) => d.hote ?? []),
    },
    (nom) => uniteDe(nom, suffixes, plateformes),
  );
}
