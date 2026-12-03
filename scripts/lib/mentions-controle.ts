// The legal notices behind an open door (the owner's point 05, (2)(c)), as probe:prod checks them, in French and in
// English (plan K): they name the publisher (the line names someone, never the version without a name: the variable
// EDITEUR_NOM of Vercel is there and reads as a name), checked without knowing the name; and, once indexing opens, their
// header keeps them out of the indexes.

/** A page of the legal notices: its address, the start of the publisher's line, and the words of the version without a name. */
export type PageMentions = { chemin: string; ligne: string; sansNom: string };

/** The two pages of the legal notices (lib/i18n/fr-textes.ts and lib/i18n/en-textes.ts, mentionsLegalesAvec). */
export const MENTIONS: readonly PageMentions[] = [
  {
    chemin: "/mentions-legales",
    ligne: "Éditeur et directeur de la publication",
    sansNom: "un particulier, à titre non professionnel",
  },
  {
    chemin: "/en/mentions-legales",
    ligne: "Publisher and director of the publication",
    sansNom: "a private individual, in a non-professional capacity",
  },
];

/** The start of the publisher's line on the French page. */
export const LIGNE_EDITEUR = "Éditeur et directeur de la publication";

/** What is wrong with a page of the legal notices; nothing when it is right. The French page unless another is given. */
export function ecartsMentions(
  reponse: { status: number; texte: string; robots: string | null },
  indexationOuverte: boolean,
  page: PageMentions = MENTIONS[0] ?? { chemin: "/mentions-legales", ligne: LIGNE_EDITEUR, sansNom: "" },
): string[] {
  const { chemin } = page;
  if (reponse.status !== 200) return [`${chemin} répond ${reponse.status}`];
  const ecarts: string[] = [];
  const texte = reponse.texte.replace(/&nbsp;|&#160;|&#xa0;/gi, " ");
  if (!texte.includes(page.ligne)) ecarts.push(`${chemin} : la ligne de l'éditeur manque`);
  else if (texte.includes(page.sansNom)) {
    ecarts.push(`${chemin} ne nomme pas l'éditeur : la variable EDITEUR_NOM de Vercel manque ou se lit mal`);
  }
  if (indexationOuverte && reponse.robots !== "noindex, follow") {
    ecarts.push(`${chemin} : X-Robots-Tag « ${reponse.robots ?? "absent"} », pas « noindex, follow »`);
  }
  return ecarts;
}
