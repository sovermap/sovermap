import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { OutilsTableau } from "@/components/societes/OutilsTableau";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexSocietes, nomPays, type SocieteIndex } from "@/lib/donnees/radiographie";
import { societesTriees } from "@/lib/donnees/societes";
import { phraseDeControle } from "@/lib/i18n/controles";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

export function metadonneesSocietes(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  return {
    title: d.societes.titreMeta,
    description: d.societes.description,
    alternates: alternatesDe(langue, "/societes"),
    openGraph: partageDe("societe", d.meta.titre(d.societes.titreMeta), d.societes.description, langue),
  };
}

/**
 * The retained seat (the farther of the company's and its ultimate parent's), as the table says it, and the state of its
 * proof, drawn before it (chantier 6, F.6): the seat is established, or the parent company was not found (the company's
 * own country and its category stay), or the seat is not determined. The words of the state are said to the readers who
 * do not see the mark, and the legend above the table says them to everyone: the line no longer repeats them.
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
// never a ranking), each with its retained seat (ARRÊT 2: the farther of its own and its ultimate parent's) and the
// number of domains it serves, in a table (point 11, Q2 A, chosen by the owner on 22/11/2026). Behind a closed door, no
// data is read: « not found ».
export async function PageSocietes({ langue, searchParams }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, rendered on demand with the day's data,
  // never frozen at build time (its caching: D.4).
  if (!sitePublic()) notFound();
  await exigerAdressePropre(chemin(langue, "/societes"), searchParams);
  await connection();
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
    <Coque langue={langue} traduction="/societes" large>
      <FilAriane langue={langue} miettes={[{ nom: t.miette, chemin: chemin(langue, "/societes") }]} />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      <p className="releve-note" id="societes-liste">
        {t.entete(nombre(societes.length))}
      </p>
      <p className="releve-note">{t.baseListe}</p>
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
            return (
              <tr key={cle} data-nom={s.nom} data-domaines={s.domaines}>
                <th scope="row">
                  <Link href={chemin(langue, `/societes/${cle}`)} prefetch={false}>
                    {s.nom}
                  </Link>
                  {s.controle === null ? null : (
                    <span className="liste-controle">{phraseDeControle(cle, s, langue)}</span>
                  )}
                </th>
                <td>
                  <i className={`preuve preuve-${siege.etat}`} aria-hidden="true" />
                  <span className="cache">
                    {t.preuve[siege.etat]}
                    {t.preuveSuite}
                  </span>
                  {siege.texte}
                </td>
                <td className="nombre valeur">{nombre(s.domaines)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Coque>
  );
}
