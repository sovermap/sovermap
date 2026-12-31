import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { IconeTelecharger } from "@/components/coque/Icones";
import { TetePage } from "@/components/coque/TetePage";
import { ListeAttributions } from "@/components/donnees/ListeAttributions";
import { SourcesDuJour } from "@/components/donnees/SourcesDuJour";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { AvecValeurFrancaise } from "@/components/texte/Francais";
import { Texte } from "@/components/texte/Texte";
import { attributionsDe } from "@/lib/donnees/attributions";
import { editionDemarches } from "@/lib/donnees/demarches";
import {
  adresseFichierOuvert,
  contenuDe,
  CONTENUS,
  donneesOuvertesDe,
  FICHIERS_OUVERTS,
  formatDuFichier,
} from "@/lib/donnees/ouvertes";
import { indisponible } from "@/lib/donnees/indisponible";
import { compteDonnees, lecteur } from "@/lib/donnees/lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { jsonLdDataset, titreDePage } from "@/lib/referencement";
import { origineDuSite, sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

/** The open data's words in a language (lib/i18n/fr-donnees.ts, lib/i18n/en-donnees.ts). */
const motsDe = (langue: Langue) => (langue === "en" ? anglais : francais);

// The open data: the day's files in the « donnees-courant » release, their licences, the day's dated sources,
// the method's version, the sources' attributions with the real dates of their files, how to check a file; and the
// Dataset structured data. Behind a closed door: « not found ».
export async function PageDonnees({ langue }: PropsPage) {
  if (!sitePublic()) notFound();
  const t = motsDe(langue);
  const { dateDite } = formats(langue);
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
    <Coque
      langue={langue}
      entete={{ titre: titreDePage("/donnees", t.titre, langue), description: t.description, adresse: "/donnees" }}
    >
      <TetePage
        langue={langue}
        miettes={[{ nom: dictionnaire(langue).coque.navigation.donnees, chemin: chemin(langue, "/donnees") }]}
        titre={<TitrePage>{t.titre}</TitrePage>}
        phrases={[t.chapo]}
      />
      <section className="texte-section" aria-labelledby="donnees-fichiers">
        <h2 id="donnees-fichiers">{t.fichiers}</h2>
        <p className="reference">{t.fichiersDate(dateDite(d.date))}</p>
        {fichiers.every(({ adresse }) => adresse === null) ? <p>{t.sansLiens}</p> : null}
        <Fiche
          titre="donnees-fichiers"
          colonnes="minmax(0, 1fr) auto"
          entetes={[{ nom: t.colonnes.contenu }, { nom: t.colonnes.telecharger, sorte: "t" }]}
        >
          {CONTENUS.map((contenu) => (
            <tr key={contenu} role="row">
              <Nom>
                <div>{t.noms[contenu].nom}</div>
                <div className="d">{t.noms[contenu].texte}</div>
              </Nom>
              <Case sorte="t">
                {/* The word of the key is the format; who listens to the page hears the file's name after it. A file without
                    an address keeps its key, pale and said unavailable. */}
                {fichiers
                  .filter(({ fichier }) => contenuDe(fichier) === contenu)
                  .map(({ fichier, adresse }) => (
                    <a
                      key={fichier}
                      className="bouton"
                      {...(adresse === null ? { role: "link", "aria-disabled": true } : { href: adresse })}
                    >
                      <IconeTelecharger />
                      {formatDuFichier(fichier)}
                      <span className="cache"> {fichier}</span>
                    </a>
                  ))}
              </Case>
            </tr>
          ))}
        </Fiche>
        {/* The reference to cite, word for word the one of etat.json (pipeline/citer.ts), once the day is published; in
            French on an English page, marked as such (WCAG 3.1.2). */}
        {d.citer === null ? null : (
          <p className="reference">
            <AvecValeurFrancaise langue={langue} phrase={t.citer} valeur={d.citer} />
          </p>
        )}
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
      />
      <section className="texte-section" aria-labelledby="donnees-verifier">
        <h2 id="donnees-verifier">{t.verifier}</h2>
        <p>
          <Texte texte={t.verifierTexte} />
        </p>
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
