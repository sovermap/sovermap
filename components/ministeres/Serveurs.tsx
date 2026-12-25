import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { Lien } from "@/components/texte/Lien";
import { Siege } from "@/components/texte/Siege";
import { type Groupe, type Rang, rangsDesExploitants } from "@/lib/donnees/ministeres";
import type { IndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { siegeDeSociete, siegeDeZone } from "@/lib/i18n/sieges";

/**
 * « Who serves its sites »: the operators from the one that serves the most sites to the one that serves
 * the fewest, each with its seat, its number of sites and its share. The page's first sentences say it in words; the
 * domains of each operator follow on the page, in the list that it already carries.
 */
export function Serveurs({
  total,
  groupes,
  societes,
  titre,
  langue,
}: {
  /** How many sites the ministry has. */
  total: number;
  groupes: readonly Groupe[];
  /** The companies of the day, for the seat of each. */
  societes: IndexSocietes;
  /** The id of the title that names the table. */
  titre: string;
  langue: Langue;
}) {
  const d = dictionnaire(langue);
  const t = d.ministeres.serveurs;
  const f = formats(langue);
  const { montres, reste } = rangsDesExploitants(groupes);
  const part = (n: number): string =>
    total === 0 ? "" : (100 * n) / total < 1 ? t.moinsDeUn : f.pourcent(Math.round((100 * n) / total), 0);

  /** The seat of an operator; the zone alone when the day's index does not name it. */
  const siege = (r: Rang) => {
    const s = r.societe === null ? undefined : societes.get(r.societe);
    return s === undefined
      ? siegeDeZone(r.categorie, r.categorie === "non déterminé" ? d.fiche.inconnu : null, langue)
      : siegeDeSociete(s, langue);
  };

  return (
    <Fiche
      titre={titre}
      genre="l"
      colonnes="minmax(0,1fr) 16rem 3rem 4rem"
      entetes={[
        { nom: t.colonnes.exploitant },
        { nom: t.colonnes.sites, sorte: "n" },
        { nom: t.colonnes.part, sorte: "n" },
        { nom: t.colonnes.siege, sorte: "s" },
      ]}
      mots={[t.colonnes.siege]}
      retrait={langue === "en" ? "10.5rem" : "6rem"}
      place="3.5rem"
    >
      {montres.map((r) => (
        <tr key={r.societe ?? "aucune"} role="row">
          <Nom>
            {r.societe === null ? (
              d.ministeres[r.muets === true ? "sansReponse" : "sansSociete"]
            ) : (
              <Lien href={chemin(langue, `/societes/${r.societe}`)}>{nomAffiche(r.nom ?? "", langue)}</Lien>
            )}
          </Nom>
          <Case sorte="n">{f.nombre(r.sites)}</Case>
          <Case sorte="n" mot={t.colonnes.part}>
            {part(r.sites)}
          </Case>
          <Case sorte="s">
            <p>
              <Siege siege={siege(r)} />
            </p>
          </Case>
        </tr>
      ))}
      {reste.exploitants === 0 ? null : (
        <tr role="row">
          <Nom>{t.autres(reste.exploitants)}</Nom>
          <Case sorte="n">{f.nombre(reste.sites)}</Case>
          <Case sorte="n" mot={t.colonnes.part}>
            {part(reste.sites)}
          </Case>
          <Case sorte="s">{null}</Case>
        </tr>
      )}
    </Fiche>
  );
}
