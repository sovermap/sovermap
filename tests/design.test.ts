import { readFileSync } from "node:fs";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lireCarte } from "../components/globe/geo";
import { Texte, texteAvecAppels } from "../components/texte/Texte";
import { morceaux } from "../components/texte/Valeur";
import { JETONS } from "../lib/design/tokens";
import { findHardcodedTexts } from "../scripts/lib/texte-en-dur";

// The design rules of DESIGN.md that code can check: one source of tokens, no text in a component, the line breaks of
// raw values, the map of the globe. The globe's own rules (threads, plates, view) are tested in tests/globe-a.test.ts.

describe("jetons (DESIGN.md §3)", () => {
  it("le miroir en JavaScript reprend les couleurs de app/globals.css", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const jeton = (nom: string) => new RegExp(`--color-${nom}: (#[0-9A-Fa-f]{6});`).exec(css)?.[1];
    expect(jeton("fond")).toBe(JETONS.fond);
    expect(jeton("encre")).toBe(JETONS.encre);
    expect(jeton("discret")).toBe(JETONS.discret);
    expect(jeton("accent")).toBe(JETONS.accent);
  });
  // « static »: without it Tailwind leaves out the tokens that a component alone names, and the flags were black.
  it("les défauts de Tailwind sont remis à zéro, et tous nos jetons sont écrits", () => {
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/@theme static \{\s*--\*: initial;/);
  });
});

describe("aucun texte en dur (DESIGN.md §9)", () => {
  const textes = (source: string) => findHardcodedTexts("components/x.tsx", source).map((t) => t.excerpt);
  it("refuse un texte écrit dans le JSX, un attribut lu ou une chaîne entre accolades", () => {
    expect(textes(`export const A = () => <p>Bonjour</p>;`)).toEqual(["Bonjour"]);
    expect(textes(`export const A = () => <button aria-label="Fermer" />;`)).toEqual(["Fermer"]);
    expect(textes(`export const A = () => <img alt={"Une carte"} />;`)).toEqual(["Une carte"]);
    expect(textes(`export const A = () => <p>{"Texte"}</p>;`)).toEqual(["Texte"]);
  });
  it("accepte le dictionnaire, la ponctuation, les chiffres et les entités", () => {
    expect(textes(`export const A = () => <p>{fr.site.name} · {n}&nbsp;: 404</p>;`)).toEqual([]);
    expect(textes(`export const A = () => <a className="logo" href="/" aria-label={fr.coque.logo} />;`)).toEqual([]);
  });
});

describe("valeurs brutes", () => {
  it("ne coupe jamais une adresse IPv4, un préfixe, une date, une heure ni un numéro d'AS", () => {
    for (const mot of ["141.101.90.96", "141.101.90.0/24", "2026-11-19", "00:18:12", "AS13335"])
      expect(morceaux(mot)).toEqual([mot]);
  });
  it("coupe un nom de domaine après un point, une adresse web après une barre oblique, une IPv6 après un deux-points", () => {
    expect(morceaux("www.univ-grenoble-alpes.fr")).toEqual(["www.", "univ-grenoble-alpes.fr"]);
    expect(morceaux("https://www.example.org/a")).toEqual(["https://", "www.", "example.org/", "a"]);
    expect(morceaux("2606:4700::6810")).toEqual(["2606:", "4700:", ":", "6810"]);
  });
  it("ne laisse jamais la dernière terminaison d'un nom ou d'une adresse seule à la ligne", () => {
    for (const nom of ["impots.fr", "exemple.com", "exemple.com,", "exemple.com."])
      expect(morceaux(nom)).toEqual([nom]);
    expect(morceaux("ns1.exemple.com.")).toEqual(["ns1.", "exemple.com."]);
    expect(morceaux("https://www.data.gouv.fr")).toEqual(["https://", "www.", "data.", "gouv.fr"]);
  });
  it("coupe aussi après ses traits d'union un mot plus long que la ligne d'un téléphone", () => {
    expect(morceaux("concertation-strategie-energie-climat.gouv.fr")).toEqual([
      "concertation-",
      "strategie-",
      "energie-",
      "climat.",
      "gouv.fr",
    ]);
  });
  it("garde entier le nom d'un site dans une phrase, et laisse un nom très long passer à la ligne", () => {
    const html = (texte: string) => renderToStaticMarkup(createElement(Texte, { texte }));
    expect(html("Le site education.gouv.fr répond.")).toBe('Le site <span class="nb">education.gouv.fr</span> répond.');
    expect(html("L’affaire C-703/22, la loi 2007-1527 et SHA-256.")).toBe(
      'L’affaire <span class="nb">C-703/22</span>, la loi <span class="nb">2007-1527</span> et <span class="nb">SHA-256</span>.',
    );
    expect(html("Le site concertation-climat-energie.gouv.fr répond.")).toBe(
      'Le site <span class="nb">concertation-</span><wbr/><span class="nb">climat-</span><wbr/><span class="nb">energie.</span><wbr/><span class="nb">gouv.fr</span> répond.',
    );
  });
  it("garde ensemble la fin du nom d'une société et sa forme, jamais « AS » et son numéro", () => {
    const html = (texte: string) => renderToStaticMarkup(createElement(Texte, { texte }));
    expect(html("La première est OVH SAS : 24 démarches.")).toBe(
      'La première est <span class="nb">OVH SAS</span> : 24 démarches.',
    );
    expect(html("Amazon Web Services, Inc. et Signet B.V. servent")).toBe(
      'Amazon Web <span class="nb">Services, Inc.</span> et <span class="nb">Signet B.V.</span> servent',
    );
    expect(html("Le réseau AS 16276 répond.")).toBe("Le réseau AS 16276 répond.");
  });
  it("laisse une adresse web passer à la ligne après une barre oblique ou un point, jamais dans un mot", () => {
    const html = renderToStaticMarkup(
      createElement(Texte, { texte: "État publié, https://sovermap.com/donnees, licence." }),
    );
    expect(html).toBe(
      'État publié, <span class="nb">https://</span><wbr/><span class="nb">sovermap.com/</span><wbr/><span class="nb">donnees</span>, licence.',
    );
  });
});

describe("appels de note et carte du globe", () => {
  it("keeps two calls in a row glued to their word, each linked to its note", () => {
    const appels = new Map<string, number>();
    const html = renderToStaticMarkup(
      createElement(Fragment, null, texteAvecAppels("Siège aux États-Unis[1][2], hébergé en France [1].", appels)),
    );
    for (const ancre of ['id="appel-1"', 'id="appel-2"', 'id="appel-1-2"', 'href="#note-1"', 'href="#note-2"'])
      expect(html).toContain(ancre);
    expect(html).not.toContain("Unis[1]");
    expect(appels.get("1")).toBe(2);
  });
  it("accepts the map of the site and refuses a malformed one", () => {
    expect(lireCarte(JSON.parse(readFileSync("public/globe/carte.json", "utf8")))?.pays.length).toBeGreaterThan(150);
    const carte = { source: "", pays: [["FR", "M0 0l5 5 5-5z"]], cotes: "M-10 5l3-4M7-1l1 1", frontieres: "" };
    expect(lireCarte(carte)).toEqual(carte);
    for (const faux of [
      null,
      [],
      { ...carte, cotes: undefined },
      { ...carte, cotes: "M0 0" },
      { ...carte, frontieres: "l1 2 3 4" },
      { ...carte, frontieres: "M1.5 2l3 4" },
      { ...carte, frontieres: "M1 2L3 4" },
      { ...carte, pays: { FR: "M0 0l5 5 5-5z" } },
      { ...carte, pays: [["FR", [0, 0, 5, 5]]] },
      { ...carte, pays: [[33, "M0 0l5 5 5-5z"]] },
      { ...carte, pays: [null] },
    ])
      expect(lireCarte(faux)).toBeNull();
  });
});

describe("le formulaire « Comparer deux ministères »", () => {
  // Its two lists and its button take the chart's border and their 44 px from these classes (app/globals.css,
  // « .comparer select » and « .bouton »): the English pages had lost them once.
  it("keeps the classes that give its controls their height and border, in both languages", () => {
    const source = readFileSync("components/comparer/FormulaireComparer.tsx", "utf8");
    expect(source).toMatch(/<form\s+className="releve comparer"/);
    expect(source).toMatch(/<button type="submit" className="bouton">/);
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toContain(".comparer select");
    expect(css).toMatch(/\n\.bouton \{/);
  });
});
