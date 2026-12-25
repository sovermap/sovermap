import { notFound } from "next/navigation";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { ouvertureDuTerritoire } from "@/lib/donnees/ouvertures";
import { sommeDesRepartitions } from "@/lib/donnees/phrases";
import { lireIndexTerritoires, territoiresVides } from "@/lib/donnees/territoires";
import { premierDuTerritoire } from "@/lib/donnees/territoires-lecture";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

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
  const ouverture = ouvertureDuTerritoire(
    null,
    parts === null ? null : sommeDesRepartitions(parts.regions.values()),
    langue,
    parts === null ? null : await premierDuTerritoire(index.premier),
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
      <TetePage
        langue={langue}
        miettes={[{ nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") }]}
        titre={<TitrePage>{t.titre}</TitrePage>}
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={[...ouverture.phrases, t.chapo]}
        {...(parts === null ? {} : { note: d.reponses.siegeRetenu })}
      />
      <section className="releve" aria-labelledby="territoires-carte">
        <h2 id="territoires-carte">{d.carteTerritoires.carte.section}</h2>
        <CarteDescente langue={langue} index={index} parts={parts} vide={vide} />
      </section>
      {vide ? <p className="releve">{t.attenteAnnuaire}</p> : null}
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
