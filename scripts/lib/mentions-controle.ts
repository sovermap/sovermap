// The legal notices behind an open door (the owner's point 05, (2)(c)), as probe:prod checks them: they name the
// publisher (the line names someone, never « un particulier »: the variable EDITEUR_NOM of Vercel is there and reads
// as a name), checked without knowing the name; and, once indexing opens, their header keeps them out of the indexes.

/** The start of the publisher's line (lib/i18n/fr-textes.ts, mentionsLegalesAvec). */
export const LIGNE_EDITEUR = "Éditeur et directeur de la publication";

/** What is wrong with the legal notices' answer; nothing when they are right. */
export function ecartsMentions(
  reponse: { status: number; texte: string; robots: string | null },
  indexationOuverte: boolean,
): string[] {
  if (reponse.status !== 200) return [`/mentions-legales répond ${reponse.status}`];
  const ecarts: string[] = [];
  const texte = reponse.texte.replace(/&nbsp;|&#160;|&#xa0;/gi, " ");
  if (!texte.includes(LIGNE_EDITEUR)) ecarts.push("/mentions-legales : la ligne de l'éditeur manque");
  else if (texte.includes("un particulier, à titre non professionnel")) {
    ecarts.push("/mentions-legales ne nomme pas l'éditeur : la variable EDITEUR_NOM de Vercel manque ou se lit mal");
  }
  if (indexationOuverte && reponse.robots !== "noindex, follow") {
    ecarts.push(`/mentions-legales : X-Robots-Tag « ${reponse.robots ?? "absent"} », pas « noindex, follow »`);
  }
  return ecarts;
}
