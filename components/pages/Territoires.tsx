import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexTerritoires, territoiresVides } from "@/lib/donnees/territoires";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

export function metadonneesTerritoires(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  const titre = titreDePage("/territoires", d.territoires.titre, langue);
  return {
    title: titre,
    description: d.territoires.description,
    alternates: alternatesDe(langue, "/territoires"),
    openGraph: partageDe("accueil", d.meta.titre(titre), d.territoires.description, langue),
  };
}

// The territories (D.2, decision C2-2): the map of France, with the one list of the régions beside it and the overseas
// collectivities that it does not draw (in the order of their names: a list, never a ranking), each with its number of
// domains. Nothing under the map (chantier 8, F). Behind a closed door, no data is read: « not found ».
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
  return (
    <Coque langue={langue} traduction="/territoires" large>
      <FilAriane
        langue={langue}
        miettes={[{ nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") }]}
      />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      <section className="releve" aria-labelledby="territoires-carte">
        <h2 id="territoires-carte">{d.carteTerritoires.carte.section}</h2>
        <CarteDescente langue={langue} index={index} parts={parts} vide={vide} />
      </section>
      {vide ? <p className="releve">{t.attenteAnnuaire}</p> : null}
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
