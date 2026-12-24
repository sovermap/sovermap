// The folded page (components/pli/): the content of a page folded on the server and written back by the browser's code is
// the content that React would have written itself, tag for tag, text for text. Every kind of node a page can hold is
// folded here, through the JSON that the browser receives. Then the table of the common gabarits: what it may hold, and
// how it is drawn (scripts/lib/gabarits.ts). Nothing is read from the network.
import { createElement as e, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FilAriane } from "@/components/coque/FilAriane";
import { Logo } from "@/components/coque/Logo";
import { COMMUNS } from "@/components/pli/communs";
import { Deplier } from "@/components/pli/Deplier";
import type { Forme, Gabarit, Noeud } from "@/components/pli/forme";
import { plier } from "@/components/pli/plier";
import { REGISTRE } from "@/components/pli/registre";
import { Verifier } from "@/components/radiographie/Verifier";
import { Citer } from "@/components/texte/Citer";
import { Lien } from "@/components/texte/Lien";
import { Valeur } from "@/components/texte/Valeur";
import { cheminFrancais } from "@/lib/i18n/langue";
import { formeDeLaLigne, tableDe } from "../scripts/lib/gabarits";

/** The same HTML whatever the order of a tag's attributes. */
const range = (html: string) =>
  html.replace(/<(\w+)((?: [\w:-]+(?:="[^"]*")?)+)(\/?)>/g, (_, balise: string, attributs: string, fin: string) => {
    const tries = attributs.match(/ [\w:-]+(?:="[^"]*")?/g)?.sort() ?? [];
    return `<${balise}${tries.join("")}${fin}>`;
  });
/** What the browser receives: the folded page after its journey as JSON, its pieces for React apart. */
const recue = ({ t, ...forme }: Forme): Forme => ({
  ...(JSON.parse(JSON.stringify(forme)) as Forme),
  ...(t === undefined ? {} : { t }),
});
/** What a folded element says after its rank. */
const suiteDe = (noeud: Noeud | undefined): unknown[] => (Array.isArray(noeud) ? (noeud as unknown[]).slice(1) : []);
const pliee = async (contenu: ReactNode) => range(renderToStaticMarkup(e(Deplier, recue(await plier(contenu)))));
const memeQueReact = async (contenu: ReactNode) => {
  const attendu = range(renderToStaticMarkup(e(Fragment, null, contenu)));
  expect(await pliee(contenu)).toBe(attendu);
  return attendu;
};

describe("a folded page", () => {
  it("says texts, numbers and nothing as React does", async () => {
    await memeQueReact(["a", 1, 0, null, undefined, true, false, "", "b"].map((x, i) => e("p", { key: i }, x)));
    await memeQueReact(e("p", null, "un ", 2, " trois", null, " quatre"));
    await memeQueReact(e("p", null, "<b> & « guillemets » \" '"));
  });

  it("keeps the tags, their attributes and their order, the ones that come back and the ones said once", async () => {
    const html = await memeQueReact(
      e(
        "ul",
        { className: "liste", id: "unique" },
        ["a", "b", "c"].map((x) =>
          e("li", { key: x, className: "ligne", "data-x": x }, e("i", { "aria-hidden": "true" }), x),
        ),
      ),
    );
    expect(html.match(/<li /g)).toHaveLength(3);
  });

  it("keeps the attributes that are not texts: a style, a boolean, a number, an attribute without a value", async () => {
    await memeQueReact(e("pre", { tabIndex: 0, style: { color: "red" }, hidden: true, title: undefined }, "x"));
    await memeQueReact(e("input", { disabled: true, defaultValue: "v" }));
    await memeQueReact(e("td", { colSpan: 2 }, "x"));
  });

  it("keeps a script's text as it is, never as a tag of the page", async () => {
    const __html = JSON.stringify({ nom: "</script>" }).replace(/</g, "\\u003c");
    const html = await memeQueReact(e("script", { type: "application/ld+json", dangerouslySetInnerHTML: { __html } }));
    expect(html).toContain("\\u003c/script>");
  });

  it("runs the server's components, the ones that wait included, through fragments and lists", async () => {
    const Interieur = ({ nom }: { nom: string }) => e(Fragment, null, e("b", null, nom), " suite");
    const Attend = async ({ nom }: { nom: string }) => e("p", null, e(Interieur, { nom }));
    const attendu = range(renderToStaticMarkup(e("div", null, e("p", null, e("b", null, "x"), " suite"), "fin")));
    expect(await pliee(e("div", null, [e(Attend, { key: 1, nom: "x" })], new Set(["fin"])))).toBe(attendu);
  });

  it("leaves a component of the browser to React, in its place", async () => {
    const Navigateur = Object.assign(({ nom }: { nom: string }) => e("button", null, nom), {
      $$typeof: Symbol.for("react.client.reference"),
    });
    const contenu = e("div", null, "avant", e(Navigateur, { nom: "x" }), "après");
    expect((await plier(contenu)).t).toHaveLength(1);
    expect(await pliee(contenu)).toBe("<div>avant<button>x</button>après</div>");
  });

  it("writes the components of the register as React does", async () => {
    const vus = await memeQueReact([
      e(Lien, { key: "L", href: "/methode" }, "La méthode"),
      e(Logo, { key: "M", taille: 34, forme: "petit", className: "signe-titre" } as Parameters<typeof Logo>[0]),
      e(Valeur, { key: "V", texte: "www.exemple.gouv.example" }),
      e(FilAriane, {
        key: "F",
        langue: "fr",
        miettes: [{ nom: "Un ministère", chemin: "/ministeres/un", francais: true }],
      }),
      e(Citer, { key: "C", langue: "en", titre: "Un titre", chemin: "/en/ministeres/un", date: "2026-12-22" }),
      e(Verifier, { key: "Q", langue: "fr", nomWeb: "www.exemple.gouv.example", domaine: "exemple.gouv.example" }),
    ]);
    for (const texte of [
      "La méthode",
      "BreadcrumbList",
      "data of 22\u00a0December\u00a02026",
      "dig NS exemple.gouv.example",
    ]) {
      expect(vus).toContain(texte);
    }
  });

  it("names each component of the register once, with every attribute it is given", async () => {
    const composants = Object.values(REGISTRE).map((entree) => entree.composant);
    expect(new Set(composants).size).toBe(composants.length);
    const forme = await plier(e(Verifier, { langue: "fr", nomWeb: "a.example", domaine: "b.example" }));
    expect(forme.n).toHaveLength(1);
    expect(suiteDe(forme.n[0])).toEqual(["fr", "a.example", "b.example"]);
  });

  it("says which second halves of the fonts its words need: none for French and English, the title's for a title", async () => {
    const usuel = e("p", null, "L’Haÿ-les-Roses, Œuvre, ça, île, « 11,4 % » – naïve");
    expect(await plier(usuel)).not.toHaveProperty("p");
    expect((await plier(e("ul", null, e("li", null, "České Radiokomunikace a.s.")))).p).toEqual(["400 1em texte"]);
    expect((await plier([usuel, e("h1", { key: 1 }, e("span", null, "České Radiokomunikace a.s."))])).p).toEqual([
      "400 1em texte",
      "600 1em titre",
    ]);
  });

  it("refuses what it cannot say rather than dropping it", async () => {
    await expect(plier({ un: "objet" } as unknown as ReactNode)).rejects.toThrow(/Pli/);
  });
});

describe("the common gabarits", () => {
  const nu = (g: Gabarit) => JSON.stringify(g);

  it("are each written once, a known tag or a letter of the register, without a value of the day nor of the data", () => {
    expect(new Set(COMMUNS.map(nu)).size).toBe(COMMUNS.length);
    for (const g of COMMUNS) {
      expect(g[0], nu(g)).toMatch(/^(?:[a-z][a-z0-9]*|[A-Z])$/);
      if (/^[A-Z]$/.test(g[0])) expect(REGISTRE[g[0]], nu(g)).toBeDefined();
      expect(nu(g)).not.toMatch(/\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}/);
      expect(cheminFrancais(String(g[1]?.["href"] ?? "")), nu(g)).not.toMatch(/^\/[a-z-]+\//);
      for (const nom of ["id", "aria-labelledby"])
        expect(String(g[1]?.[nom] ?? "").split("-").length, nu(g)).toBeLessThan(4);
    }
  });

  it("cost a page nothing but their rank, and leave to the page what is its own", async () => {
    const [balise, attributs = {}] = COMMUNS.find((g) => g[1]?.["className"] !== undefined && /^[a-z]/.test(g[0])) ?? [
      "p",
    ];
    const forme = await plier(e(balise, { ...attributs, id: "le-sien" }, "texte"));
    expect(forme.g).toEqual([]);
    expect(suiteDe(forme.n[0])).toEqual([{ id: "le-sien" }, "texte"]);
    expect(await pliee(e(balise, { ...attributs, id: "le-sien" }, "texte"))).toBe(
      range(renderToStaticMarkup(e(balise, { ...attributs, id: "le-sien" }, "texte"))),
    );
  });

  it("are read in the navigation data of a page, alone or after the fonts that the page asks for", () => {
    const forme = { g: [["p"]], n: [[0, "Un crochet ] et une accolade } dans le texte"]] };
    const deplier = `["$","$L1d",null,${JSON.stringify(forme)}]`;
    for (const ligne of [
      `0:${deplier}`,
      `1c:[null,${deplier}]`,
      `1c:[["$","$L1e",null,{"polices":["texte"]}],${deplier}]`,
      `2:Tb4,un long texte1c:[null,${deplier}]`,
    ])
      expect(formeDeLaLigne(ligne), ligne).toEqual(forme);
    expect(formeDeLaLigne(`0:["$","$L1e",null,{"polices":["texte"]}]`)).toBeUndefined();
  });

  it("are drawn from what comes back on enough pages: the most used first, never a page's own value nor the day's", () => {
    const page = (g: readonly Gabarit[], [ligne, paragraphe]: readonly [number, number], i: number): Forme => ({
      g,
      n: [
        [ligne, "a"],
        [ligne, { "data-page": `page-${i}` }, "b"],
        [paragraphe, { "data-collecte": "2026-12-22T11:04:37.936Z" }, "c"],
      ],
    });
    const table: Gabarit[] = [["li", { className: "ligne" }], ["p"]];
    const pages = Array.from({ length: 50 }, (_, i) => page(table, [0, 1], i));
    expect(tableDe(pages, [])).toEqual(table);
    // Few pages: nothing is common.
    expect(tableDe(pages.slice(0, 5), [])).toEqual([]);
    // Pages already folded with a table: the same table again.
    const communs: Gabarit[] = [["p"], ["li", { className: "ligne" }]];
    const deja = Array.from({ length: 50 }, (_, i) => page([], [1, 0], i));
    expect(tableDe(deja, communs)).toEqual(table);
  });
});
