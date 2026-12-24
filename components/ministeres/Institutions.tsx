import { langueDesDonnees } from "@/components/texte/Francais";
import { Lien } from "@/components/texte/Lien";
import { INSTITUTIONS } from "@/lib/donnees/institutions";
import type { DomaineServi } from "@/lib/donnees/ministeres";
import { type IndexSocietes, nomPays } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";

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
  const exploitant = (s: DomaineServi): string => {
    const societe = s.societe === null ? undefined : societes.get(s.societe);
    if (societe === undefined) {
      const dit = s.motif === "ne-repond-pas" ? d.territoires.neRepondPas : d.ministeres.sansSociete;
      return dit.charAt(0).toUpperCase() + dit.slice(1);
    }
    const pays = nomPays(societe.paysRetenu ?? societe.pays, langue) ?? "";
    return d.radiographie.societe(
      nomAffiche(societe.nom, langue),
      societe.paysRetenu === null ? d.societes.siegeSansMere(pays) : pays,
    );
  };
  return (
    <section className="releve" aria-labelledby="titre-institutions">
      <h2 id="titre-institutions">{t.titre}</h2>
      <p className="releve-note">{t.phrase}</p>
      <table className="releve-table liste-releve" aria-labelledby="titre-institutions">
        <thead>
          <tr>
            <th scope="col">{t.colonnes.institution}</th>
            <th scope="col">{t.colonnes.exploitant}</th>
          </tr>
        </thead>
        <tbody>
          {INSTITUTIONS.flatMap(({ nom, domaine, anglais }) => {
            const site = parDomaine.get(domaine);
            if (site === undefined) return [];
            const horsUE = site.categorie === "hors d'Europe" || site.categorie === "Europe hors UE";
            return [
              <tr key={domaine}>
                <th scope="row">
                  <Lien href={chemin(langue, `/radiographie/${domaine}`)} lang={langueDesDonnees(langue)}>
                    {nom}
                  </Lien>
                  <span className="liste-controle">
                    {langue === "en" ? `${anglais} · ` : null}
                    <span className="valeur">{domaine}</span>
                  </span>
                </th>
                <td className={horsUE ? "hors-ue" : undefined}>{exploitant(site)}</td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </section>
  );
}
