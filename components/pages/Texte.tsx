import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ListeAttributions } from "@/components/donnees/ListeAttributions";
import { SourcesDuJour } from "@/components/donnees/SourcesDuJour";
import { PageTexte } from "@/components/texte/PageTexte";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { attributionsDe } from "@/lib/donnees/attributions";
import { editionDemarches } from "@/lib/donnees/demarches";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { donneesOuvertesDe } from "@/lib/donnees/ouvertes";
import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import type { PageDeTexte } from "@/lib/textes";
import type { PropsRoute } from "./proprietes";

type PropsTexte = PropsRoute & { page: PageDeTexte; langue: Langue };

// A text page (part E; its words in lib/i18n/fr-textes.ts and lib/i18n/en-textes.ts): no data read. Behind a closed
// door, « not found », like every page but the waiting one (lib/porte.ts).
export async function PageDeTexteSimple({ page, langue, searchParams }: PropsTexte) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(page.chemin, searchParams);
  return <PageTexte page={page} langue={langue} />;
}

// Sources and attributions (E.1, F.1): the rules of the registry of sources, in words, then what the day's state was
// made from: its downloads, and the attributions with the real dates of their files (the démarches' edition included,
// card 55, as on the open data's page). Behind a closed door, no data is read: « not found ».
export async function PageSources({ page, langue, searchParams }: PropsTexte) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(page.chemin, searchParams);
  await connection();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  // An index of the démarches published that does not read gives an error, never a page cached without its attribution.
  const demarches = editionDemarches(await lecteur.fichier("index/demarches.json"));
  if (demarches.statut === "indisponible") indisponible();
  return (
    <PageTexte page={page} langue={langue}>
      <SourcesDuJour donnees={donneesOuvertesDe(etat.donnees)} langue={langue} />
      <ListeAttributions
        attributions={attributionsDe(etat.donnees, demarches.statut === "ok" ? demarches : null, langue)}
        langue={langue}
        francaises={demarches.statut === "ok" ? [demarches.periode] : []}
      />
    </PageTexte>
  );
}
