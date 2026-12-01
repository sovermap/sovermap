import { describe, expect, it } from "vitest";
import { donneesPubliees, porteOuverte, referenceACiter, referenceArchive, statutDe } from "./citer";

// The reference to cite (MEGA C3, I.3): the door of the site, not the code, decides when the data say they are
// published (the fresh review of the opening's branch, 01/12/2026).
describe("the reference to cite (I.3)", () => {
  it("says the data published only once the door of the site is open, and never for a trial", () => {
    expect(donneesPubliees({}, false)).toBe(false);
    expect(donneesPubliees({ PORTE: "" }, false)).toBe(false);
    expect(donneesPubliees({ PORTE: "fermee" }, false)).toBe(false);
    expect(donneesPubliees({ PORTE: "pas-ouverte" }, false)).toBe(false);
    expect(donneesPubliees({ PORTE: "ouverte" }, false)).toBe(true);
    expect(donneesPubliees({ PORTE: "ouverte-indexee" }, false)).toBe(true);
    expect(donneesPubliees({ PORTE: "ouverte-indexee" }, true)).toBe(false);
    expect(porteOuverte({ PORTE: "ouverte-indexee" })).toBe(true);
    expect(porteOuverte({ PORTE: "fermee" })).toBe(false);
  });

  it("writes either « publie » with the reference, or « preparation » with its warning, never both", () => {
    expect(statutDe(true, "R.", "A.")).toEqual({ statut: "publie", citer: "R." });
    expect(statutDe(false, "R.", "A.")).toEqual({ statut: "preparation", avertissement: "A." });
  });

  it("cites the open data's page for a day, and its own Release for a month's archive", () => {
    expect(referenceACiter("2026-12-01")).toBe(
      "Sovermap, état publié du 2026-12-01, https://sovermap.com/donnees, Licence Ouverte 2.0.",
    );
    expect(referenceArchive("2026-12", "2026-12-31")).toBe(
      "Sovermap, archive de 2026-12 (état publié du 2026-12-31), https://github.com/sovermap/sovermap/releases/tag/donnees-2026-12, Licence Ouverte 2.0.",
    );
  });
});
