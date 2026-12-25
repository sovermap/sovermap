// The State's sites that the engines are offered and that no ministry or institution leads to (lib/donnees/sans-lien.ts), on the map of
// the site in French: worked out from the day's indexes, never written by hand.
import { describe, expect, it } from "vitest";
import { quiRepondent, radiographiesSansLien } from "@/lib/donnees/sans-lien";
import { SITES_CHERCHES } from "@/lib/donnees/sites-cherches";
import { planDuSite } from "@/lib/i18n/fr-textes";
import { liensDe, planAvec } from "@/lib/textes";
import type { EnregistrementNom } from "@/pipeline/publication";

const [a = "", b = "", c = ""] = SITES_CHERCHES;
const jour = (domaine: string, etat = true) => ({ domaine, etat, date: null });

describe("the Radiographies that no other page leads to", () => {
  it("are those offered to the engines that no ministry or institution leads to, in order", () => {
    expect(radiographiesSansLien([jour(c), jour(a), jour(b)], new Set([b]))).toEqual([a, c]);
  });

  it("leave out a site that the index does not keep: not looked for, or not the State's", () => {
    expect(radiographiesSansLien([jour("jamais-cherche.example"), jour(a, false)], new Set())).toEqual([]);
  });

  it("leave out a name in another alphabet, and a site that does not answer that day or that has no record", () => {
    const illisible = SITES_CHERCHES.find((d) => d.includes("xn--"));
    expect(illisible).toBeDefined();
    expect(radiographiesSansLien([jour(illisible ?? ""), jour(a)], new Set())).toEqual([a]);
    const web = (etat: string) => ({ etat }) as unknown as EnregistrementNom;
    expect(
      quiRepondent([
        { domaine: a, web: web("ok") },
        { domaine: b, web: web("nodata") },
        { domaine: c, web: null },
      ]),
    ).toEqual([a]);
  });

  it("are linked on the map of the site, without a section more; without any, the map is unchanged", () => {
    const page = planAvec(planDuSite, [a, c], "Autres :");
    expect(liensDe(page)).toEqual(
      expect.arrayContaining([...liensDe(planDuSite), `/radiographie/${a}`, `/radiographie/${c}`]),
    );
    expect(page.sections.map((s) => s.titre)).toEqual(planDuSite.sections.map((s) => s.titre));
    expect(planAvec(planDuSite, [], "Autres :")).toBe(planDuSite);
  });
});
