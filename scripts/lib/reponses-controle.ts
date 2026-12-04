// The pages of answers behind an open door (chantier 4, G.2, G.4), as probe:prod checks them, in French and in English:
// each answers 200 in its language, with its own title, and a day's figure the page could not read would be an error
// (a page kept without its figures is never served: components/pages/Reponses.tsx). Indexing open, each is offered to
// the engines (no « noindex »).
import * as en from "../../lib/i18n/en-textes";
import * as fr from "../../lib/i18n/fr-textes";

/** A page of answers: its address, its language and its title (lib/i18n/fr-textes.ts, lib/i18n/en-textes.ts). */
export type PageDeReponses = { chemin: string; langue: "fr" | "en"; titre: string };

/** The four pages, as the dictionaries have them: the questions and « Citer », in both languages. */
export const PAGES_DE_REPONSES: readonly PageDeReponses[] = [
  fr.questionsFrequentes,
  fr.citer,
  en.questionsFrequentes,
  en.citer,
].map((p) => ({ chemin: p.chemin, langue: p.chemin.startsWith("/en/") ? "en" : "fr", titre: p.titre }));

/** What is wrong with a page of answers; nothing when it is right. */
export function ecartsReponses(
  reponse: { status: number; texte: string },
  page: PageDeReponses,
  indexationOuverte: boolean,
): string[] {
  const { chemin } = page;
  if (reponse.status !== 200) return [`${chemin} répond ${reponse.status}`];
  const ecarts: string[] = [];
  const texte = reponse.texte.replace(/&nbsp;|&#160;|&#xa0;|\u00a0/gi, " ");
  if (!texte.includes(`<html lang="${page.langue}"`)) ecarts.push(`${chemin} : pas en ${page.langue}`);
  if (!texte.includes(page.titre.replace(/\u00a0/g, " "))) ecarts.push(`${chemin} : son titre manque`);
  if ((texte.match(/<h1[\s>]/g) ?? []).length !== 1) ecarts.push(`${chemin} : pas exactement un H1`);
  if (indexationOuverte && /<meta name="robots" content="[^"]*noindex/.test(texte)) {
    ecarts.push(`${chemin} : « noindex », alors que l'indexation est ouverte`);
  }
  return ecarts;
}
