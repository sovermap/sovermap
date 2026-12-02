import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  archivePubliee,
  AVERTISSEMENT_ARCHIVE,
  donneesPubliees,
  porteOuverte,
  PREFIXE_ARCHIVE,
  premiereLigneArchive,
  referenceACiter,
  referenceArchive,
  STATUT_PREPARATION,
  STATUT_PUBLIE,
  statutDe,
} from "./citer";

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
    // Only the two open values the daily check accepts: a mistyped one never publishes (the third fresh review).
    for (const faute of ["ouvertes", "ouverte-indexée", "ouverte ", "OUVERTE", "ouverte-indexee2", ""]) {
      expect(porteOuverte({ PORTE: faute }), faute).toBe(false);
    }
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

// The month's archive (the third fresh review of the opening): it follows the state it holds, and its CSV's first line
// is what archives.yml reads to set the Release's flag.
describe("the month's archive", () => {
  const ouverte = { PORTE: "ouverte-indexee" };

  it("says it is published only when the door is open AND the state it holds was published", () => {
    expect(archivePubliee(ouverte, STATUT_PUBLIE)).toBe(true);
    expect(archivePubliee(ouverte, STATUT_PREPARATION)).toBe(false);
    expect(archivePubliee(ouverte, undefined)).toBe(false);
    expect(archivePubliee({ PORTE: "fermee" }, STATUT_PUBLIE)).toBe(false);
    expect(archivePubliee({}, STATUT_PUBLIE)).toBe(false);
  });

  it("writes as its CSV's first line the reference once published, else the warning, and the workflow reads the first", () => {
    const publiee = premiereLigneArchive(true, "2026-12", "2026-12-31");
    expect(publiee).toBe(`# ${referenceArchive("2026-12", "2026-12-31")}`);
    expect(publiee.startsWith(PREFIXE_ARCHIVE)).toBe(true);
    expect(premiereLigneArchive(false, "2026-12", "2026-12-31")).toBe(`# ${AVERTISSEMENT_ARCHIVE}`);
    expect(premiereLigneArchive(false, "2026-12", "2026-12-31").startsWith(PREFIXE_ARCHIVE)).toBe(false);
    // archives.yml tests the same prefix, word for word.
    const workflow = readFileSync(".github/workflows/archives.yml", "utf8");
    expect(workflow).toContain(`if [[ "$premiere" == "${PREFIXE_ARCHIVE}"* ]]; then`);
  });

  it("is published from « main » only, never as the repository's latest Release, with the door's variable", () => {
    const workflow = readFileSync(".github/workflows/archives.yml", "utf8");
    expect(workflow).toMatch(
      /\n  publier:\n    needs: preparer\n(?:    #[^\n]*\n)*    if: github\.ref == 'refs\/heads\/main'\n/,
    );
    expect(workflow.match(/gh release (?:create|edit) [^\n]*/g)?.every((l) => l.includes("--latest=false"))).toBe(true);
    expect(workflow.match(/\$\{\{ vars\.PORTE \}\}/g)).toHaveLength(1);
  });

  it("is the same « publie » the collection's Release step reads in etat.json", () => {
    const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");
    expect(collecte).toContain(`if [ "$statut" = "${STATUT_PUBLIE}" ]; then`);
  });
});
