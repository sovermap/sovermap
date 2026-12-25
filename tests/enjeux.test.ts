// Tests of the stakes page (« Les enjeux » / “What is at stake”, address /pourquoi-ca-compte, unchanged): the order of
// its parts, a dated source at the end of every factual paragraph, no verdict, no person named, and the same name for
// every link that leads to it.
import { describe, expect, it } from "vitest";
import { PAGES_DE_TEXTE as TEXTES_FR, pourquoi as pageFr } from "@/lib/i18n/fr-textes";
import { PAGES_DE_TEXTE as TEXTES_EN, pourquoi as pageEn } from "@/lib/i18n/en-textes";
import type { Bloc, PageDeTexte, Segment } from "@/lib/textes";

const mot = (s: Segment): string =>
  typeof s === "string" ? s : "lien" in s ? s.lien : "valeur" in s ? s.valeur : "citation" in s ? s.citation : "";
const phrase = (segments: readonly Segment[]): string => segments.map(mot).join("").replace(/[  ]/g, " ");
const phrasesDuBloc = (b: Bloc): string[] => ("paragraphe" in b ? [phrase(b.paragraphe)] : b.liste.map(phrase));

/** The parenthesis that closes a sentence (« … (source, date). »), with its nested parentheses; null when there is none. */
function derniereParenthese(texte: string): string | null {
  if (!texte.endsWith(").")) return null;
  let profondeur = 0;
  for (let i = texte.length - 2; i >= 0; i--) {
    if (texte[i] === ")") profondeur++;
    if (texte[i] === "(") {
      profondeur--;
      if (profondeur === 0) return texte.slice(i + 1, texte.length - 2);
    }
  }
  return null;
}

const PAGES = [
  {
    langue: "fr",
    page: pageFr,
    titres: [
      "Le droit",
      "Le droit",
      "Le droit",
      "Le droit",
      "L’économie",
      "La géopolitique",
      "Le débat",
      "Ce que Sovermap n’en conclut pas",
    ],
  },
  {
    langue: "en",
    page: pageEn,
    titres: [
      "Law",
      "Law",
      "Law",
      "Law",
      "The economy",
      "Geopolitics",
      "The debate",
      "What Sovermap does not conclude from this",
    ],
  },
] as const;

describe("the stakes page", () => {
  it("keeps its address and takes its new name, with its contents list (five titled sections or more)", () => {
    expect(pageFr.chemin).toBe("/pourquoi-ca-compte");
    expect(pageEn.chemin).toBe("/en/pourquoi-ca-compte");
    expect(pageFr.titre).toBe("Les enjeux");
    expect(pageEn.titre).toBe("What is at stake");
    for (const { page } of PAGES) {
      expect(page.sections.filter((s) => s.titre !== undefined).length).toBeGreaterThanOrEqual(5);
    }
  });

  it("holds the parts in the order law, economy, geopolitics, debate, then what Sovermap does not conclude", () => {
    for (const { langue, page, titres } of PAGES) {
      const lus = page.sections.map((s) => s.titre ?? "");
      expect(lus.length, langue).toBe(titres.length);
      titres.forEach((debut, i) => expect(lus[i], `${langue} ${i}`).toContain(debut));
    }
  });

  it("ends every factual paragraph with a parenthesis that holds a dated source", () => {
    for (const { langue, page } of PAGES) {
      const factuelles = page.sections.slice(0, -1).flatMap((s) =>
        s.blocs.flatMap((b, i) => {
          // The debate's three lead-ins (who speaks next) state nothing: they have no source.
          const introduction =
            s.titre?.startsWith(langue === "fr" ? "Le débat" : "The debate") && [0, 1, 3].includes(i);
          return introduction ? [] : phrasesDuBloc(b);
        }),
      );
      expect(factuelles.length, langue).toBeGreaterThan(40);
      for (const f of factuelles) {
        const source = derniereParenthese(f);
        expect(source, `${langue}: ${f.slice(0, 80)}`).not.toBeNull();
        expect(source, `${langue}: ${f.slice(0, 80)}`).toMatch(/\b20(1[5-9]|2\d)\b/);
      }
      // Two sources stand after the sentence that each one proves; only the two paragraphs that both prove whole join them.
      const jointes = factuelles.filter((f) => /, (?:et|and) /.test(derniereParenthese(f) ?? ""));
      expect(jointes, langue).toHaveLength(2);
      expect(jointes[0], langue).toContain("SecNumCloud");
      expect(jointes[1], langue).toContain("EUCS");
    }
  });

  it("names the state of FISA section 702 with its dates, and what each institution says under its own name", () => {
    const fr = TEXTES_FR.find((p) => p.chemin === pageFr.chemin);
    const en = TEXTES_EN.find((p) => p.chemin === pageEn.chemin);
    const toutFr = pageFr.sections.flatMap((s) => s.blocs.flatMap(phrasesDuBloc)).join("\n");
    const toutEn = pageEn.sections.flatMap((s) => s.blocs.flatMap(phrasesDuBloc)).join("\n");
    expect(fr).toBe(pageFr);
    expect(en).toBe(pageEn);
    for (const date of ["12 juin 2026", "16 décembre 2026", "17 juin 2027", "8 décembre 2026"]) {
      expect(toutFr).toContain(date);
    }
    for (const date of ["12 June 2026", "16 December 2026", "17 June 2027", "8 December 2026"]) {
      expect(toutEn).toContain(date);
    }
    // The designation of the two cloud services under the Digital Markets Act (8 December 2026) is stated, not only the preliminary position.
    expect(toutFr).toMatch(/8 décembre 2026, la Commission a désigné Amazon Web Services et Microsoft Azure/);
    expect(toutEn).toMatch(/8 December 2026, the Commission designated Amazon Web Services and Microsoft Azure/);
    // A date that has to come is never written as a promise: the page is read after it.
    expect(toutFr).not.toMatch(/\bseront (interdits|supprimés)\b|\bdoit maintenant\b|\bau stade déposé\b/);
    expect(toutEn).not.toMatch(/\bwill be (banned|removed)\b|\bmust now\b|\bat the tabled stage\b/);
    for (const nom of ["Congressional Research Service", "Nextgov", "Associated Press", "CISPE", "CCIA", "AmCham EU"]) {
      expect(toutFr, nom).toContain(nom);
      expect(toutEn, nom).toContain(nom);
    }
    expect(pageFr.sources.length).toBeGreaterThanOrEqual(10);
    expect(pageEn.sources.length).toBe(pageFr.sources.length);
  });

  it("gives no verdict outside the part that says Sovermap gives none, names no person and never calls a public body a company", () => {
    // Surnames met in the sources, assembled so that no list of names sits whole in the repository.
    const noms = [
      ["Lato", "mbe"],
      ["Guil", "lou"],
      ["Stru", "bel"],
      ["Schr", "ems"],
      ["Carn", "iaux"],
      ["Ru", "bio"],
      ["Dins", "dale"],
    ].map((x) => x.join(""));
    for (const { langue, page } of PAGES) {
      const verdict = /\bconformes?\b|\bcompliant\b|dangereu|dangerous/i;
      // Words that take a side in Sovermap's own voice: they may only appear in someone's quoted position, never here.
      const charge = /menace|emprise|heureusement|hélas|threat|stranglehold|fortunately/i;
      for (const s of page.sections.slice(0, -1)) {
        for (const b of s.blocs) {
          for (const f of phrasesDuBloc(b)) {
            expect(f, `${langue}: ${f.slice(0, 60)}`).not.toMatch(verdict);
            expect(f, `${langue}: ${f.slice(0, 60)}`).not.toMatch(charge);
          }
        }
      }
      const tout = [
        page.chapo,
        ...page.sections.flatMap((s) => s.blocs.flatMap(phrasesDuBloc)),
        ...page.sources.map(phrase),
      ].join("\n");
      for (const nom of noms) expect(tout, `${langue} ${nom.length}`).not.toContain(nom);
      expect(tout, langue).not.toMatch(/\b(M\.|Mme|Mr|Mrs|Ms|Dr)\s+[A-ZÉ]/);
      expect(tout, langue).not.toMatch(/organisme public[^.]*\bsociété\b|public bod(y|ies)[^.]*\bcompany\b/i);
      // The part that says what Sovermap does not conclude names the words it never writes.
      const derniere = phrasesDuBloc(page.sections.at(-1)?.blocs[0] ?? { paragraphe: [] }).join(" ");
      expect(derniere, langue).toMatch(
        langue === "fr" ? /« conforme » ou « non conforme »/ : /“compliant” or “non-compliant”/,
      );
      // It takes no side in the debate, and every fact (not every sentence) has its source.
      expect(derniere, langue).toMatch(
        langue === "fr" ? /ne prend parti dans aucune des positions du débat/ : /takes no side in any of the positions/,
      );
      expect(page.chapo, langue).toContain(langue === "fr" ? "Chaque fait a sa source" : "Every fact has its source");
      expect(page.description, langue).toContain(
        langue === "fr" ? "Chaque fait a sa source" : "Every fact has its source",
      );
    }
  });

  it("is called by the same name in every link that leads to it, in both languages", () => {
    for (const [pages, page] of [
      [TEXTES_FR, pageFr],
      [TEXTES_EN, pageEn],
    ] as const) {
      let liens = 0;
      for (const p of pages as readonly PageDeTexte[]) {
        const segments = [
          ...p.sections.flatMap((s) => s.blocs.flatMap((b) => ("paragraphe" in b ? b.paragraphe : b.liste.flat()))),
          ...p.sources.flat(),
        ];
        for (const s of segments) {
          if (typeof s !== "string" && "lien" in s && s.vers.endsWith("/pourquoi-ca-compte")) {
            liens++;
            expect(s.lien, p.chemin).toBe(page.titre);
          }
        }
      }
      expect(liens, page.chemin).toBeGreaterThanOrEqual(5);
    }
  });
});
