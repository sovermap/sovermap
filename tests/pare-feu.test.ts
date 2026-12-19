import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROUTES_A_LA_DEMANDE, TOUTES_LES_FICHES } from "../lib/cache";
import { chemin as adresseDans, LANGUES } from "../lib/i18n/langue";
import {
  MOTIF_CHROME_PERIME,
  MOTIF_PAGE_D_ATTENTE,
  MOTIF_PAGES_A_LA_DEMANDE,
  REGLE_DEFI_CHROME,
  REGLE_URGENCE_PORTE,
} from "../lib/pare-feu";
import { ADRESSES_PORTE } from "../lib/porte";

// The challenge of the stale Chromes and the emergency rule (b) of Vercel's firewall: what each one catches, and their
// copies in docs/referencement.md. Vercel's operators ignore letter case: the tests do too.
const page = new RegExp(MOTIF_PAGE_D_ATTENTE, "i");
const perime = new RegExp(MOTIF_CHROME_PERIME, "i");
const aLaDemande = new RegExp(MOTIF_PAGES_A_LA_DEMANDE, "i");

describe("the rules of the firewall (lib/pare-feu.ts)", () => {
  it("(b) lets through exactly what a closed door serves, and refuses the rest", () => {
    for (const adresse of ADRESSES_PORTE) {
      const chemin = adresse.chemin.split("?")[0] ?? adresse.chemin;
      const servie = ["attente", "attente-rsc", "robots-ferme", "plan-vide", "fichier", "security-txt"].includes(
        adresse.attendu,
      );
      // The door's own 404s let through by its rule (letter case, a build file that does not exist) are let through here.
      expect(page.test(chemin), chemin).toBe(servie || adresse.laisseeParLaRegle === true);
    }
  });

  it("challenges a stale Chrome, never a current one, another browser or a robot that names its full version", () => {
    const chrome = (systeme: string, version: string) =>
      `Mozilla/5.0 (${systeme}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version} Safari/537.36`;
    expect(perime.test(chrome("Windows NT 10.0; Win64; x64", "153.0.0.0"))).toBe(true);
    expect(perime.test(chrome("Macintosh; Intel Mac OS X 10_15_7", "146.0.0.0"))).toBe(true);
    for (const agent of [
      chrome("Windows NT 10.0; Win64; x64", "160.0.0.0"),
      chrome("X11; Linux x86_64", "153.0.7339.207"),
      "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    ]) {
      expect(perime.test(agent), agent).toBe(false);
    }
  });

  it("covers every record page and every route computed when asked, so a new one cannot escape the challenge", () => {
    for (const langue of LANGUES) {
      for (const source of [...TOUTES_LES_FICHES, ...ROUTES_A_LA_DEMANDE]) {
        const adresse = adresseDans(langue, source).replace(/:[a-z]+$/, "exemple");
        expect(aLaDemande.test(adresse), adresse).toBe(true);
      }
    }
  });

  it("challenges only the pages computed on their first visit, in both languages", () => {
    for (const chemin of [
      "/radiographie/service-public.gouv.fr",
      "/en/radiographie/service-public.gouv.fr",
      "/communes/75056",
      "/en/societes/ovh",
      "/departements/69",
      "/regions/84",
      "/groupements/200046977",
      "/ministeres/comparer/aller",
      "/en/ministeres/comparer/aller",
    ]) {
      expect(aLaDemande.test(chemin), chemin).toBe(true);
    }
    for (const chemin of [
      "/",
      "/en",
      "/radiographie",
      "/communes",
      "/ministeres/interieur",
      "/ministeres/comparer",
      "/ministeres/comparer/interieur/justice",
      "/en/ministeres/comparer/interieur/justice",
      "/pays/france",
      "/donnees",
    ]) {
      expect(aLaDemande.test(chemin), chemin).toBe(false);
    }
  });

  it("keeps their copies in docs/referencement.md equal to the code's", () => {
    const doc = readFileSync("docs/referencement.md", "utf8");
    const blocs = [...doc.matchAll(/```json\n(\{"name":"(?:Defi|Urgence)[\s\S]*?)\n```/g)].map((m) =>
      JSON.parse(m[1] ?? "{}"),
    );
    expect(blocs).toEqual([REGLE_DEFI_CHROME, REGLE_URGENCE_PORTE]);
  });
});
