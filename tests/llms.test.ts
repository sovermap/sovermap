// Tests of /llms.txt (brief of chantier 3, E.4, and of chantier 4, G.4): one sentence while indexing is closed; then what
// Sovermap is, the day's headline figure when the route read it, the day's whole files, the pages that answer and the
// English entry points; never the legal notices, which name the publisher; and a route that reads the figure from the
// data, never from the text.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { llmsTxt } from "@/lib/llms";
import { PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";

const ORIGINE = "https://sovermap.example";
const jour = {
  jour: "04/12/2026",
  domaines: "1 435",
  auMoins: "10,7 %",
  probable: "6,3 %",
  nonDetermine: "22,0 %",
  reference: "Sovermap, état publié du 2026-12-04, https://sovermap.com/donnees, Licence Ouverte 2.0.",
};

describe("llms.txt", () => {
  it("is one sentence while indexing is closed, whatever the day's figures", () => {
    const ferme = llmsTxt(ORIGINE, false, jour);
    expect(ferme.trim().split("\n")).toHaveLength(3);
    expect(ferme).not.toContain("10,7");
    expect(ferme).not.toContain(ORIGINE);
  });

  it("gives, once indexing is open, the summary, the day's files, the pages that answer and the method", () => {
    const ouvert = llmsTxt(ORIGINE, true);
    expect(ouvert.startsWith("# Sovermap\n")).toBe(true);
    expect(ouvert).toContain("/releases/download/donnees-courant/sovermap-domains.csv");
    for (const chemin of [
      "/questions-frequentes",
      "/citer",
      "/ministeres",
      "/societes",
      "/territoires",
      "/methode",
      "/sources",
      "/donnees",
      "/en/questions-frequentes",
      "/en/citer",
    ]) {
      expect(ouvert, chemin).toContain(`](${ORIGINE}${chemin})`);
    }
    expect(ouvert).toContain("](https://sovermap.example/)");
    // Without the day's figure (data unreadable), no figure at all: nothing is invented.
    expect(ouvert).not.toMatch(/[0-9],[0-9] ?%|au moins [0-9]/i);
    expect(ouvert).not.toContain("Le chiffre du jour");
  });

  it("gives the day's headline figure and the reference to cite when the route read them", () => {
    const ouvert = llmsTxt(ORIGINE, true, jour);
    expect(ouvert).toContain("## Le chiffre du jour");
    expect(ouvert).toContain("Le 04/12/2026");
    expect(ouvert).toContain("au moins 10,7 % des 1 435");
    expect(ouvert).toContain("6,3 % de plus");
    expect(ouvert).toContain("22,0 %");
    expect(ouvert).toContain("jamais l’emplacement des serveurs");
    expect(ouvert).toContain(`À citer : ${jour.reference}`);
    // The figure comes before the files, so a short reading finds it.
    expect(ouvert.indexOf("## Le chiffre du jour")).toBeLessThan(ouvert.indexOf("## Les fichiers du jour"));
    expect(llmsTxt(ORIGINE, true, { ...jour, reference: null })).not.toContain("À citer");
  });

  it("has an English summary and English entry points, for an assistant asked in English", () => {
    const ouvert = llmsTxt(ORIGINE, true);
    expect(ouvert).toContain("## English");
    expect(ouvert).toContain("Who hosts the French State?");
  });

  it("never names the legal notices, which name the publisher (the owner's point 05)", () => {
    const ouvert = llmsTxt(ORIGINE, true, jour);
    expect(ouvert).not.toContain("mentions-legales");
    expect(ouvert).not.toMatch(/mentions légales|legal notice/i);
    for (const page of PAGES_DE_TEXTE.filter((p) => p.horsIndex === true)) expect(ouvert).not.toContain(page.chemin);
  });

  it("has a route that reads the figure from the data, shares it an hour and never keeps a file without it", () => {
    const route = readFileSync("app/llms.txt/route.ts", "utf8");
    expect(route).toContain("reponsesDe(");
    expect(route).toContain("CACHE_PLANS");
    expect(route).toContain('"Cache-Control": "no-store"');
    expect(route).toContain("requetePropre(requete)");
    expect(route).not.toContain("force-static");
  });
});
