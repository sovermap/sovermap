import { notFound } from "next/navigation";
import { PageTexte } from "@/components/texte/PageTexte";
import { lireIndexDomaines } from "@/lib/donnees/domaines";
import { indisponible } from "@/lib/donnees/indisponible";
import { INSTITUTIONS } from "@/lib/donnees/institutions";
import { lecteur } from "@/lib/donnees/lecture";
import { fichesDuJour, listeMinisteres } from "@/lib/donnees/ministere-lecture";
import { quiRepondent, radiographiesSansLien } from "@/lib/donnees/sans-lien";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import { type PageDeTexte, planAvec } from "@/lib/textes";

/**
 * The State's sites that no ministry or institution leads to, those that answer that day; none while the day's indexes are
 * not published.
 */
async function autresSites(): Promise<string[]> {
  const [etat, domaines, ministeres] = await Promise.all([
    lecteur.etat(),
    lecteur.fichier("index/domaines.json"),
    listeMinisteres(),
  ]);
  if (etat.statut === "indisponible") indisponible();
  if (etat.statut !== "ok" || domaines.statut === "absent" || domaines.statut === "porte fermée") return [];
  const index = domaines.statut === "ok" ? lireIndexDomaines(domaines.donnees) : null;
  if (index === null || ministeres === "indisponible") indisponible();
  const cites = new Set([...(ministeres ?? []).flatMap((m) => m.domaines), ...INSTITUTIONS.map((i) => i.domaine)]);
  const fiches = await fichesDuJour(radiographiesSansLien(index, cites), etat.date);
  if (fiches === null) indisponible();
  return quiRepondent(fiches);
}

// The map of the site: its text, and the Radiographies that nothing else leads to. The English route shows its text alone
// (components/pages/Texte.tsx): its Radiographies are out of the index. Prepared at build, like every page of a list.
export async function PagePlanDuSite({ page, langue }: { page: PageDeTexte; langue: Langue }) {
  if (!sitePublic()) notFound();
  const { autresSites: intro } = dictionnaire(langue).textes;
  return <PageTexte page={planAvec(page, await autresSites(), intro)} langue={langue} />;
}
