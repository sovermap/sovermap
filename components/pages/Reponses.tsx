import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PageTexte } from "@/components/texte/PageTexte";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { lireChiffres } from "@/lib/donnees/atlas";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireMinisteres } from "@/lib/donnees/ministeres";
import { donneesOuvertesDe } from "@/lib/donnees/ouvertes";
import { lireIndexPays } from "@/lib/donnees/pays";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { fichiersDe, reponsesDe } from "@/lib/donnees/reponses";
import type { Langue } from "@/lib/i18n/langue";
import { donneesDe, type PageDeTexte } from "@/lib/textes";
import { sitePublic } from "@/lib/site";
import type { PropsRoute } from "./proprietes";

type PropsReponses = PropsRoute & { page: PageDeTexte; langue: Langue };

/**
 * A page of answers (the frequently asked questions, « Citer Sovermap »; brief of chantier 4, G.2): a text page, its
 * words in lib/i18n/fr-textes.ts and lib/i18n/en-textes.ts, whose sentences name figures of the day. Each figure is read
 * from the day's published files, by the functions the other pages use, only the files the page names (lib/donnees/
 * reponses.ts), and written into the sentence in the page's language; never a figure written by hand. Behind a closed
 * door, no data is read: « not found ». A file that does not read gives an error, never a page kept without its figures.
 */
export async function PageDeReponses({ page, langue, searchParams }: PropsReponses) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(page.chemin, searchParams);
  // Rendered at each request, never frozen at build time: connection() before any read.
  await connection();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const cles = donneesDe(page);
  const lus = await Promise.all(fichiersDe(cles).map(async (f) => [f, await lecteur.fichier(f)] as const));
  const fichier = (nom: string): unknown => {
    const lu = lus.find(([f]) => f === nom)?.[1];
    if (lu === undefined) return undefined;
    if (lu.statut !== "ok") indisponible();
    return lu.donnees;
  };
  const reponses = reponsesDe(
    langue,
    {
      date: etat.donnees.date,
      ouvertes: donneesOuvertesDe(etat.donnees),
      chiffres: lireChiffres(fichier("agregats/chiffres.json")),
      ministeres: lireMinisteres(fichier("index/ministeres.json")),
      exploitants: lireIndexSocietes(fichier("index/exploitants.json")),
      pays: lireIndexPays(fichier("index/pays.json")),
    },
    cles,
  );
  if (reponses === null) indisponible();
  return <PageTexte page={page} langue={langue} donnees={reponses} />;
}
