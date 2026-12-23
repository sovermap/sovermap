// The map's reliability: the wheel never traps the page, the batches that read the
// département files spare the source and survive a failure, a map without its shares stays drawn, plain, with its counts.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { CommentLire } from "@/components/territoires/CommentLire";
import { Legende } from "@/components/territoires/Legende";
import { molettePourLaPage, ZOOM_MAX } from "@/components/territoires/vue-carte";
import { lignesDeCarte, territoiresDeCarte } from "@/lib/donnees/carte-territoires";
import { enLots } from "@/lib/donnees/lots";
import { lireIndexTerritoires } from "@/lib/donnees/territoires";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { cacheCommunes } from "@/lib/territoires-recherche";

// The router is not mounted in a test: the map is drawn with plain links and a router that goes nowhere.
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: unknown }) =>
    createElement("a", { href }, children as string),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

describe("the wheel over the map", () => {
  it("is left to the page when it cannot zoom the map further, or is not a vertical turn", () => {
    // The whole map is in view and the wheel goes down: the page scrolls.
    expect(molettePourLaPage(0, 120, 1)).toBe(true);
    expect(molettePourLaPage(0, 120, 1.0005)).toBe(true);
    // The map at its nearest and the wheel goes up: the page scrolls back up.
    expect(molettePourLaPage(0, -120, ZOOM_MAX)).toBe(true);
    expect(molettePourLaPage(0, -120, ZOOM_MAX - 0.0005)).toBe(true);
    // A horizontal turn, or none: never the map's.
    expect(molettePourLaPage(240, 40, 3)).toBe(true);
    expect(molettePourLaPage(-240, -40, 3)).toBe(true);
    expect(molettePourLaPage(0, 0, 3)).toBe(true);
  });

  it("zooms the map when it can: up from the whole map, either way in between", () => {
    expect(molettePourLaPage(0, -120, 1)).toBe(false);
    expect(molettePourLaPage(0, 120, 2)).toBe(false);
    expect(molettePourLaPage(0, -120, 2)).toBe(false);
    expect(molettePourLaPage(0, 120, ZOOM_MAX)).toBe(false);
    expect(molettePourLaPage(10, 120, 2)).toBe(false);
  });
});

describe("the batches that read the département files", () => {
  const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it("never run more than the given number at once, and keep the items' order", async () => {
    let enCours = 0;
    let max = 0;
    const items = Array.from({ length: 30 }, (_, i) => i);
    const lus = await enLots(items, 4, async (i) => {
      enCours += 1;
      max = Math.max(max, enCours);
      await attendre(2);
      enCours -= 1;
      return i * 2;
    });
    expect(max).toBeLessThanOrEqual(4);
    expect(max).toBeGreaterThan(1);
    expect(lus.map((r) => (r.status === "fulfilled" ? r.value : null))).toEqual(items.map((i) => i * 2));
  });

  it("keep a failure in its place and finish the others", async () => {
    const lus = await enLots(["a", "b", "c"], 2, async (x) => {
      if (x === "b") throw new Error("illisible");
      return x.toUpperCase();
    });
    expect(lus.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(lus[2]).toEqual({ status: "fulfilled", value: "C" });
    expect(await enLots([], 8, async () => 1)).toEqual([]);
  });

  it("let the communes' index be kept 6 hours when whole, 5 minutes when départements were left out", () => {
    expect(cacheCommunes(0)).toContain("s-maxage=21600");
    expect(cacheCommunes(3)).toContain("s-maxage=300");
    expect(cacheCommunes(3)).not.toContain("21600");
  });
});

describe("the map while the index does not carry the shares yet", () => {
  const index = lireIndexTerritoires({
    regions: { "53": { nom: "Bretagne", domaines: 25, conseil: [] } },
    departements: {
      "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 24, conseil: [] },
      "56": { nom: "Morbihan", region: "53", domaines: 1, conseil: [] },
    },
  });

  it("gives each territory its number of domains and no class of the scale", () => {
    expect(partsDe(index!)).toBeNull();
    const { regions, departements } = territoiresDeCarte(lignesDeCarte(index!, null));
    expect(regions.map((r) => [r.code, r.total, r.classe])).toEqual([["53", 25, "aucune"]]);
    expect(departements.map((d) => [d.code, d.total, d.classe])).toEqual([
      ["35", 24, "aucune"],
      ["56", 1, "aucune"],
    ]);
  });

  it("draws the map plain, says the share is coming, and never claims how to read a colour that is not there", async () => {
    // The server waits for the outlines: the map is whole in the HTML it writes.
    const { prelude } = await prerender(createElement(CarteDescente, { langue: "fr", index: index!, parts: null }));
    const carte = await new Response(prelude).text();
    expect(carte.match(/<path[^>]* d="m[^"]+"[^>]* id="t-/g)).toHaveLength(101);
    expect(carte).toContain('id="t-35"');
    expect(carte).toContain('data-cr="aucune"');
    expect(carte).not.toMatch(/data-cr="[0-4]"/);
    expect(carte).toContain("Bretagne");
    expect(carte).toContain("25");
    const legende = renderToStaticMarkup(createElement(Legende, { langue: "fr", sansPart: true }));
    expect(legende).toContain("arrive avec le prochain jour publié");
    expect(legende).not.toContain("legende-classes");
    const lire = renderToStaticMarkup(createElement(CommentLire, { langue: "en", sansPart: true }));
    expect(lire).not.toContain("minimum");
    expect(lire).toContain("keyboard");
  });
});
