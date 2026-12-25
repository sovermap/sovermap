// Tests of the breadcrumb: what the eye reads of it, which never repeats the title, what a screen reader hears, and its
// structured data, whose script a collected name can never close.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FilAriane, jsonLdFilAriane } from "@/components/coque/FilAriane";
import type { Langue } from "@/lib/i18n/langue";
import { sansCode, texteSeul } from "@/scripts/lib/audit-pages";

describe("the breadcrumb's structured data", () => {
  it("lists the steps with absolute addresses, in order", () => {
    const json = JSON.parse(
      jsonLdFilAriane(
        [
          { nom: "Atlas", chemin: "/" },
          { nom: "Sociétés", chemin: "/societes" },
        ],
        "https://sovermap.example",
      ),
    ) as { itemListElement: { position: number; name: string; item: string }[] };
    expect(json.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Atlas", item: "https://sovermap.example/" },
      { "@type": "ListItem", position: 2, name: "Sociétés", item: "https://sovermap.example/societes" },
    ]);
  });

  it("escapes every « < », so that a name like « </script> » stays data", () => {
    const texte = jsonLdFilAriane([{ nom: "</script><img src=x>", chemin: "/x" }], "https://sovermap.example");
    expect(texte).not.toContain("<");
    expect(texte).toContain("\\u003c/script>");
    // Still the same data once read back.
    expect((JSON.parse(texte) as { itemListElement: { name: string }[] }).itemListElement[0]?.name).toBe(
      "</script><img src=x>",
    );
  });
});

describe("the breadcrumb of a page", () => {
  type Proprietes = Parameters<typeof FilAriane>[0];
  const html = (langue: Langue, miettes: Proprietes["miettes"], nature?: string) =>
    sansCode(
      renderToStaticMarkup(createElement(FilAriane, { langue, miettes, ...(nature === undefined ? {} : { nature }) })),
    );
  /** What the eye reads: every step but the page's own name, which is the title just under it. */
  const vus = (texte: string) => [...texte.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => texteSeul(m[1] ?? ""));

  it("ends with the family of the page in the menu, or with what the page is", () => {
    expect(vus(html("fr", [{ nom: "Ministères", chemin: "/ministeres" }]))).toEqual(["Accueil", "Explorer"]);
    expect(vus(html("en", [{ nom: "Method", chemin: "/en/methode" }]))).toEqual(["Home", "Understand"]);
    // A page that no family of the menu holds: the way back alone.
    expect(vus(html("fr", [{ nom: "Mentions légales", chemin: "/mentions-legales" }]))).toEqual(["Accueil"]);
    const commune = [
      { nom: "Territoires", chemin: "/territoires" },
      { nom: "Exemple", chemin: "/communes/00000-exemple" },
    ];
    expect(vus(html("fr", commune, "Commune"))).toEqual(["Accueil", "Territoires", "Commune"]);
    expect(vus(html("fr", commune))).toEqual(["Accueil", "Territoires"]);
  });

  it("keeps the page's own name for who listens, as the current page, in the language of the name", () => {
    const texte = html("en", [
      { nom: "Ministries", chemin: "/en/ministeres" },
      { nom: "Ministère de l’Exemple", chemin: "/en/ministeres/exemple", francais: true },
    ]);
    expect(texte).toContain('<li class="cache"><span aria-current="page" lang="fr">Ministère de l’Exemple</span></li>');
    expect(texte.match(/aria-current/g)).toHaveLength(1);
  });
});

describe("the sign between two steps", () => {
  it("ends the word before it, so that no line starts with it, and never follows the last step that is seen", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain(".fil-ariane li:not(:nth-last-child(-n + 2))::after");
    expect(css).not.toMatch(/\.fil-ariane li[^{]*::before/);
  });
});
