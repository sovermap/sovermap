// /llms.txt (the llms.txt convention, https://llmstxt.org; brief of chantier 3, E.4): what Sovermap is and where an AI
// finds the day's whole files, in Markdown. Only with indexing open; before, one sentence. Pure: the route and the
// tests share it.
import { FICHIERS_OUVERTS, ORGANISATION } from "@/lib/donnees/ouvertes";
import { donneesOuvertes, llms } from "@/lib/i18n/fr-donnees";

const DEPOT = `https://github.com/${ORGANISATION}/sovermap`;

/** The content of /llms.txt for a site at `origine`, indexing open or not. */
export function llmsTxt(origine: string, indexationOuverte: boolean): string {
  if (!indexationOuverte) return `# ${llms.titre}\n\n${llms.ferme}\n`;
  const fichiers = FICHIERS_OUVERTS.map(
    (f) => `- [${f}](${DEPOT}/releases/download/donnees-courant/${f}) : ${donneesOuvertes.noms[f]}`,
  );
  return [
    `# ${llms.titre}`,
    "",
    `> ${llms.resume}`,
    "",
    llms.invitation,
    "",
    `## ${llms.fichiers}`,
    "",
    ...fichiers,
    "",
    `## ${llms.reference}`,
    "",
    ...(
      [
        [llms.liens.methode, `${origine}/methode`],
        [llms.liens.sources, `${origine}/sources`],
        [llms.liens.donnees, `${origine}/donnees`],
        [llms.liens.code, DEPOT],
        // One file for the site (the llms.txt convention): the English pages are one link away (plan of K).
        [llms.liens.anglais, `${origine}/en`],
      ] as const
    ).map(([[nom, description], adresse]) => `- [${nom}](${adresse}) : ${description}`),
    "",
  ].join("\n");
}
