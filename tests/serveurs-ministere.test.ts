// Who serves a ministry's sites: the first sentences of its page, their plurals in both languages, their ties, then the
// table and its small shares. Made-up names (RFC 2606), no network.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Serveurs } from "@/components/ministeres/Serveurs";
import type { DomaineServi, Groupe } from "@/lib/donnees/ministeres";
import { phrasesDesSites } from "@/lib/donnees/phrases";
import type { Categorie } from "@/lib/donnees/radiographie";
import type { Langue } from "@/lib/i18n/langue";

/** Operators with their seat and their number of sites: the domains and the groups of a made-up ministry. */
function ministere(operateurs: readonly [nom: string | null, categorie: Categorie, sites: number][]) {
  const domaines: DomaineServi[] = [];
  const groupes: Groupe[] = operateurs.map(([nom, categorie, sites], i) => {
    const liste = Array.from({ length: sites }, (_, k) => `site-${i}-${k}.example`);
    // Without a seat, the reason is that the parent company was not found, as on nearly every such site.
    const motif = nom !== null && categorie === "non déterminé" ? { motif: "mere-non-trouvee" as const } : {};
    for (const d of liste)
      domaines.push({ domaine: d, societe: nom === null ? null : `exploitant-${i}`, categorie, ...motif });
    return { societe: nom === null ? null : `exploitant-${i}`, nom, categorie, domaines: liste };
  });
  return { domaines, groupes };
}

/** A country for each category, for the companies of the day's index. */
const PAYS: Partial<Record<Categorie, string>> = { France: "FR", "UE hors France": "NL", "hors d'Europe": "US" };
const SOCIETE = {
  pays: "FR",
  mere: null,
  paysMere: null,
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 1,
};

const table = (langue: Langue, operateurs: Parameters<typeof ministere>[0]): string => {
  const { domaines, groupes } = ministere(operateurs);
  const societes = new Map(
    operateurs.map(([nom, categorie], i) => [
      `exploitant-${i}`,
      { ...SOCIETE, nom: nom ?? "", categorie, paysRetenu: PAYS[categorie] ?? null },
    ]),
  );
  return renderToStaticMarkup(
    createElement(Serveurs, { total: domaines.length, groupes, societes, titre: "titre", langue }),
  );
};
const phrases = (langue: Langue, operateurs: Parameters<typeof ministere>[0], de?: "ministeres"): string => {
  const { domaines, groupes } = ministere(operateurs);
  return phrasesDesSites(domaines, groupes, langue, de).join(" ").replaceAll("\u00a0", " ");
};

describe("the first sentences of a ministry", () => {
  it("name the operator that serves the most sites, then count them by headquarters", () => {
    expect(
      phrases("fr", [
        ["Alpha", "France", 5],
        ["Beta", "UE hors France", 2],
        ["Gamma", "hors d'Europe", 1],
      ]),
    ).toBe(
      "Alpha sert cinq de ses huit sites, plus que tout autre exploitant. Le siège retenu est en France pour cinq sites, dans le reste de l’Union européenne pour deux et hors de l’Union pour un.",
    );
    expect(
      phrases("en", [
        ["Alpha", "France", 3],
        ["Beta", "UE hors France", 1],
      ]),
    ).toBe(
      "Alpha serves three of its four sites, more than any other operator. The reference headquarters is in France for three sites and in the rest of the European Union for one.",
    );
  });

  it("speak of all the ministries' sites by name, away from their own page", () => {
    const deux: Parameters<typeof ministere>[0] = [
      ["Alpha", "France", 5],
      ["Beta", "France", 2],
    ];
    expect(phrases("fr", deux, "ministeres")).toMatch(
      /^L’annuaire de l’État rattache sept sites mesurés à un ministère ou à un service\. Alpha en sert cinq, /,
    );
    expect(phrases("en", deux, "ministeres")).toMatch(
      /^The state’s directory links seven measured sites to a ministry or a government office\. Alpha serves five of them, /,
    );
    expect(phrases("fr", [["Alpha", "France", 3]], "ministeres")).toContain(
      " trois sites mesurés à un ministère ou à un service. Alpha les sert tous. ",
    );
    expect(phrases("en", [["Alpha", "France", 3]], "ministeres")).toContain(
      " three measured sites to a ministry or a government office. Alpha serves all of them. ",
    );
  });

  it("agree with a single site, in both languages", () => {
    expect(phrases("fr", [["Alpha", "France", 1]])).toBe(
      "Son seul site mesuré est servi par Alpha. Le siège retenu de cet exploitant est en France.",
    );
    expect(phrases("en", [["Alpha", "France", 1]])).toBe(
      "Its only measured site is served by Alpha. This operator’s reference headquarters is in France.",
    );
    // The operator is named just before: only its parent company is missing.
    expect(phrases("fr", [["Alpha", "non déterminé", 1]])).toBe(
      "Son seul site mesuré est servi par Alpha. Le siège retenu n’est pas connu : la maison mère de cet exploitant n’a pas été trouvée.",
    );
    expect(phrases("en", [["Alpha", "non déterminé", 1]])).toBe(
      "Its only measured site is served by Alpha. The reference headquarters is not known: this operator’s parent company has not been found.",
    );
    expect(phrases("fr", [[null, "non déterminé", 1]])).toBe(
      "Un seul site est mesuré. Le siège retenu n’est pas connu : l’exploitant n’a pas été trouvé.",
    );
    expect(phrases("en", [[null, "non déterminé", 1]])).toBe(
      "Only one site is measured. The reference headquarters is not known: the operator has not been found.",
    );
  });

  it("name no leading operator on a tie, nor when the sites of no known operator are more numerous", () => {
    const egalite = phrases("fr", [
      ["Alpha", "France", 1],
      ["Beta", "France", 1],
      ["Gamma", "France", 1],
    ]);
    expect(egalite).toBe(
      "Plusieurs exploitants servent ses trois sites, et aucun n’en sert plus que tous les autres. Le siège retenu est en France pour tous.",
    );
    const inconnu = phrases("fr", [
      [null, "non déterminé", 4],
      ["Alpha", "France", 2],
    ]);
    expect(inconnu).toBe(
      "Ses six sites sont mesurés chaque jour. Le siège retenu est en France pour deux sites. Pour quatre autres, ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire.",
    );
  });

  it("count apart the sites that do not answer, whose operator nobody could know", () => {
    const { domaines, groupes } = ministere([
      ["Alpha", "France", 2],
      [null, "non déterminé", 3],
    ]);
    const muets = domaines.map((x) => (x.societe === null ? { ...x, motif: "ne-repond-pas" as const } : x));
    const dit = (langue: Langue) => phrasesDesSites(muets, groupes, langue).join(" ").replaceAll("\u00a0", " ");
    expect(dit("fr")).toBe(
      "Alpha sert deux de ses cinq sites, plus que tout autre exploitant. Le siège retenu est en France pour deux sites. Les trois autres ne répondent pas : le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.",
    );
    expect(dit("en")).toMatch(
      /The other three did not answer: the DNS, the internet’s directory, gives no address for them\.$/,
    );
  });

  it("say one place for all of them, and « outside France » when France has none", () => {
    expect(phrases("fr", [["Alpha", "hors d'Europe", 2]])).toBe(
      "Ses deux sites sont servis par Alpha. Le siège retenu est hors de l’Union européenne pour les deux.",
    );
    expect(
      phrases("fr", [
        ["Alpha", "UE hors France", 2],
        ["Beta", "Europe hors UE", 1],
      ]),
    ).toMatch(
      /Le siège retenu est dans l’Union européenne, hors de France, pour deux sites et hors de l’Union pour un\.$/,
    );
  });
});

describe("the table", () => {
  it("sorts the operators from the one that serves the most, each with its seat, its sites and its share", () => {
    const html = table("fr", [
      ["Petit", "France", 1],
      ["Grand", "hors d'Europe", 3],
    ]);
    expect(html.indexOf("Grand")).toBeLessThan(html.indexOf("Petit"));
    // The country, whether it is in the Union in words, and the accent on those words only.
    expect(html).toContain('<b class="hors-ue">États-Unis\u00a0· hors\u00a0de\u00a0l’Union</b>');
    expect(html).toContain("<b>France</b>");
    expect(html.match(/hors-ue/g)).toHaveLength(1);
    // Its number of sites, then its share, which has its word beside it on a phone.
    expect(html).toMatch(/<td role="cell" class="n">3<\/td><td role="cell" class="n" data-l="Part">75/);
  });

  it("writes « < 1 % » for a share below one percent, and adds the operators past the tenth in one line", () => {
    const douze = Array.from({ length: 12 }, (_, i): [string, Categorie, number] => [
      `Op${i}`,
      "France",
      i === 0 ? 400 : 1,
    ]);
    const html = table("fr", douze);
    expect(html.replace(/\s/g, " ")).toContain("&lt; 1 %");
    expect(html.replace(/ /g, " ")).toContain("2 autres exploitants");
    expect(html.match(/<tr role="row">/g)?.length).toBe(1 + 10 + 1);
    // The line of the others has the same cells: no seat is said for several companies.
    expect(html.match(/<t[dh] role="(?:cell|rowheader)"/g)?.length).toBe(11 * 4);
  });

  it("is named by the title above it, and keeps a real header for each column", () => {
    const html = table("fr", [
      ["Alpha", "France", 2],
      ["Beta", "France", 1],
    ]);
    expect(html).toContain('aria-labelledby="titre"');
    expect(html.match(/<th role="columnheader" scope="col"/g)?.length).toBe(4);
    expect(html).toContain('<a href="/societes/exploitant-0">Alpha</a>');
  });
});
