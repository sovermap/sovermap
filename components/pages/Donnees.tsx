import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { ListeAttributions } from "@/components/donnees/ListeAttributions";
import { SourcesDuJour } from "@/components/donnees/SourcesDuJour";
import { AvecValeurFrancaise } from "@/components/texte/Francais";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { attributionsDe } from "@/lib/donnees/attributions";
import { editionDemarches } from "@/lib/donnees/demarches";
import { adresseFichierOuvert, donneesOuvertesDe, FICHIERS_OUVERTS } from "@/lib/donnees/ouvertes";
import { indisponible } from "@/lib/donnees/indisponible";
import { compteDonnees, lecteur } from "@/lib/donnees/lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, jsonLdDataset, partageDe, titreDePage } from "@/lib/referencement";
import { origineDuSite, sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

/** The open data's words in a language (lib/i18n/fr-donnees.ts, lib/i18n/en-donnees.ts). */
const motsDe = (langue: Langue) => (langue === "en" ? anglais : francais);

export function metadonneesDonnees(langue: Langue): Metadata {
  const t = motsDe(langue);
  const titre = titreDePage("/donnees", t.titre, langue);
  return {
    title: titre,
    description: t.description,
    alternates: alternatesDe(langue, "/donnees"),
    openGraph: partageDe("accueil", dictionnaire(langue).meta.titre(titre), t.description, langue),
  };
}

// The open data (F.1): the day's files in the « donnees-courant » release, their licences, the day's dated sources,
// the method's version, the sources' attributions with the real dates of their files, how to check a file; and the
// Dataset structured data (D.7). Behind a closed door: « not found ».
export async function PageDonnees({ langue, searchParams }: PropsPage) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(chemin(langue, "/donnees"), searchParams);
  await connection();
  const t = motsDe(langue);
  const { date } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const d = donneesOuvertesDe(etat.donnees);
  // The démarches' edition, when their index is published: card 55 asks its attribution here. An index published that
  // does not read gives an error, never a page cached without that attribution.
  const demarches = editionDemarches(await lecteur.fichier("index/demarches.json"));
  if (demarches.statut === "indisponible") indisponible();
  const compte = compteDonnees(process.env);
  const fichiers = FICHIERS_OUVERTS.map((f) => ({ fichier: f, adresse: adresseFichierOuvert(f, compte) }));
  return (
    <Coque langue={langue} traduction="/donnees">
      <FilAriane langue={langue} miettes={[{ nom: t.titre, chemin: chemin(langue, "/donnees") }]} />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      <section className="texte-section" aria-labelledby="donnees-fichiers">
        <h2 id="donnees-fichiers">{t.fichiers}</h2>
        <p>{t.fichiersDate(date(d.date))}</p>
        {/* The reference to cite, word for word the one of etat.json (pipeline/citer.ts), once the day is published; in
            French on an English page, marked as such (WCAG 3.1.2). */}
        {d.citer === null ? null : (
          <p>
            <AvecValeurFrancaise langue={langue} phrase={t.citer} valeur={d.citer} />
          </p>
        )}
        {fichiers.every(({ adresse }) => adresse === null) ? <p>{t.sansLiens}</p> : null}
        <ul>
          {fichiers.map(({ fichier, adresse }) => (
            <li key={fichier}>
              {adresse === null ? (
                <span className="valeur">{fichier}</span>
              ) : (
                <a href={adresse} className="valeur">
                  {fichier}
                </a>
              )}{" "}
              {t.noms[fichier]}
            </li>
          ))}
        </ul>
      </section>
      <section className="texte-section" aria-labelledby="donnees-licences">
        <h2 id="donnees-licences">{t.licences}</h2>
        <ul>
          {t.licencesTexte.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>
      <SourcesDuJour donnees={d} langue={langue} />
      <ListeAttributions
        attributions={attributionsDe(etat.donnees, demarches.statut === "ok" ? demarches : null, langue)}
        langue={langue}
        francaises={demarches.statut === "ok" ? [demarches.periode] : []}
      />
      <section className="texte-section" aria-labelledby="donnees-verifier">
        <h2 id="donnees-verifier">{t.verifier}</h2>
        <p>{t.verifierTexte}</p>
        <pre className="commande valeur" tabIndex={0} aria-label={t.commandeWindows}>
          {t.commandes.windows}
        </pre>
        <pre className="commande valeur" tabIndex={0} aria-label={t.commandeUnix}>
          {t.commandes.unix}
        </pre>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdDataset(
            origineDuSite(),
            d.date,
            fichiers.flatMap(({ fichier, adresse }) =>
              adresse !== null && fichier.startsWith("sovermap-") ? [{ fichier, adresse }] : [],
            ),
            langue,
          ),
        }}
      />
    </Coque>
  );
}
