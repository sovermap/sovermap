import { notFound } from "next/navigation";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { phrasesDuTerritoire, sommeDesRepartitions } from "@/lib/donnees/phrases";
import { lireIndexTerritoires, territoiresVides } from "@/lib/donnees/territoires";
import { premierDuTerritoire } from "@/lib/donnees/territoires-lecture";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

// The territories (D.2, decision C2-2): the map of France, with the one list of the régions beside it and the overseas
// collectivities that it does not draw (in the order of their names: a list, never a ranking), each with its number of
// domains. Nothing under the map. Behind a closed door, no data is read: « not found ».
export async function PageTerritoires({ langue }: PropsPage) {
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.territoires;
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/territoires.json") : etat;
  if (lu.statut === "absent") notFound();
  const index = lu.statut === "ok" ? lireIndexTerritoires(lu.donnees) : null;
  if (index === null || etat.statut !== "ok") indisponible();
  // No office of the local directory yet: the page says why, and when it will come, rather than a list of zeros (E.1).
  const vide = territoiresVides(index);
  const parts = vide ? null : partsDe(index);
  const phrases =
    parts === null
      ? []
      : phrasesDuTerritoire(
          null,
          sommeDesRepartitions(parts.regions.values()),
          langue,
          await premierDuTerritoire(index.premier),
        );
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreDePage("/territoires", t.titre, langue),
        description: t.description,
        adresse: "/territoires",
      }}
      large
    >
      <FilAriane
        langue={langue}
        miettes={[{ nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") }]}
      />
      <TitrePage>{t.titre}</TitrePage>
      <p className="chapo">
        <Texte texte={[...phrases, t.chapo].join(" ")} />
      </p>
      {phrases.length === 0 ? null : <p className="releve-note">{d.reponses.siegeRetenu}</p>}
      <section className="releve" aria-labelledby="territoires-carte">
        <h2 id="territoires-carte">{d.carteTerritoires.carte.section}</h2>
        <CarteDescente langue={langue} index={index} parts={parts} vide={vide} />
      </section>
      {vide ? <p className="releve">{t.attenteAnnuaire}</p> : null}
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
