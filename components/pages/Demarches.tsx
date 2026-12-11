import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { OutilsTableau } from "@/components/societes/OutilsTableau";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { Valeur } from "@/components/texte/Valeur";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { type DemarcheServie, lireIndexDemarches, servieDe } from "@/lib/donnees/demarches";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { type IndexSocietes, lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";

export function metadonneesDemarches(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  const titre = titreDePage("/demarches", d.demarches.titre, langue);
  return {
    title: titre,
    description: d.demarches.description,
    alternates: alternatesDe(langue, "/demarches"),
    // The site's general share image (« Qui héberge l'État ? »), as for the other pages that are not a record.
    openGraph: partageDe("accueil", d.meta.titre(titre), d.demarches.description, langue),
  };
}

/**
 * The name of its address: a raw value, which breaks only after a dot (DESIGN.md § 6; a démarche's name may not be its
 * domain's web name, which a Radiographie shows).
 */
function Adresse({ d, langue }: { d: DemarcheServie; langue: Langue }) {
  const t = dictionnaire(langue).demarches;
  if (d.hote === null) return <>{t.sansAdresse}</>;
  return (
    <>
      <span className="valeur">
        <Valeur texte={d.hote} />
      </span>
      {d.mesure === null ? <span className="releve-note"> {t.note(t.nonMesure)}</span> : null}
    </>
  );
}

/**
 * Who serves it (servieDe): the companies of the day's index, linked to their page; a company the index does not name
 * that day says so, as the Radiographie does; or why there is none.
 */
function Servie({ d, societes, langue }: { d: DemarcheServie; societes: IndexSocietes; langue: Langue }) {
  const mots = dictionnaire(langue);
  const t = mots.demarches;
  const s = servieDe(d.mesure, (cle) => societes.get(cle)?.nom);
  switch (s.sorte) {
    case "non mesuree":
      return null;
    case "sans reponse":
      return <>{t.etats[s.etat]}</>;
    case "servie":
      return (
        <>
          {s.societes.length === 0
            ? t.sansSociete
            : s.societes.map(({ cle, nom }, i) => (
                <span key={cle}>
                  {i > 0 ? t.separateur : null}
                  {nom === null ? (
                    mots.radiographie.mere.nomNonPublie
                  ) : (
                    <Link href={chemin(langue, `/societes/${cle}`)} prefetch={false}>
                      {nom}
                    </Link>
                  )}
                </span>
              ))}
          {s.partiel ? <span className="releve-note"> {t.note(t.partiel)}</span> : null}
        </>
      );
    default: {
      const jamais: never = s;
      return jamais;
    }
  }
}

// The démarches (C.8, D.2): those the DINUM's Observatoire follows, the most used first (the volume of its edition:
// what D.2 asks here, never a ranking of hosts), each with the name of its address and the companies that serve it that
// day. Never a mark of the Observatoire. Behind a closed door, no data is read: « not found ».
export async function PageDemarches({ langue, searchParams }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, rendered on demand with the day's data,
  // never frozen at build time (its caching: D.4).
  if (!sitePublic()) notFound();
  await exigerAdressePropre(chemin(langue, "/demarches"), searchParams);
  await connection();
  const mots = dictionnaire(langue);
  const t = mots.demarches;
  const { nombre } = formats(langue);
  /** The language of the Observatoire's own words, when the page's is another. */
  const francais = langueDesDonnees(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/demarches.json") : etat;
  if (lu.statut === "absent") notFound();
  const index = lu.statut === "ok" ? lireIndexDemarches(lu.donnees) : null;
  const luSocietes = etat.statut === "ok" ? await lecteur.fichier("index/exploitants.json") : etat;
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : null;
  if (index === null || societes === null || etat.statut !== "ok") indisponible();
  return (
    <Coque langue={langue} traduction="/demarches" large>
      <FilAriane
        langue={langue}
        miettes={[{ nom: mots.coque.navigation.demarches, chemin: chemin(langue, "/demarches") }]}
      />
      <h1 className="titre-page">{t.titre}</h1>
      <p className="chapo">{t.chapo}</p>
      {/* The edition's period is the Observatoire's own words (« octobre 2026 »): said in French on an English page. */}
      <p className="releve-note">
        <AvecValeurFrancaise
          langue={langue}
          phrase={(periode) => t.entete(nombre(index.demarches.length), String(index.edition), periode)}
          valeur={index.periode}
        />
      </p>
      {/* The table follows a source's edition (its words, its host names): rather than be clipped by the page's frame,
          it scrolls sideways inside its own, reachable by the keyboard (the review of the démarches' page). */}
      <OutilsTableau
        corps="demarches-lignes"
        langue={langue}
        tris={[
          { cle: "volume", libelle: t.tris.volume, sens: "decroissant", numerique: true },
          { cle: "nom", libelle: t.tris.nom, sens: "croissant", numerique: false },
        ]}
      />
      <div className="tableau-defilant" tabIndex={0} role="region" aria-label={t.tableau}>
        <table className="releve-table liste-releve" aria-label={t.tableau}>
          <thead>
            <tr>
              <th scope="col">{t.colonnes.demarche}</th>
              <th scope="col">{t.colonnes.perimetre}</th>
              <th scope="col" className="nombre">
                {t.colonnes.volume}
              </th>
              <th scope="col">{t.colonnes.adresse}</th>
              <th scope="col">{t.colonnes.servie}</th>
              <th scope="col">{t.colonnes.siege}</th>
            </tr>
          </thead>
          <tbody id="demarches-lignes">
            {index.demarches.map((d) => (
              <tr key={d.id} data-nom={d.nom} data-volume={d.volumeTotal ?? -1}>
                {/* The Observatoire's words, in French: said so on an English page (WCAG 3.1.2). */}
                <th scope="row" lang={francais}>
                  {d.nom}
                </th>
                <td lang={francais}>{d.perimetre}</td>
                <td className="nombre valeur">{d.volumeTotal === null ? t.sansVolume : nombre(d.volumeTotal)}</td>
                <td>
                  <Adresse d={d} langue={langue} />
                </td>
                <td>
                  <Servie d={d} societes={societes} langue={langue} />
                </td>
                <td className={d.mesure?.etat === "ok" && d.mesure.horsUE === true ? "hors-ue" : undefined}>
                  {d.mesure === null || d.mesure.etat !== "ok"
                    ? null
                    : d.mesure.categorie === "non déterminé" && d.mesure.raison !== null
                      ? mots.radiographie.raisonsCourtes[d.mesure.raison]
                      : mots.radiographie.categories[d.mesure.categorie]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="releve-note">
        <AvecValeurFrancaise
          langue={langue}
          phrase={(periode) => t.source(String(index.edition), periode)}
          valeur={index.periode}
        />
      </p>
    </Coque>
  );
}
