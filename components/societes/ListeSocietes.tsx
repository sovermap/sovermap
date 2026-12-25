import { Detention } from "@/components/societes/Detention";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { Lien } from "@/components/texte/Lien";
import { Siege } from "@/components/texte/Siege";
import { Texte } from "@/components/texte/Texte";
import type { SocieteIndex } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { siegeDeSociete } from "@/lib/i18n/sieges";

/**
 * Companies and public bodies in a table, in the order given: the name, the domains it serves, its retained seat, then its
 * parent or what it is. `siege`: « ailleurs » when the page is the one of a country, which is the retained seat of all of
 * them, and « deux » when both seats are said, the retained one being in another country.
 */
export function ListeSocietes({
  titre,
  liste,
  siege = "retenu",
  corps,
  langue,
}: {
  titre: string;
  liste: readonly (readonly [cle: string, SocieteIndex])[];
  siege?: "retenu" | "ailleurs" | "deux";
  corps?: string;
  langue: Langue;
}) {
  const d = dictionnaire(langue);
  const t = d.societes.colonnes;
  const { nombre } = formats(langue);
  const retenu = siege === "retenu";
  return (
    <Fiche
      titre={titre}
      genre="l"
      colonnes={retenu ? "minmax(0,1fr) 21rem 7rem" : "minmax(0,1fr) 7rem"}
      entetes={[
        { nom: t.societe },
        { nom: t.domaines, sorte: "n" },
        ...(retenu ? [{ nom: t.siege, sorte: "s" as const }] : []),
        { nom: t.precision, sorte: "d" },
      ]}
      mots={[t.siege]}
      entre={d.fiche.deuxPoints}
      retrait={langue === "en" ? "10.5rem" : siege === "deux" ? "11rem" : "9rem"}
      place="3.5rem"
      {...(corps === undefined ? {} : { corps })}
    >
      {liste.map(([cle, s]) => {
        const nom = nomAffiche(s.nom, langue);
        return (
          <tr key={cle} role="row" data-nom={corps && nom} data-domaines={corps && s.domaines}>
            <Nom>
              <Lien href={chemin(langue, `/societes/${cle}`)}>
                <Texte texte={nom} />
              </Lien>
            </Nom>
            <Case sorte="n">{nombre(s.domaines)}</Case>
            {retenu ? (
              <Case sorte="s">
                <p>
                  <Siege siege={siegeDeSociete(s, langue, true)} />
                </p>
              </Case>
            ) : null}
            <Case sorte="d">
              <Detention cle={cle} s={s} deux={siege === "deux"} langue={langue} />
            </Case>
          </tr>
        );
      })}
    </Fiche>
  );
}
