import { notFound } from "next/navigation";
import { PageTexte } from "@/components/texte/PageTexte";
import { lireChiffres } from "@/lib/donnees/atlas";
import { fiche } from "@/lib/donnees/fiches";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesServis, sitesDesMinisteres } from "@/lib/donnees/ministere-lecture";
import { lireMinisteres } from "@/lib/donnees/ministeres";
import { donneesOuvertesDe } from "@/lib/donnees/ouvertes";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { type Site, sommeDesRepartitions } from "@/lib/donnees/phrases";
import { type IndexSocietes, lireIndexSocietes, radiographieDe } from "@/lib/donnees/radiographie";
import { fichiersDe, reponsesDe, SITE_DES_IMPOTS } from "@/lib/donnees/reponses";
import { lireIndexTerritoires, type Repartition } from "@/lib/donnees/territoires";
import { partsDe } from "@/lib/donnees/territoires-parts";
import type { Langue } from "@/lib/i18n/langue";
import { donneesDe, type PageDeTexte } from "@/lib/textes";
import { sitePublic } from "@/lib/site";
import type { EnregistrementDomaine, EnregistrementNom } from "@/pipeline/publication";
import type { PropsRoute } from "./proprietes";

type PropsReponses = PropsRoute & { page: PageDeTexte; langue: Langue };

/** A site's record of the day with the companies that serve it; « non publié » when the day has none. */
async function siteDuJour(domaine: string, societes: IndexSocietes, date: string): Promise<Site | "non publié"> {
  const lire = (chemin: string) => lecteur.fichier(chemin);
  const lu = await fiche(lire, "domaines", domaine, date);
  if (lu.statut === "absent") return "non publié";
  if (lu.statut !== "ok") indisponible();
  const enregistrement = lu.donnees as unknown as EnregistrementDomaine;
  const web = await fiche(lire, "noms", enregistrement.nomWeb, date);
  if (web.statut !== "ok" && web.statut !== "absent") indisponible();
  return radiographieDe(enregistrement, web.statut === "ok" ? (web.donnees as unknown as EnregistrementNom) : null, {
    societes,
    as: new Map(),
    ministeres: new Map(),
  });
}

/** Every site of the State with the company that serves it, as the headline figure counts them. */
async function sitesDeLEtat(date: string) {
  const domaines = await domainesDeLEtat();
  if (domaines === "indisponible") indisponible();
  return domainesServis([...domaines], date);
}

/**
 * A page of answers (the frequently asked questions, « Citer Sovermap »): a text page, its words in
 * lib/i18n/fr-textes.ts and lib/i18n/en-textes.ts, which says the day's figures and the first sentences of other pages.
 * Each is read from the day's published files, by the functions the other pages use, only the files the page names
 * (lib/donnees/reponses.ts), and written in the page's language; never by hand. Behind a closed door, no data is read:
 * « not found ». A file that does not read gives an error, never a page kept without its answers.
 */
export async function PageDeReponses({ page, langue }: PropsReponses) {
  if (!sitePublic()) notFound();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const cles = donneesDe(page);
  const lus = await Promise.all(fichiersDe(cles).map(async (f) => [f, await lecteur.fichier(f)] as const));
  const fichier = (nom: string): unknown => {
    const lu = lus.find(([f]) => f === nom)?.[1];
    if (lu === undefined || lu.statut === "absent") return undefined;
    if (lu.statut !== "ok") indisponible();
    return lu.donnees;
  };
  const { date } = etat.donnees;
  const ministeres = lireMinisteres(fichier("index/ministeres.json"));
  const exploitants = lireIndexSocietes(fichier("index/exploitants.json"));
  const collectivites = (): Repartition | "aucune" | null => {
    const donnees = fichier("index/territoires.json");
    if (donnees === undefined) return "aucune";
    const index = lireIndexTerritoires(donnees);
    const regions = index === null ? undefined : partsDe(index)?.regions;
    if (regions === undefined) return null;
    return regions.size === 0 ? "aucune" : sommeDesRepartitions(regions.values());
  };
  const reponses = reponsesDe(
    langue,
    {
      date,
      ouvertes: donneesOuvertesDe(etat.donnees),
      chiffres: lireChiffres(fichier("agregats/chiffres.json")),
      ministeres,
      exploitants,
      sitesDeLEtat: cles.some((c) => c === "paysEtatsUnis" || c === "paysFrance") ? await sitesDeLEtat(date) : null,
      sites:
        cles.includes("sitesDesMinisteres") && ministeres !== null ? await sitesDesMinisteres(ministeres, date) : null,
      impots:
        cles.includes("impots") && exploitants !== null ? await siteDuJour(SITE_DES_IMPOTS, exploitants, date) : null,
      collectivites: collectivites(),
    },
    cles,
  );
  if (reponses === null) indisponible();
  return <PageTexte page={page} langue={langue} donnees={reponses} />;
}
