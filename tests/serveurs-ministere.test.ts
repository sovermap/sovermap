// The table of who serves a ministry's sites (chantier 5, G): its sentence, its plurals in both languages, its ties, its
// small shares. Made-up names (RFC 2606), no network.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Serveurs } from "@/components/ministeres/Serveurs";
import type { DomaineServi, Groupe } from "@/lib/donnees/ministeres";
import type { Categorie } from "@/lib/donnees/radiographie";
import type { Langue } from "@/lib/i18n/langue";

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: unknown }) =>
    createElement("a", { href }, children as string),
}));

/** Operators with their seat and their number of sites: the domains and the groups of a made-up ministry. */
function ministere(operateurs: readonly [nom: string | null, categorie: Categorie, sites: number][]) {
  const domaines: DomaineServi[] = [];
  const groupes: Groupe[] = operateurs.map(([nom, categorie, sites], i) => {
    const liste = Array.from({ length: sites }, (_, k) => `site-${i}-${k}.example`);
    for (const d of liste) domaines.push({ domaine: d, societe: nom === null ? null : `exploitant-${i}`, categorie });
    return { societe: nom === null ? null : `exploitant-${i}`, nom, categorie, domaines: liste };
  });
  return { domaines, groupes };
}

function rendre(langue: Langue, operateurs: Parameters<typeof ministere>[0]): { html: string; phrase: string } {
  const { domaines, groupes } = ministere(operateurs);
  const html = renderToStaticMarkup(createElement(Serveurs, { domaines, groupes, langue }));
  const phrase = /<p class="serveurs-phrase" id="serveurs-phrase">([^<]*)<\/p>/.exec(html)?.[1] ?? "";
  return { html, phrase: phrase.replace(/ /g, " ") };
}

describe("the sentence of the table", () => {
  it("counts the sites by seat, then names the operator that serves the most", () => {
    const { phrase } = rendre("fr", [
      ["Alpha", "France", 5],
      ["Beta", "UE hors France", 2],
      ["Gamma", "hors d'Europe", 1],
    ]);
    expect(phrase).toBe(
      "Sur 8 sites : 5 servis depuis la France, 2 depuis le reste de l’Union européenne et 1 depuis le reste du monde. Premier exploitant : Alpha, 5 sites.",
    );
  });

  it("agrees « servi » with a single site served from France, and says it in English too", () => {
    expect(
      rendre("fr", [
        ["Alpha", "France", 1],
        ["Beta", "UE hors France", 1],
      ]).phrase,
    ).toContain("1 servi depuis la France");
    expect(rendre("en", [["Alpha", "France", 1]]).phrase).toMatch(/^Out of 1 site: 1 served from France\./);
    expect(
      rendre("en", [
        ["Alpha", "France", 3],
        ["Beta", "UE hors France", 1],
      ]).phrase,
    ).toContain("3 served from France and 1 from the rest of the European Union");
  });

  it("names no first operator on a tie, nor when the sites of no known operator come first, nor for a single one", () => {
    const egalite = rendre("fr", [
      ["Alpha", "France", 1],
      ["Beta", "France", 1],
      ["Gamma", "France", 1],
    ]).phrase;
    expect(egalite).not.toContain("Premier exploitant");
    const inconnu = rendre("fr", [
      [null, "non déterminé", 4],
      ["Alpha", "France", 2],
    ]).phrase;
    expect(inconnu).not.toContain("Premier exploitant");
    expect(rendre("fr", [["Alpha", "France", 3]]).phrase).not.toContain("Premier exploitant");
    expect(
      rendre("en", [
        ["Alpha", "France", 3],
        ["Beta", "France", 1],
      ]).phrase,
    ).toContain("Largest operator");
  });
});

describe("the table", () => {
  it("sorts the operators from the one that serves the most, each with its seat, its sites and its share", () => {
    const { html } = rendre("fr", [
      ["Petit", "France", 1],
      ["Grand", "hors d'Europe", 3],
    ]);
    expect(html.indexOf("Grand")).toBeLessThan(html.indexOf("Petit"));
    expect(html).toContain('<td class="hors-ue">');
    expect(html).toContain("75");
  });

  it("writes « < 1 % » for a share below one percent, and adds the operators past the tenth in one line", () => {
    const douze = Array.from({ length: 12 }, (_, i): [string, Categorie, number] => [
      `Op${i}`,
      "France",
      i === 0 ? 400 : 1,
    ]);
    const { html } = rendre("fr", douze);
    expect(html.replace(/ /g, " ")).toContain("&lt; 1 %");
    expect(html.replace(/ /g, " ")).toContain("2 autres exploitants");
    expect(html.match(/<tr>/g)?.length).toBe(1 + 10 + 1);
  });

  it("is named by its sentence, and keeps a real header for each column", () => {
    const { html } = rendre("fr", [
      ["Alpha", "France", 2],
      ["Beta", "France", 1],
    ]);
    expect(html).toContain('aria-labelledby="serveurs-phrase"');
    expect(html.match(/<th scope="col"/g)?.length).toBe(4);
    expect(html).toContain('<a href="/societes/exploitant-0">Alpha</a>');
  });
});
