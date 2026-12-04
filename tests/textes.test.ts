// Tests of the text pages (part E, E.6): each has a real day of revision, at least one source, its own address, links
// to pages of the site only, a description of about 155 characters, and French typography; and the typography helper.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fr } from "@/lib/i18n/fr";
import { methode, PAGES_DE_TEXTE, typographie } from "@/lib/i18n/fr-textes";
import { liensDe, type PageDeTexte } from "@/lib/textes";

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

describe("the AI's line (AI Act, article 50, § 4; the owner's point 05; docs/juridique.md, § 2.6)", () => {
  it("is the owner's sentence, word for word", () => {
    expect(fr.textes.ia).toBe("Texte rédigé par une intelligence artificielle, à partir des sources citées.");
  });

  it("goes under the title of the pages of the list only, and the list in docs/juridique.md says so (H.2, G.2, 04/12/2026)", () => {
    const avec = PAGES_DE_TEXTE.filter((p) => p.ia).map((p) => p.chemin);
    expect(avec.sort()).toEqual(["/methode", "/pourquoi-ca-compte", "/questions-frequentes"]);
    const juridique = readFileSync("docs/juridique.md", "utf8");
    for (const titre of ["Méthode", "Pourquoi ça compte", "Questions fréquentes"]) {
      expect(juridique).toContain(`| ${titre} | oui |`);
    }
    // The other texts that carried it or answer no question of public interest: left out by the reading of 04/12/2026
    // (À propos, Glossaire), and « Citer Sovermap » says how to cite the site itself; the document says why.
    for (const titre of ["À propos", "Glossaire", "Citer Sovermap"]) {
      expect(juridique).toContain(`| ${titre} | non |`);
    }
  });

  it("never says « without reading », nor any reading again, in a text, the footer or the shared words", () => {
    for (const p of PAGES_DE_TEXTE) {
      for (const texte of textesDe(p)) {
        expect(texte, p.chemin).not.toMatch(
          /sans relecture|relecture de l’éditeur|pas relu|ne les relit pas|avec l’aide d’une (intelligence artificielle|IA)/i,
        );
      }
    }
    expect(JSON.stringify(fr.footer)).not.toMatch(/intelligence artificielle|relecture/);
    expect(readFileSync("components/coque/Coque.tsx", "utf8")).not.toContain("fr.footer.ia");
  });
});

describe("the text pages (E.6)", () => {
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
        expect(lien, p.chemin).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?(#[a-z0-9-]+)?$/);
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

  it("never writes a count of domains by hand: the day's counts are on the Quality page (point 13, § 7)", () => {
    for (const p of PAGES_DE_TEXTE) {
      expect(textesDe(p).join("\n"), p.chemin).not.toMatch(/[0-9][0-9\s\u00a0\u202f]*domaines/);
    }
  });

  it("lists on the Method page every version of docs/methode.md, with its day", () => {
    const versions = [
      ...readFileSync("docs/methode.md", "utf8").matchAll(/^\| (0\.[^|]+?) \| (\d{2}\/\d{2}\/\d{4}) \|/gm),
    ];
    expect(versions.length).toBeGreaterThan(0);
    const texte = textesDe(methode).join("\n");
    for (const [, version, jour] of versions) expect(texte).toContain(`${version} (${jour})`);
  });

  it("ties « % », « § », a date, a version and a unit to their number (the review of E.11)", () => {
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

  it("keeps « n° » with its number (the second fresh review)", () => {
    expect(typographie("le décret n° 2007-1527 et la loi N° 12")).toBe("le décret n° 2007-1527 et la loi N° 12");
    expect(typographie("le n° du jour")).toBe("le n° du jour");
  });

  it("sets French typography", () => {
    expect(typographie("Domaine : un nom « État » de 1 900 domaines ?")).toBe(
      "Domaine : un nom « État » de 1 900 domaines ?",
    );
  });
});
