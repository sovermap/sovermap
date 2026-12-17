// Which pages are prepared at build (chantier 7, B.1): every one except those of lib/cache.ts (the many domains,
// communes, groups, companies, territories and « Comparer »). A prepared page costs no computation per visit: it reads
// no query and waits for no request. A page's code is its component's (components/pages/), which both its routes render.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { A_LA_DEMANDE, ROUTES_A_LA_DEMANDE } from "@/lib/cache";
import { adresseDe, codeDeLaPage, codeDesMetadonnees, fichiers } from "./pages-du-site";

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
