// Tests of the text pages: each has a real day of revision, at least one source, its own address, links
// to pages of the site only, a description of about 155 characters, and French typography; and the typography helper.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fr } from "@/lib/i18n/fr";
import { methode, PAGES_DE_TEXTE, typographie } from "@/lib/i18n/fr-textes";
import { DEPOT } from "@/lib/llms";
import { liensDe, type PageDeTexte } from "@/lib/textes";
import { FABRICATION_D_UN_TEXTE, MOTS_DE_FABRICATION } from "./mots-hors-messages";

/** Every sentence of a page, its sources' included. */
const textesDe = (p: PageDeTexte): string[] => [
  p.titre,
  p.description,
  p.chapo,
  ...p.sections.flatMap((s) => [
    ...(s.titre === undefined ? [] : [s.titre]),
    ...s.blocs
      .flatMap((b) => ("paragraphe" in b ? b.paragraphe : b.liste.flat()))
      .flatMap((x) => (typeof x === "string" ? [x] : "lien" in x ? [x.lien] : "citation" in x ? [x.citation] : [])),
  ]),
  ...p.sources
    .flat()
    .flatMap((x) => (typeof x === "string" ? [x] : "lien" in x ? [x.lien] : "citation" in x ? [x.citation] : [])),
];

describe("the words that never go on a page", () => {
  it("are on no page and in no shared word", () => {
    for (const p of PAGES_DE_TEXTE) {
      for (const texte of textesDe(p)) {
        expect(texte, p.chemin).not.toMatch(FABRICATION_D_UN_TEXTE);
      }
    }
    expect(JSON.stringify([fr.footer, fr.textes])).not.toMatch(MOTS_DE_FABRICATION);
  });
});

describe("what the screen no longer says", () => {
  const phrases = () =>
    PAGES_DE_TEXTE.flatMap((p) => textesDe(p).map((t) => [p.chemin, t.replace(/\s/g, " ")] as const));
  it("no reading date, no working file of the repository, no history of the method's versions", () => {
    for (const [ou, texte] of phrases()) {
      expect(texte, ou).not.toMatch(/\blue?s? (sur Légifrance )?le \d|docs\/\w|\.md\b|fiche \d|^0\.\d(\.\d)? \(\d/i);
    }
  });
  it("names no tool of the build, no region code of the host and no manual retrieval: the page says what the site depends on, not how it is made", () => {
    for (const [ou, texte] of phrases()) {
      expect(texte, ou).not.toMatch(
        /GitHub Actions|\bcdg1\b|relevé manuel|manual retrieval|dans un navigateur ordinaire/i,
      );
    }
  });
  it("writes the method's version once, the one the collection applies", () => {
    const version = /const METHODE = "([^"]+)"/.exec(readFileSync("pipeline/cli/collecter.ts", "utf8"))?.[1];
    const ecrites = textesDe(methode)
      .map((t) => t.replace(/\s/g, " "))
      .filter((t) => t.startsWith("Version de la méthode"));
    // The history stays in the repository: its last version is the one in force.
    const histoire = [...readFileSync("docs/methode.md", "utf8").matchAll(/^[|] (0[.][^|]+?) [|] /gm)];
    expect(histoire.at(-1)?.[1]).toBe(version);
    expect(ecrites).toEqual([`Version de la méthode : ${version}.`]);
  });
  it("shows the day of its last change on the privacy page and the legal notices only", () => {
    expect(
      PAGES_DE_TEXTE.filter((p) => p.datee === true)
        .map((p) => p.chemin)
        .sort(),
    ).toEqual(["/confidentialite", "/mentions-legales"]);
  });
});

describe("the text pages", () => {
  it("each has a real day of revision, at least one source, its own address and links to the site only", () => {
    const chemins = new Set<string>();
    expect(PAGES_DE_TEXTE.length).toBeGreaterThan(0);
    for (const p of PAGES_DE_TEXTE) {
      expect(p.revision, p.chemin).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${p.revision}T00:00:00Z`).toISOString().slice(0, 10), p.chemin).toBe(p.revision);
      expect(p.sources.length, p.chemin).toBeGreaterThan(0);
      expect(p.chemin).toMatch(/^\/[a-z-]+$/);
      expect(chemins.has(p.chemin), p.chemin).toBe(false);
      chemins.add(p.chemin);
      for (const lien of liensDe(p)) {
        // The one place outside the site: a document of the public repository, which must be there.
        if (lien.startsWith(`${DEPOT}/blob/main/`)) {
          expect(existsSync(new URL(`../${lien.slice(`${DEPOT}/blob/main/`.length)}`, import.meta.url)), lien).toBe(
            true,
          );
          continue;
        }
        expect(lien, p.chemin).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*|radiographie\/[a-z0-9.-]+)?(#[a-z0-9-]+)?$/);
      }
      expect(p.description.length, p.chemin).toBeGreaterThanOrEqual(50);
      expect(p.description.length, p.chemin).toBeLessThanOrEqual(180);
    }
  });

  it("never leaves a plain space before « : ; ! ? », after « or inside a number", () => {
    for (const p of PAGES_DE_TEXTE) {
      for (const texte of textesDe(p)) expect(texte, p.chemin).not.toMatch(/ [:;!?»]|« |\d \d{3}\b/);
    }
  });

  it("never writes a count of domains by hand: the day's counts are on the Quality page", () => {
    for (const p of PAGES_DE_TEXTE) {
      expect(textesDe(p).join("\n"), p.chemin).not.toMatch(/[0-9][0-9\s\u00a0\u202f]*domaines/);
    }
  });

  it("ties « % », « § », a date, a version and a unit to their number", () => {
    const N = " ";
    expect(typographie("2 % des noms ; voir § 2.1")).toBe(`2${N}% des noms${N}; voir §${N}2.1`);
    expect(typographie("le 21 juin 2004 et le 1er juin")).toBe(`le 21${N}juin 2004 et le 1er${N}juin`);
    expect(typographie("WCAG 2.2, EUPL 1.2, RGAA 4.1.2, Licence Ouverte 2.0")).toBe(
      `WCAG${N}2.2, EUPL${N}1.2, RGAA${N}4.1.2, Licence Ouverte${N}2.0`,
    );
    expect(typographie("200 lignes, 1 920 pixels, 33 jours")).toBe(`200${N}lignes, 1${N}920${N}pixels, 33${N}jours`);
    // Nothing else: a number followed by any other word keeps its plain space.
    expect(typographie("en 2026 les sites")).toBe("en 2026 les sites");
  });

  it("keeps « n° » with its number", () => {
    expect(typographie("le décret n° 2007-1527 et la loi N° 12")).toBe("le décret n° 2007-1527 et la loi N° 12");
    expect(typographie("le n° du jour")).toBe("le n° du jour");
  });

  it("sets French typography", () => {
    expect(typographie("Domaine : un nom « État » de 1 900 domaines ?")).toBe(
      "Domaine : un nom « État » de 1 900 domaines ?",
    );
  });
});
