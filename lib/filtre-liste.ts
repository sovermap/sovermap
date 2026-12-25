// The search of a long list's page: which items contain what is typed, and the sentence that says how many do.
// Pure: the component that runs in the browser (components/societes/FiltreListe.tsx) and the tests share it.

/** What the status line says: how many items are shown, or that none contains the typed text. */
export type TextesFiltre = {
  affiches: (n: number, total: number) => string;
  aucun: (texte: string) => string;
};

/** The longest typed text the sentence repeats: a long one is cut, the field still holds it whole. */
const LONGUEUR_REPETEE = 40;

/** A text as a keyboard writes it: small letters, a straight apostrophe, plain spaces. */
const auClavier = (texte: string): string => texte.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();

/**
 * Which of the items contain what is typed (case does not matter, nor the spaces around it, nor the shape of an apostrophe
 * or of a space); all when nothing is typed.
 */
export function visibles(textes: readonly string[], saisie: string): boolean[] {
  const recherche = auClavier(saisie);
  return textes.map((t) => recherche === "" || auClavier(t).includes(recherche));
}

/** The status line: empty while nothing is typed, otherwise « N shown of M », or that none contains the text. */
export function messageFiltre(t: TextesFiltre, saisie: string, affiches: number, total: number): string {
  const texte = saisie.trim();
  if (texte === "") return "";
  if (affiches === 0) {
    return t.aucun(texte.length > LONGUEUR_REPETEE ? `${texte.slice(0, LONGUEUR_REPETEE)}…` : texte);
  }
  return t.affiches(affiches, total);
}

/**
 * Shows every item again. The field hides items on the server-rendered elements themselves; when the list changes (a view,
 * a page), React may keep an item that both lists hold and never clears an attribute it did not set.
 */
export function reafficher(elements: Iterable<{ hidden: boolean | "until-found" }>): void {
  for (const e of elements) e.hidden = false;
}
