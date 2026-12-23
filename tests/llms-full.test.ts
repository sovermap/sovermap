// Tests of /llms-full.txt: the main pages in one text, French then English, static, with no figure of
// the day and never the legal notices, which name the publisher. The route (app/llms-full.txt/route.ts) is a one-line
// reader of lib/llms-full.ts: its own test below runs it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/llms-full.txt/route";
import { pagesDeTexte } from "@/lib/i18n/pages-de-texte";
import { FICHIERS_OUVERTS } from "@/lib/donnees/ouvertes";
import { llmsFullTxt } from "@/lib/llms-full";
import { llmsTxt } from "@/lib/llms";
import { origineDuSite } from "@/lib/site";

const ORIGINE = "https://sovermap.example";
const texte = llmsFullTxt(ORIGINE, true);

describe("/llms-full.txt", () => {
  it("says only the sentence of llms.txt while indexing is closed, and names no page", () => {
    const ferme = llmsFullTxt(ORIGINE, false);
    expect(ferme).toBe(llmsTxt(ORIGINE, false));
    expect(ferme).not.toContain("/methode");
    expect(ferme).not.toContain("releases/download");
  });

  it("opens with the sentence that defines Sovermap, then holds French, then English", () => {
    expect(texte.startsWith("# Sovermap\n\n> Sovermap est un instrument de mesure public")).toBe(true);
    const fr = texte.indexOf("\n## Français\n");
    const en = texte.indexOf("\n## English\n");
    expect(fr).toBeGreaterThan(0);
    expect(en).toBeGreaterThan(fr);
    expect(texte.slice(en)).toContain("> Sovermap is a public measuring instrument");
  });

  it("holds the six pages in each language, in order, from the words of the pages themselves", () => {
    for (const [langue, debut, fin] of [
      ["fr", "\n## Français\n", "\n## English\n"],
      ["en", "\n## English\n", null],
    ] as const) {
      const partie = texte.slice(texte.indexOf(debut), fin === null ? undefined : texte.indexOf(fin));
      const titres = [
        ...["/a-propos", "/methode", "/pourquoi-ca-compte", "/questions-frequentes", "/citer"].map((chemin) =>
          pagesDeTexte(langue)
            .find((p) => p.chemin.replace(/^\/en(?=\/)/, "") === chemin)
            ?.titre.replace(/[\u00a0\u202f]/g, " "),
        ),
      ];
      let position = -1;
      for (const titre of titres) {
        expect(titre, langue).toBeDefined();
        const ou = partie.indexOf(`\n### ${titre}\n`);
        expect(ou, `${langue} ${titre}`).toBeGreaterThan(position);
        position = ou;
      }
      expect(partie.indexOf("\n### ", position + 1), `${langue}: the data page comes last`).toBeGreaterThan(position);
    }
    // The text of the pages is theirs, word for word: a sentence of the method and a question of the questions.
    expect(texte).toContain("Que veut dire « non déterminé » ?");
    expect(texte).toContain("What does “undetermined” mean?");
    expect(texte).toContain("Glossaire");
    expect(texte).toContain("Glossary");
  });

  it("holds the open data's files and licences, in both languages, and every link is absolute", () => {
    for (const f of FICHIERS_OUVERTS) {
      expect(texte.split(`/releases/download/donnees-courant/${f})`)).toHaveLength(3);
    }
    expect(texte).toContain("EUPL 1.2");
    expect(texte).toContain("Licence Ouverte 2.0");
    expect(texte).toContain("(https://sovermap.example/methode)");
    expect(texte).toContain("(https://sovermap.example/en/methode)");
    expect(texte.match(/\]\((?!https?:\/\/)[^)]*\)/g) ?? []).toEqual([]);
  });

  it("holds no figure of the day: it marks them, and says where the day's figure is", () => {
    expect(texte).toContain("[date de la collecte]");
    expect(texte).toContain("[nombre du jour]");
    expect(texte).toContain("[collection date]");
    expect(texte).toContain("[the day’s number]");
    expect(texte).toContain("le chiffre du jour est en tête de /llms.txt");
    // The method's own constants and a benchmark's figure stay: they hold every day. A day's figure sits before « sites ».
    expect(texte).not.toMatch(
      /\d (?:sites|domaines) de l’État (?:qui|dont)|\d (?:sites|domaines) publics (?:qui|dont)/,
    );
    expect(texte).not.toMatch(/\d (?:French )?(?:government|public) (?:sites|websites|domains) (?:that|whose)/);
    expect(texte).not.toMatch(/au moins \d/);
  });

  it("never names the legal notices, nor a page closed to the AI robots, and keeps no non-breaking space", () => {
    expect(texte).not.toContain("mentions-legales");
    expect(texte).not.toMatch(/mentions légales|legal notice/i);
    expect(texte).not.toMatch(/[  ]/);
    for (const langue of ["fr", "en"] as const) {
      for (const page of pagesDeTexte(langue).filter((p) => p.horsIndex === true)) {
        expect(texte).not.toContain(page.chemin);
      }
    }
    // The dictionaries hold no placeholder that leaked out of the text.
    expect(texte).not.toMatch(/\u0000|undefined|\[object/);
  });

  it("is cited by llms.txt, in French and in English", () => {
    const court = llmsTxt(ORIGINE, true);
    expect(court).toContain(`(${ORIGINE}/llms-full.txt)`);
    expect(court.split(`(${ORIGINE}/llms-full.txt)`)).toHaveLength(3);
    expect(court).toContain("[Texte complet]");
    expect(court).toContain("[Full text]");
  });

  it("sets no space before a colon in English, as French does", () => {
    expect(texte.slice(texte.indexOf("\n## English\n"))).not.toContain(" : ");
  });

  describe("the route", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("is served as plain text by a static route that runs nothing per request", async () => {
      vi.stubEnv("SITE_PUBLIC", "open");
      vi.stubEnv("SITE_INDEXING", "open");
      const reponse = GET();
      expect(reponse.status).toBe(200);
      expect(reponse.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
      const route = await import("@/app/llms-full.txt/route");
      expect(route.dynamic).toBe("force-static");
      // Open door and open indexing: the whole text, for the site's own origin.
      expect(await reponse.text()).toBe(llmsFullTxt(origineDuSite(), true));
    });

    it("says only the sentence of llms.txt while indexing stays closed", async () => {
      vi.stubEnv("SITE_PUBLIC", "open");
      vi.stubEnv("SITE_INDEXING", "closed");
      expect(await GET().text()).toBe(llmsTxt(origineDuSite(), false));
    });
  });
});
