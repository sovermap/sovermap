// The search of a long list's page (F.5): which items contain what is typed, and the sentence that says how many do.
// Pure: the component that runs in the browser (components/societes/FiltreListe.tsx) and the tests share it.

/** What the status line says: how many items are shown, or that none contains the typed text. */
export type TextesFiltre = {
  affiches: (n: number, total: number) => string;
  aucun: (texte: string) => string;
};

/** The longest typed text the sentence repeats: a long one is cut, the field still holds it whole. */
const LONGUEUR_REPETEE = 40;

/** Which of the items contain what is typed (case does not matter, nor the spaces around it); all when nothing is typed. */
export function visibles(textes: readonly string[], saisie: string): boolean[] {
  const recherche = saisie.trim().toLowerCase();
  return textes.map((t) => recherche === "" || t.toLowerCase().includes(recherche));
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
 * a page), React may keep an item that both lists hold and never clears an attribute it did not set (the fresh review of
 * PR 47).
 */
export function reafficher(elements: Iterable<{ hidden: boolean | "until-found" }>): void {
  for (const e of elements) e.hidden = false;
}
