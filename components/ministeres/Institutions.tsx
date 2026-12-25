import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { langueDesDonnees } from "@/components/texte/Francais";
import { Lien } from "@/components/texte/Lien";
import { Siege } from "@/components/texte/Siege";
import { Texte } from "@/components/texte/Texte";
import { INSTITUTIONS } from "@/lib/donnees/institutions";
import type { DomaineServi } from "@/lib/donnees/ministeres";
import { type IndexSocietes, nomPays, type SocieteIndex } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { type SiegeDit, siegeDeSociete, siegeDeZone } from "@/lib/i18n/sieges";

/**
 * The institutions that no ministry holds (lib/donnees/institutions.ts), each with its site and the operator that serves it
 * that day: `sites` are those that the day measured, and an institution whose site is not among them has no line.
 */
export function Institutions({
  sites,
  societes,
  langue,
}: {
  sites: readonly DomaineServi[];
  societes: IndexSocietes;
  langue: Langue;
}) {
  const d = dictionnaire(langue);
  const t = d.ministeres.institutions;
  const parDomaine = new Map(sites.map((s) => [s.domaine, s]));
  /** The retained seat; when there is none, why, and the operator's own. */
  const siegeDeSite = (s: DomaineServi, societe: SocieteIndex): SiegeDit => {
    // Several operators may serve a site: another one may give it its category.
    if (s.categorie !== "non déterminé" && s.categorie !== societe.categorie)
      return siegeDeZone(s.categorie, null, langue);
    const siege = siegeDeSociete(societe, langue);
    if (siege.connu) return siege;
    const raison = s.motif === "mere-non-trouvee" ? `, ${d.radiographie.raisonsCourtes[s.motif]}` : "";
    const propre = nomPays(societe.pays, langue) ?? societe.pays;
    return {
      ...siege,
      texte: `${siege.texte}${raison} (${d.fiche.siegePropre.toLowerCase()}${d.fiche.deuxPoints}${propre})`,
    };
  };
  /** Who serves a site, then the retained seat, or why there is none. */
  const servie = (s: DomaineServi) => {
    const societe = s.societe === null ? undefined : societes.get(s.societe);
    if (societe === undefined)
      return <p className="z">{s.motif === "ne-repond-pas" ? d.territoires.neRepondPas : d.demarches.sansSociete}</p>;
    return (
      <>
        <p>
          <Texte texte={nomAffiche(societe.nom, langue)} />
        </p>
        <p>
          <Siege siege={siegeDeSite(s, societe)} />
        </p>
      </>
    );
  };
  return (
    <section className="releve" aria-labelledby="titre-institutions">
      <h2 id="titre-institutions">{t.titre}</h2>
      <p className="releve-note">{t.phrase}</p>
      <Fiche
        titre="titre-institutions"
        genre="l"
        colonnes="minmax(0,1fr) 25rem"
        entetes={[
          { nom: t.colonnes.institution },
          {
            nom: (
              <>
                <span>{t.colonnes.exploitant}</span> <span>{t.colonnes.siege}</span>
              </>
            ),
            sorte: "s",
          },
          { nom: t.colonnes.site, sorte: "d" },
        ]}
        mots={[t.colonnes.exploitant, t.colonnes.siege]}
        retrait={langue === "en" ? "10.5rem" : "6rem"}
        place="0px"
      >
        {INSTITUTIONS.flatMap(({ nom, domaine, anglais }) => {
          const site = parDomaine.get(domaine);
          if (site === undefined) return [];
          return [
            <tr key={domaine} role="row">
              <Nom>
                <Lien href={chemin(langue, `/radiographie/${domaine}`)} lang={langueDesDonnees(langue)}>
                  {nom}
                </Lien>
              </Nom>
              <Case sorte="s">{servie(site)}</Case>
              <Case sorte="d">
                {langue === "en" ? `${anglais} · ` : null}
                <span className="valeur">{domaine}</span>
              </Case>
            </tr>,
          ];
        })}
      </Fiche>
    </section>
  );
}
