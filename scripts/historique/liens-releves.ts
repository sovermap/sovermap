// What a provider's own file raised on a published day, applied again to the tables a replay reads (method 0.6: the ranges
// a provider publishes are a second producer of the link « network (AS) → company », pipeline/plages-fournisseurs.ts).
// The state of the day says it among its rules (etat.json, versions.regles.fournisseurs), one mark for each link raised:
// « 64496:plages-exemple », the AS and the provider's file. The mark is enough: all the file does is to add itself to the
// sources of that link. Nothing is guessed: a mark that does not read, or that the tables do not explain (a file the code
// does not know, an AS without a row, a company the file does not speak for), is given back as it is, and nothing is replayed.
import { LIEN_RELEVE as MARQUE } from "../../lib/donnees/historique";
import { FOURNISSEURS, type FournisseurPlages } from "../../pipeline/plages-fournisseurs";
import type { ReferentielAs } from "../../pipeline/societes";

/** What the replay asks of a provider: the name of its file, and the companies the file speaks for. */
export type FournisseurReleve = Pick<FournisseurPlages, "source" | "titre" | "url" | "societes">;

/**
 * The providers that the collection no longer reads, or that the referentials name with another key today. A published day
 * keeps the mark and the key of its own day: without them here, every past day of that provider would be left out of the
 * replay. A provider that leaves FOURNISSEURS, or whose company changes its key, moves here as it was
 * (tests/historique-liens-releves.test.ts keeps the list of the pairs ever published).
 */
export const FOURNISSEURS_PASSES: readonly FournisseurReleve[] = [];

/** The marks of a state's rules: none when the state does not say them (before the method 0.6), null when they do not read. */
export function marquesDesRegles(valeur: unknown): string[] | null {
  if (valeur === undefined) return [];
  if (!Array.isArray(valeur) || valeur.length > 10_000) return null;
  const marques = valeur.filter((m): m is string => typeof m === "string" && MARQUE.test(m));
  return marques.length === valeur.length ? marques.sort() : null;
}

/** The AS table with the links of these marks raised, or the first mark that nothing explains. `date`: the day of the state. */
export function avecLiensReleves(
  tableAs: ReferentielAs,
  marques: readonly string[],
  date: string,
  fournisseurs: readonly FournisseurReleve[] = [...FOURNISSEURS, ...FOURNISSEURS_PASSES],
): { tableAs: ReferentielAs } | { inexpliquee: string } {
  const lignes = { ...tableAs.as };
  for (const marque of marques) {
    const [, asn = "", source = ""] = MARQUE.exec(marque) ?? [];
    const ligne = lignes[asn];
    if (ligne === undefined) return { inexpliquee: marque };
    const fournisseur = fournisseurs.find((f) => f.source === source && f.societes.includes(ligne.societe));
    if (fournisseur === undefined) return { inexpliquee: marque };
    lignes[asn] = {
      ...ligne,
      sources: [...ligne.sources, { titre: fournisseur.titre, url: fournisseur.url, lu_le: date }],
    };
  }
  return { tableAs: marques.length === 0 ? tableAs : { ...tableAs, as: lignes } };
}
