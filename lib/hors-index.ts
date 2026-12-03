// The pages kept out of the engines' indexes because they name the publisher (the owner's point 05, (2)(c)): by their
// meta robots (lib/referencement.ts, metadonneesTexte) and, once indexing opens, by an X-Robots-Tag header as well
// (next.config.ts), which a crawler reads before any byte of the page (the fresh review of PR 16). A test checks that
// the list equals the text pages marked horsIndex. No import: next.config.ts reads it.
export const CHEMINS_HORS_INDEX: readonly string[] = ["/mentions-legales", "/en/mentions-legales"];

/** Their header rules, once indexing opens (closed, the site's own « noindex, nofollow » covers every page). */
export function enTetesHorsIndex(indexation: boolean): { source: string; headers: { key: string; value: string }[] }[] {
  if (!indexation) return [];
  return CHEMINS_HORS_INDEX.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] }));
}
