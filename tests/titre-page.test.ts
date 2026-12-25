// The title of every page (components/coque/TitrePage.tsx): the one way the site writes a page's title, so that the
// logo sits beside every title, the same everywhere, and a page written tomorrow has it without asking. The pages
// themselves, in both languages, are read in a browser by e2e-site/logo.spec.ts; here the code and the pieces are read.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PageIntrouvable } from "@/components/coque/PageIntrouvable";
import { TitrePage } from "@/components/coque/TitrePage";
import ErreurEnAnglais from "@/app/(en)/en/error";
import ErreurEnFrancais from "@/app/(fr)/error";

vi.mock("@/components/coque/Coque", async () => {
  const { createElement: element } = await import("react");
  return { Coque: ({ children }: { children?: ReactNode }) => element("main", null, children) };
});

const RACINE = path.resolve(import.meta.dirname, "..");

/** Every .tsx file under the folders that draw pages, relative to the root of the project, with `/` separators. */
function fichiersTsx(dossier: string): string[] {
  return readdirSync(path.join(RACINE, dossier), { withFileTypes: true }).flatMap((e) => {
    const relatif = `${dossier}/${e.name}`;
    if (e.isDirectory()) return fichiersTsx(relatif);
    return e.name.endsWith(".tsx") ? [relatif] : [];
  });
}

/** The code of a file, its comments left out (a comment may say « <h1> »). */
const codeDe = (fichier: string) =>
  readFileSync(path.join(RACINE, fichier), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");

type Proprietes = Omit<Parameters<typeof TitrePage>[0], "children">;
/** A title rendered as the server writes it. */
const titre = (texte: ReactNode, proprietes: Proprietes = {}) =>
  // The text is the element's child, as in a page; createElement's types ask for it in the props too.
  renderToStaticMarkup(createElement(TitrePage, proprietes as Parameters<typeof TitrePage>[0], texte));

const marques = (html: string) => html.match(/class="signe signe-titre"/g)?.length ?? 0;
const titres = (html: string) => [...html.matchAll(/<h1[ >][\s\S]*?<\/h1>/g)].map((m) => m[0]);

describe("the title of a page is written by TitrePage only", () => {
  it("leaves no <h1> in the code but the Atlas's label, whose headline figure is its title", () => {
    const ecrits = [...fichiersTsx("app"), ...fichiersTsx("components")].filter((f) => /<h1[\s>]/.test(codeDe(f)));
    expect(ecrits).toEqual(["components/atlas/Atlas.tsx"]);
    // The Atlas's own <h1> is the small question above its headline figure; the figure is written by TitrePage.
    const atlas = codeDe("components/atlas/Atlas.tsx");
    expect(atlas.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(atlas).toContain('<h1 className="question">');
    expect(atlas).toContain('<TitrePage balise="p" classe="chiffre-titre"');
  });
});

describe("TitrePage", () => {
  it("draws one decorative logo, then the text in a box of its own, in a single <h1>", () => {
    const html = titre("Un titre");
    expect(titres(html)).toHaveLength(1);
    expect(marques(html)).toBe(1);
    expect(html).toMatch(/^<h1 data-titre-page="" class="titre-page titre-marque"><svg [^>]*aria-hidden="true"/);
    expect(html).toContain("</svg><span>Un titre</span></h1>");
    // The logo is a drawing in the page's HTML: no image, no request, nothing to load, its size in the markup.
    expect(html).toMatch(/width="34" height="34"/);
    expect(html).not.toMatch(/<img|href=|src=/);
  });

  it("keeps the text's colour, and gives the arc the accent only on a page that speaks of a thread outside the Union", () => {
    expect(titre("Neutre")).not.toContain("data-fil");
    expect(titre("Hors UE", { horsUE: true })).toContain('data-fil="hors-ue"');
  });

  it("takes the smaller step of its page, and that of a phone for a long word of the name it is given", () => {
    expect(titre("Un nom court", { mesure: "Un nom court" })).toContain('class="titre-page titre-marque"');
    expect(titre("Bretagne : qui ?", { mesure: "Bretagne", longue: true })).toContain(
      'class="titre-page titre-marque titre-long"',
    );
    const long = "x".repeat(16);
    expect(titre(long, { mesure: long })).toContain('class="titre-page titre-marque nom-insecable"');
    expect(titre(long, { mesure: long, longue: true })).toContain(" titre-long nom-insecable");
    // Without a name to measure, the title is the site's own words.
    expect(titre(long)).toContain('class="titre-page titre-marque"');
  });

  it("writes the name of a site in pieces: it breaks after a hyphen or a dot, never inside its ending", () => {
    expect(titre(null, { site: "impots.gouv.fr" })).toContain(
      '<span><span class="nb">impots.</span><wbr/><span class="nb">gouv.fr</span></span></h1>',
    );
    // The first word of a long name sets its size on a phone (lib/titre.ts): the name is read whole, whatever its pieces.
    const long = titre(null, { site: "rejoindrelesfinancespubliques.gouv.fr" });
    expect(long).toContain('class="titre-page titre-marque nom-insecable mot-long"');
    expect(long.replace(/<wbr\/>|<span class="nb">|<\/span>/g, "")).toContain(
      "rejoindrelesfinancespubliques.gouv.fr</h1>",
    );
  });

  it("marks a name of the data written in French on an English page, on the title", () => {
    expect(titre("Ministère", { lang: "fr" })).toMatch(/^<h1 lang="fr" /);
  });

  it("writes the Atlas's headline figure as a paragraph of its own type, with its identifier", () => {
    const html = titre("Au moins 60 %", { balise: "p", classe: "chiffre-titre", id: "atlas-chiffre" });
    expect(html).toMatch(/^<p id="atlas-chiffre" data-titre-page="" class="chiffre-titre titre-marque">/);
    expect(titres(html)).toHaveLength(0);
    expect(marques(html)).toBe(1);
  });
});

describe("the page not found and the error page", () => {
  it("have one logo each, beside the one title of the page, in French and in English", () => {
    const pages: [string, string][] = [
      ["404 fr", renderToStaticMarkup(createElement(PageIntrouvable, { langue: "fr" }))],
      ["404 en", renderToStaticMarkup(createElement(PageIntrouvable, { langue: "en" }))],
      ["404 global", renderToStaticMarkup(createElement(PageIntrouvable, { langue: "fr", global: true }))],
      ["erreur fr", renderToStaticMarkup(createElement(ErreurEnFrancais))],
      ["erreur en", renderToStaticMarkup(createElement(ErreurEnAnglais))],
    ];
    for (const [nom, entiere] of pages) {
      // The 404 page comes with its shell, whose header and footer have the site's logo: its content is read here.
      const html = /<main[\s>][\s\S]*<\/main>/.exec(entiere)?.[0] ?? "";
      expect(marques(html), nom).toBe(1);
      expect(html.match(/class="signe[ "]/g), nom).toHaveLength(1);
      const [titre, ...autres] = titres(html);
      expect(autres, nom).toEqual([]);
      expect(titre, nom).toContain('class="signe signe-titre"');
    }
  });
});
