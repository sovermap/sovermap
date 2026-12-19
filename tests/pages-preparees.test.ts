// Which pages are prepared at build: every one except the views of lib/cache.ts (the Expert view of a Radiographie,
// the views and pages of a company's list), which the routing sends an address to when its query carries their key
// (lib/vues.ts). A prepared page costs no computation per visit: it reads no query and waits for no request; each
// record page (a domain, a company, a région, a département, a commune, a group of communes) is prepared once for
// each value of the day's indexes. A page's code is its component's (components/pages/), which both its routes render.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { A_LA_DEMANDE, FICHES_PREPAREES, ROUTES_A_LA_DEMANDE } from "@/lib/cache";
import { adresseDe, codeDeLaPage, codeDesMetadonnees, fichiers, pageDeLaRoute } from "./pages-du-site";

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

  it("read no query and wait for no request, neither in the page nor in its metadata", () => {
    for (const fichier of preparees()) {
      expect(codeDeLaPage(fichier), fichier).not.toMatch(A_CHAQUE_VISITE);
      expect(codeDesMetadonnees(fichier), fichier).not.toMatch(A_CHAQUE_VISITE);
    }
  });

  it("include every record page, in both languages, each prepared for every value of the day's indexes", () => {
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

  it("read no query in the module of any record page: the views that do are in their own modules", () => {
    for (const fiche of FICHES_PREPAREES) {
      for (const fichier of preparees().filter((f) => adresseDe(f) === fiche)) {
        const porteur = pageDeLaRoute(fichier)?.module;
        expect(porteur, fichier).toBeDefined();
        expect(readFileSync(porteur ?? "", "utf8"), porteur).not.toMatch(A_CHAQUE_VISITE);
      }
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
    const aValeur = preparees().filter((f) => adresseDe(f).includes(":"));
    expect(aValeur.length).toBeGreaterThanOrEqual(6);
    for (const fichier of aValeur) {
      const code = readFileSync(fichier, "utf8");
      expect(code, fichier).toContain("export const dynamicParams = false;");
      expect(code, fichier).toContain("export function generateStaticParams()");
    }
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
