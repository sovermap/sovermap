// The search of a long list's page: which items stay, and the status line that says how many (WCAG 4.1.3). The
// field itself runs in the browser; its logic is here, in the two languages.
import { describe, expect, it } from "vitest";
import { messageFiltre, reafficher, visibles } from "@/lib/filtre-liste";
import { LISTES_EN, LISTES_FR } from "@/lib/i18n/navigateur-listes";

const NBSP = " ";
const liste = ["a.gouv.example", "b.gouv.example", "C.Example", "d.example"];

describe("which items of a page stay", () => {
  it("keeps all of them while nothing is typed, even spaces", () => {
    expect(visibles(liste, "")).toEqual([true, true, true, true]);
    expect(visibles(liste, "   ")).toEqual([true, true, true, true]);
    expect(visibles([], "a")).toEqual([]);
  });

  it("keeps the items that contain the text, whatever its case, and none when nothing does", () => {
    expect(visibles(liste, "gouv")).toEqual([true, true, false, false]);
    expect(visibles(liste, "  GOUV ")).toEqual([true, true, false, false]);
    expect(visibles(liste, "c.ex")).toEqual([false, false, true, false]);
    expect(visibles(liste, "zzz")).toEqual([false, false, false, false]);
  });

  it("finds the words of a seat as a keyboard writes them", () => {
    const sieges = [`Suisse${NBSP}· hors${NBSP}de${NBSP}l’Union`, `Irlande${NBSP}· dans${NBSP}l’Union`];
    expect(visibles(sieges, "hors de l'Union")).toEqual([true, false]);
    expect(visibles(sieges, "dans l’union")).toEqual([false, true]);
    expect(visibles(sieges, "Suisse  · hors")).toEqual([true, false]);
  });
});

describe("the status line of the search", () => {
  const fr = LISTES_FR.filtreListe;
  const en = LISTES_EN.filtreListe;

  it("is empty while nothing is typed", () => {
    expect(messageFiltre(fr, "", 4, 4)).toBe("");
    expect(messageFiltre(fr, "  ", 4, 4)).toBe("");
  });

  it("says how many domains are shown out of how many, with the unit", () => {
    expect(messageFiltre(fr, "gouv", 2, 4)).toBe(`2${NBSP}domaines affichés sur${NBSP}4`);
    expect(messageFiltre(fr, "gouv", 1, 4)).toBe(`1 domaine affiché sur${NBSP}4`);
    expect(messageFiltre(en, "gouv", 2, 4)).toBe("2 domains shown of 4");
    expect(messageFiltre(en, "gouv", 1, 4)).toBe("1 domain shown of 4");
  });

  it("says that no domain contains the text, with the text, when everything is hidden", () => {
    expect(messageFiltre(fr, " zzz ", 0, 4)).toBe(`Aucun domaine ne contient «${NBSP}zzz${NBSP}» sur cette page.`);
    expect(messageFiltre(en, "zzz", 0, 4)).toBe("No domain contains “zzz” on this page.");
  });

  it("cuts a long text in the sentence, and keeps it as text (nothing is read as markup)", () => {
    const longue = "x".repeat(100);
    const message = messageFiltre(fr, longue, 0, 4);
    expect(message).toContain(`${"x".repeat(40)}…`);
    expect(message).not.toContain("x".repeat(41));
    expect(messageFiltre(en, "<b>x</b>", 0, 4)).toBe("No domain contains “<b>x</b>” on this page.");
  });

  it("has the same sentences, keys and parameters in both languages", () => {
    expect(Object.keys(en)).toEqual(Object.keys(fr));
    expect(fr.affiches.length).toBe(en.affiches.length);
    expect(fr.aucun.length).toBe(en.aucun.length);
    // The French sentences keep their non-breaking spaces before « : » and inside the guillemets.
    for (const phrase of [fr.aide, fr.sansScript, fr.affiches(2, 4), fr.aucun("x")])
      expect(phrase).not.toMatch(/ [:;?!»]|« /);
  });
});

describe("the items shown again when the list changes", () => {
  it("clears every hidden item, those that stay shown included", () => {
    const elements = liste.map((_, i) => ({ hidden: i % 2 === 0 }));
    reafficher(elements);
    expect(elements.map((e) => e.hidden)).toEqual([false, false, false, false]);
    expect(() => reafficher([])).not.toThrow();
  });
});
