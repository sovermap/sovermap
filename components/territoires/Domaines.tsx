import { Exploitants } from "@/components/societes/Exploitants";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Siege } from "@/components/texte/Siege";
import { Valeur } from "@/components/texte/Valeur";
import type { SitesServis } from "@/lib/donnees/sites-servis";
import type { DomaineTerritoire } from "@/lib/donnees/territoires";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { siegeDeMesure, siegeDeZone } from "@/lib/i18n/sieges";
import { lienRadiographie } from "@/lib/liens";

/**
 * The sites of a territory (D.2): each domain, linked to its Radiographie, with the category of its retained seat, in
 * the order of their names; « aucun » when there is none that day. In English, a domain outside the « État » perimeter
 * leads to its French Radiographie (`etat`: the day's « État » domains; plan K). `servis`: who serves them, when the page
 * has read it (lib/donnees/sites-servis.ts): the operators then stand before the seat, which says its country.
 */
export function Domaines({
  domaines,
  titre,
  langue,
  etat,
  servis,
}: {
  domaines: readonly DomaineTerritoire[];
  titre: string;
  langue: Langue;
  etat: ReadonlySet<string>;
  servis: SitesServis | null;
}) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  /** Why a site has no seat, in words. */
  const raison = (x: DomaineTerritoire): string | null =>
    !x.repond
      ? t.neRepondPas
      : x.categorie === "non déterminé" && x.raison !== null
        ? d.radiographie.raisonsCourtes[x.raison]
        : null;
  /** Who serves a site, then from where; the seat alone, by its zone, when the operators were not read. */
  const servi = (x: DomaineTerritoire) => {
    const cles = servis?.exploitants.get(x.domaine);
    if (servis === null || cles === undefined)
      return (
        <p>
          <Siege siege={siegeDeZone(x.repond ? x.categorie : "non déterminé", raison(x), langue)} />
        </p>
      );
    if (!x.repond) return <p className="z">{t.neRepondPas}</p>;
    return (
      <>
        {cles.length === 0 ? (
          <p className="z">{d.demarches.sansSociete}</p>
        ) : (
          <p>
            <Exploitants cles={cles} societes={servis.societes} langue={langue} />
          </p>
        )}
        <p>
          <Siege siege={siegeDeMesure({ ...x, societes: cles }, servis.societes, langue)} />
        </p>
      </>
    );
  };
  if (domaines.length === 0) return <p>{t.aucun}</p>;
  return (
    <Fiche
      titre={titre}
      genre="l"
      colonnes="minmax(0,1fr) 25rem"
      entetes={[
        { nom: t.colonnes.domaine },
        {
          nom:
            servis === null ? (
              t.colonnes.categorie
            ) : (
              <>
                <span>{t.colonnes.exploitant}</span> <span>{t.colonnes.categorie}</span>
              </>
            ),
          sorte: "s",
        },
      ]}
      mots={servis === null ? [t.colonnes.categorie] : [t.colonnes.exploitant, t.colonnes.categorie]}
      retrait={langue === "en" ? "10.5rem" : "6rem"}
      place="0px"
    >
      {[...domaines]
        .sort((a, b) => (a.domaine < b.domaine ? -1 : a.domaine > b.domaine ? 1 : 0))
        .map((x) => (
          <tr key={x.domaine} role="row">
            <Nom>
              <LienDuSite lien={lienRadiographie(langue, x.domaine, etat)}>
                <Valeur texte={x.domaine} />
              </LienDuSite>
            </Nom>
            <Case sorte="s">{servi(x)}</Case>
          </tr>
        ))}
    </Fiche>
  );
}
