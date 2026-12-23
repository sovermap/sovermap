"use client";

import Link from "next/link";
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
    <table className="releve-table liste-releve" aria-labelledby={titre}>
      <thead>
        <tr>
          <th scope="col">{colonnes[0]}</th>
          <th scope="col" className="nombre">
            {colonnes[1]}
          </th>
        </tr>
      </thead>
      <tbody>
        {lignes.map(([code, nom, domaines]) => (
          <tr key={code ?? nom}>
            <th scope="row">
              {code === null ? (
                nom
              ) : (
                <Link href={chemin(langue, adresse(code, nom))} prefetch={false}>
                  {nom}
                </Link>
              )}
            </th>
            <td className="nombre valeur">{nombre(domaines)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
