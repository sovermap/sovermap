// C.4 of chantier 5: two plain sentences of one paragraph or one list item are shown end to end. Written without a
// space between them, they read glued (« …comme avant).0.4.1 (04/12/2026)… », seen on the Method page).
import { describe, expect, it } from "vitest";
import { pagesDeTexte } from "@/lib/i18n/pages-de-texte";
import type { PageDeTexte, Segment } from "@/lib/textes";

const groupes = (p: PageDeTexte): (readonly Segment[])[] => [
  ...(p.avis === undefined ? [] : [p.avis]),
  ...p.sections.flatMap((s) => s.blocs.flatMap((b) => ("paragraphe" in b ? [b.paragraphe] : b.liste))),
  ...p.sources,
];

const colles = (segments: readonly Segment[]): string[] =>
  segments.flatMap((s, i) => {
    const suivant = segments[i + 1];
    if (typeof s !== "string" || typeof suivant !== "string") return [];
    return /\s$/u.test(s) || /^[\s,.;:)»]/u.test(suivant) ? [] : [`${s.slice(-40)}|${suivant.slice(0, 40)}`];
  });

describe("the text pages, in both languages", () => {
  it.each(["fr", "en"] as const)("%s: no two sentences are glued together", (langue) => {
    expect(pagesDeTexte(langue).flatMap((p) => groupes(p).flatMap(colles))).toEqual([]);
  });
});
