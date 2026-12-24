import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { OutilsTableau } from "@/components/societes/OutilsTableau";
import { Lien } from "@/components/texte/Lien";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { phrasesDesSocietes } from "@/lib/donnees/phrases";
import { lireIndexSocietes, nomPays, type SocieteIndex } from "@/lib/donnees/radiographie";
import { societesTriees } from "@/lib/donnees/societes";
import { phraseDeControle } from "@/lib/i18n/controles";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

/**
 * The retained seat (the farther of the company's and its ultimate parent's), as the table says it, and the state of its
 * proof, drawn before it: the seat is established, or the parent company was not found (the company's
 * own country and its category stay), or the seat is not determined. Under it, each line says in words what is known and
 * what is not: a mark alone beside a country read as a contradiction.
 */
function siegeDe(s: SocieteIndex, langue: Langue): { texte: string; etat: "trouvee" | "sans" | "inconnue" } {
  const d = dictionnaire(langue);
  // Always a country: the retained seat's, else the company's own (a company outside Europe whose parent was not
  // found); a company whose parent was not found, and whose category stays undetermined, says so (D.7).
  const sonPays = nomPays(s.pays, langue) ?? s.pays;
  const categorie = d.radiographie.categories[s.categorie];
  if (s.categorie === "non déterminé") return { texte: sonPays, etat: "inconnue" };
  // A seat not established (its parent not found; a company outside Europe by its own seat): its own country and its
  // category, never « retained seat » (siegeRetenu, pipeline/societes.ts).
  if (s.paysRetenu === null) return { texte: d.societes.siegeCourt(sonPays, categorie), etat: "sans" };
  return { texte: d.societes.siegeCourt(nomPays(s.paysRetenu, langue) ?? categorie, categorie), etat: "trouvee" };
}

// The companies (D.2, R9): those that host or deliver the measured sites that day, in alphabetical order (a list,
// never a ranking), each with its retained seat (the farther of its own and its ultimate parent's) and the
// number of domains it serves, in a table. Behind a closed door, no
// data is read: « not found ».
export async function PageSocietes({ langue }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, prepared at build from the day's
  // publication.
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.societes;
  const { nombre } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/exploitants.json") : etat;
  const index = lu.statut === "ok" ? lireIndexSocietes(lu.donnees) : null;
  if (lu.statut === "absent") notFound();
  if (index === null || etat.statut !== "ok") indisponible();
  const societes = societesTriees(index);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreDePage("/societes", t.titre, langue),
        description: t.description,
        adresse: "/societes",
        partage: "societe",
      }}
      large
    >
      <FilAriane
        langue={langue}
        miettes={[{ nom: d.coque.navigation.societes, chemin: chemin(langue, "/societes") }]}
      />
      <TitrePage>{t.titre}</TitrePage>
      <p className="chapo">
        <Texte texte={phrasesDesSocietes(index, langue).join(" ")} />
      </p>
      <p className="releve-note" id="societes-liste">
        {t.entete(nombre(societes.length))}
      </p>
      <p className="releve-note">
        {d.reponses.siegeRetenu} {t.baseListe}
      </p>
      <ul className="legende-preuve" aria-label={t.legendePreuve}>
        {(["trouvee", "sans", "inconnue"] as const).map((etat) => (
          <li key={etat}>
            <i className={`preuve preuve-${etat}`} aria-hidden="true" />
            {t.preuve[etat]}
          </li>
        ))}
      </ul>
      <OutilsTableau
        corps="societes-lignes"
        langue={langue}
        tris={[
          { cle: "nom", libelle: t.tris.nom, sens: "croissant", numerique: false },
          { cle: "domaines", libelle: t.tris.domaines, sens: "decroissant", numerique: true },
        ]}
      />
      <table className="releve-table liste-releve" aria-labelledby="societes-liste">
        <thead>
          <tr>
            <th scope="col">{t.colonnes.societe}</th>
            <th scope="col">{t.colonnes.siege}</th>
            <th scope="col" className="nombre">
              {t.colonnes.domaines}
            </th>
          </tr>
        </thead>
        <tbody id="societes-lignes">
          {societes.map(([cle, s]) => {
            const siege = siegeDe(s, langue);
            const nom = nomAffiche(s.nom, langue);
            return (
              <tr key={cle} data-nom={nom} data-domaines={s.domaines}>
                <th scope="row">
                  <Lien href={chemin(langue, `/societes/${cle}`)}>{nom}</Lien>
                  {s.controle === null ? null : (
                    <span className="liste-controle">{phraseDeControle(cle, s, langue)}</span>
                  )}
                </th>
                <td>
                  <i className={`preuve preuve-${siege.etat}`} aria-hidden="true" />
                  {siege.texte}
                  <span className="liste-controle">{t.preuve[siege.etat]}</span>
                </td>
                <td className="nombre">{nombre(s.domaines)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Coque>
  );
}
