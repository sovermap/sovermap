// Which pages are prepared at build: every one except those of lib/cache.ts (the Radiographie of the domains that are
// not prepared, the communes and the groups of communes, the views of the prepared pages, and « Comparer »). A prepared
// page costs no computation per visit: it reads no query and waits for no request. The record pages the search engines
// may index are prepared: a company, a région, a département for every value of the day's indexes, and the Radiographie of
// the domains that end in « .gouv.fr », under an address of its own that the routing sends their address to
// (lib/vues.ts). A page's code is its component's (components/pages/), which both its routes render.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { A_LA_DEMANDE, FICHES_A_LA_DEMANDE, FICHES_PREPAREES, ROUTES_A_LA_DEMANDE } from "@/lib/cache";
import { PREPAREES_EN_PARTIE } from "@/lib/vues";
import { adresseDe, codeDe, codeDeLaPage, fichiers, pageDeLaRoute } from "./pages-du-site";

/** What would make a page computed at each visit. */
const A_CHAQUE_VISITE = /connection\(\)|searchParams|adressePropre\(|AdressePropre\(|cookies\(|headers\(\)/;

const pages = () => fichiers("page.tsx");
const aLaDemande = () => pages().filter((f) => A_LA_DEMANDE.includes(adresseDe(f)));
const preparees = () => pages().filter((f) => !A_LA_DEMANDE.includes(adresseDe(f)));

describe("the pages prepared at build", () => {
  it("are every page except those rendered on demand, each of them in both languages", () => {
    expect(aLaDemande().map(adresseDe).sort()).toEqual([...A_LA_DEMANDE, ...A_LA_DEMANDE].sort());
    expect(preparees().length).toBeGreaterThanOrEqual(40);
  });

  it("read no query and wait for no request", () => {
    for (const fichier of preparees()) expect(codeDeLaPage(fichier), fichier).not.toMatch(A_CHAQUE_VISITE);
  });

  it("read no query in the bodies the prepared pages and their views share", () => {
    for (const [module, nom] of [
      ["Radiographie.tsx", "rendreRadiographie"],
      ["Societe.tsx", "rendreSociete"],
    ] as const) {
      const code = codeDe(path.join("components", "pages", module), nom);
      expect(code, nom).not.toBe("");
      expect(code, nom).not.toMatch(A_CHAQUE_VISITE);
    }
  });

  it("include every record page the search engines may index, in both languages, each for every value of the day's indexes", () => {
    const adresses = preparees().map(adresseDe);
    for (const fiche of FICHES_PREPAREES) {
      expect(
        adresses.filter((a) => a === fiche),
        fiche,
      ).toHaveLength(2);
      for (const fichier of preparees().filter((f) => adresseDe(f) === fiche)) {
        const code = readFileSync(fichier, "utf8");
        expect(code, fichier).toContain("export const dynamicParams = false;");
        expect(code, fichier).toMatch(/export function generateStaticParams\(\) \{\n  return parametres\w+\(/);
      }
    }
  });

  it("read no query in the module of a company, région or département page: the views that do are in their own modules", () => {
    for (const fiche of FICHES_PREPAREES) {
      for (const fichier of preparees().filter((f) => adresseDe(f) === fiche)) {
        const porteur = pageDeLaRoute(fichier)?.module;
        expect(porteur, fichier).toBeDefined();
        expect(readFileSync(porteur ?? "", "utf8"), porteur).not.toMatch(A_CHAQUE_VISITE);
      }
    }
  });

  it("prepare the Radiographie of the domains the routing sends to them, and no other domain: the others are computed on demand", () => {
    for (const p of PREPAREES_EN_PARTIE) {
      // The page of the public address is computed at its first visit: it is one of lib/cache.ts's.
      expect(FICHES_A_LA_DEMANDE).toContain(p.publique);
      const siennes = preparees().filter((f) => adresseDe(f) === p.preparee);
      expect(siennes, p.preparee).toHaveLength(2);
      for (const fichier of siennes) {
        const code = readFileSync(fichier, "utf8");
        expect(code, fichier).toContain("export const dynamicParams = false;");
        expect(code, fichier).toMatch(
          /export function generateStaticParams\(\) \{\n  return parametresRadiographies\("(?:fr|en)"\);/,
        );
      }
    }
  });

  it("keep the communes and the groups of communes on demand: no preparation, no static parameters", () => {
    for (const fichier of aLaDemande().filter((f) => /communes|groupements|radiographie/.test(adresseDe(f)))) {
      expect(readFileSync(fichier, "utf8"), fichier).not.toContain("generateStaticParams");
    }
  });

  it("wait for no request in any component they are made of", () => {
    const code = ["components", "lib"].flatMap((dossier) =>
      readdirSync(dossier, { recursive: true, encoding: "utf8" })
        .filter((f) => /\.tsx?$/.test(f))
        .map((f) => path.join(dossier, f)),
    );
    for (const fichier of code) {
      expect(readFileSync(fichier, "utf8"), fichier).not.toMatch(/from "next\/server"|from "next\/headers"/);
    }
  });

  it("with a value, are prepared for every value of the day, any other answered « not found »", () => {
    const aValeur = preparees().filter((f) => adresseDe(f).includes(":") && adresseDe(f) !== "/journal/:date");
    expect(aValeur.length).toBeGreaterThanOrEqual(8);
    for (const fichier of aValeur) {
      const code = readFileSync(fichier, "utf8");
      expect(code, fichier).toContain("export const dynamicParams = false;");
      expect(code, fichier).toContain("export function generateStaticParams()");
    }
  });

  it("prepare the journal's last months; an older day is made at its first visit, any other date refused by the page", () => {
    const jours = preparees().filter((f) => adresseDe(f) === "/journal/:date");
    expect(jours).toHaveLength(2);
    for (const fichier of jours) {
      const code = readFileSync(fichier, "utf8");
      expect(code, fichier).toContain("export const dynamicParams = true;");
      expect(code, fichier).toMatch(/export function generateStaticParams\(\) \{\n  return parametresJournal\(\);/);
    }
    // The page refuses what is no day, then a day the state does not publish, before it reads anything of the day.
    const page = codeDe(path.join("components", "pages", "JourDuJournal.tsx"), "PageJour");
    const refus = [
      "if (!estJour(date)) notFound();",
      "if (!joursPublies(etat.donnees).includes(date)) notFound();",
      "lecteur.fichier(",
    ].map((x) => page.indexOf(x));
    expect(refus.every((i) => i > -1)).toBe(true);
    expect(refus).toEqual([...refus].sort((a, b) => a - b));
  });

  it("come with every route of the site's files, prepared at build too, but the ones computed when asked", () => {
    const routes = fichiers("route.ts");
    expect(
      routes
        .filter((f) => ROUTES_A_LA_DEMANDE.includes(adresseDe(f)))
        .map(adresseDe)
        .sort(),
    ).toEqual([...ROUTES_A_LA_DEMANDE, ...ROUTES_A_LA_DEMANDE].sort());
    for (const fichier of routes.filter((f) => !ROUTES_A_LA_DEMANDE.includes(adresseDe(f)))) {
      expect(readFileSync(fichier, "utf8"), fichier).toContain('export const dynamic = "force-static";');
    }
  });
});
