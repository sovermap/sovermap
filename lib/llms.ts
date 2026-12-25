// /llms.txt (the llms.txt convention, https://llmstxt.org): what Sovermap
// is, the day's headline figure, where an AI finds the day's whole files, and the pages that answer the questions it is
// asked, in Markdown. Only with indexing open; before, one sentence. Pure: the route and the tests share it.
import { FICHIERS_OUVERTS, nomDuFichier, ORGANISATION } from "@/lib/donnees/ouvertes";
import { llms as llmsEn } from "@/lib/i18n/en-donnees";
import { donneesOuvertes, llms } from "@/lib/i18n/fr-donnees";

export const DEPOT = `https://github.com/${ORGANISATION}/sovermap`;

/**
 * The day's headline figure and the reference to cite, as the route reads them from the day's data (never written by
 * hand): the figures are text in French (lib/donnees/reponses.ts); the reference is etat.json's own, null when the day's
 * state does not give one.
 */
export type JourLlms = {
  jour: string;
  domaines: string;
  auMoins: string;
  probable: string;
  nonDetermine: string;
  mereNonTrouvee: string;
  reference: string | null;
};

/** The content of /llms.txt for a site at `origine`, indexing open or not, with the day's figure when it was read. */
export function llmsTxt(origine: string, indexationOuverte: boolean, jour: JourLlms | null = null): string {
  if (!indexationOuverte) return `# ${llms.titre}\n\n${llms.ferme}\n`;
  const fichiers = FICHIERS_OUVERTS.map(
    (f) => `- [${f}](${DEPOT}/releases/download/donnees-courant/${f}) : ${nomDuFichier(f, donneesOuvertes.noms)}`,
  );
  const lien = ([nom = "", description = ""]: readonly string[], adresse: string) =>
    `- [${nom}](${adresse}) : ${description}`;
  // French sets a space before a colon, English none.
  const lienEn = ([nom = "", description = ""]: readonly string[], adresse: string) =>
    `- [${nom}](${adresse}): ${description}`;
  return [
    `# ${llms.titre}`,
    "",
    `> ${llms.resume}`,
    "",
    llms.invitation,
    "",
    ...(jour === null
      ? []
      : [
          `## ${llms.chiffres}`,
          "",
          llms.chiffre(jour.jour, jour.auMoins, jour.domaines, jour.probable, jour.nonDetermine, jour.mereNonTrouvee),
          ...(jour.reference === null ? [] : ["", llms.citer(jour.reference)]),
          "",
        ]),
    `## ${llms.fichiers}`,
    "",
    ...fichiers,
    "",
    `## ${llms.pages}`,
    "",
    lien(llms.liens.questions, `${origine}/questions-frequentes`),
    lien(llms.liens.citer, `${origine}/citer`),
    lien(llms.liens.atlas, `${origine}/`),
    lien(llms.liens.ministeres, `${origine}/ministeres`),
    lien(llms.liens.societes, `${origine}/societes`),
    lien(llms.liens.territoires, `${origine}/territoires`),
    lien(llms.liens.enjeux, `${origine}/pourquoi-ca-compte`),
    "",
    `## ${llms.reference}`,
    "",
    lien(llms.liens.methode, `${origine}/methode`),
    lien(llms.liens.sources, `${origine}/sources`),
    lien(llms.liens.donnees, `${origine}/donnees`),
    lien(llms.liens.complet, `${origine}/llms-full.txt`),
    lien(llms.liens.code, DEPOT),
    // One file for the site (the llms.txt convention): the English pages are one link away.
    lien(llms.liens.anglais, `${origine}/en`),
    "",
    // The English pages' own summary and entry points, for an assistant asked in English.
    `## ${llmsEn.liens.anglais[0] ?? "English"}`,
    "",
    `> ${llmsEn.resume}`,
    "",
    lienEn(llmsEn.liens.questions, `${origine}/en/questions-frequentes`),
    lienEn(llmsEn.liens.citer, `${origine}/en/citer`),
    lienEn(llmsEn.liens.atlas, `${origine}/en`),
    lienEn(llmsEn.liens.ministeres, `${origine}/en/ministeres`),
    lienEn(llmsEn.liens.societes, `${origine}/en/societes`),
    lienEn(llmsEn.liens.territoires, `${origine}/en/territoires`),
    lienEn(llmsEn.liens.enjeux, `${origine}/en/pourquoi-ca-compte`),
    lienEn(llmsEn.liens.complet, `${origine}/llms-full.txt`),
    "",
  ].join("\n");
}
