"use client";

import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { Lien } from "@/components/texte/Lien";
import type { LigneDeListe } from "@/lib/donnees/carte-territoires";
import { adresseCommune, adresseGroupement } from "@/lib/donnees/territoires";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";

/**
 * The communes of a département, or its groups of communes, each with its number of domains and a link to its page (a
 * group without a SIREN has none). A component of the browser, although nothing moves in it: the page sends its rows
 * once, to it and to the panel of the map, instead of writing up to 800 rows twice, tag by tag.
 */
export function TableDeTerritoires({
  langue,
  titre,
  colonnes,
  genre,
  lignes,
}: {
  langue: Langue;
  /** The id of the title that names the table. */
  titre: string;
  colonnes: readonly [nom: string, domaines: string];
  genre: "commune" | "groupement";
  lignes: readonly LigneDeListe[];
}) {
  const { nombre } = formats(langue);
  const adresse = genre === "commune" ? adresseCommune : adresseGroupement;
  return (
    <Fiche
      titre={titre}
      colonnes="minmax(0,1fr) 6rem"
      entetes={[{ nom: colonnes[0] }, { nom: colonnes[1], sorte: "n" }]}
    >
      {lignes.map(([code, nom, domaines]) => (
        <tr key={code ?? nom} role="row">
          <Nom>{code === null ? nom : <Lien href={chemin(langue, adresse(code, nom))}>{nom}</Lien>}</Nom>
          <Case sorte="n">{nombre(domaines)}</Case>
        </tr>
      ))}
    </Fiche>
  );
}
