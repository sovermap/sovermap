// The two files that the site draws its map from (lib/carte/cadres.json and contours.json) are the ones that the script makes
// from the base map, and hold the same points: a change of the base map is not forgotten, and nothing moves by a unit. So is
// the globe's (public/globe/carte.json), made from lib/carte/monde.json.
import { describe, expect, it } from "vitest";
import cadresEcrits from "@/lib/carte/cadres.json";
import contoursEcrits from "@/lib/carte/contours.json";
import fond from "@/lib/carte/fond-de-carte.json";
import monde from "@/lib/carte/monde.json";
import silhouette from "@/lib/carte/silhouette-metropole.json";
import { CADRES, estOutreMer } from "@/lib/donnees/carte-territoires";
import carteEcrite from "@/public/globe/carte.json";
import { lignesDe, lireCarte } from "../components/globe/geo";
import { boiteDeChemins, carteDuGlobe, commandesDe, contoursDuFond, enRelatif } from "../scripts/lib/contours";

/** The points of a relative path, added up one by one, as a browser reads them. */
function pointsDuRelatif(d: string): string {
  let [x, y] = [0, 0];
  let depart = [0, 0] as [number, number];
  let sortie = "";
  for (const morceau of d.match(/[mz][^mz]*/g) ?? []) {
    if (morceau === "z") {
      sortie += "Z";
      [x, y] = depart;
      continue;
    }
    const nombres = (morceau.slice(1).match(/-?\d+/g) ?? []).map(Number);
    const points: string[] = [];
    for (let i = 0; i < nombres.length; i += 2) {
      [x, y] = [x + (nombres[i] ?? 0), y + (nombres[i + 1] ?? 0)];
      if (i === 0) depart = [x, y];
      points.push(`${x} ${y}`);
    }
    sortie += `M${points.join(" ")}`;
  }
  return sortie;
}
/** The points of a path of the base map, in the same writing. */
const pointsDeLAbsolu = (d: string) =>
  commandesDe(d)
    .map((c) => (c.type === "Z" ? "Z" : `M${c.points.map((p) => p.join(" ")).join(" ")}`))
    .join("");

describe("les contours de la carte", () => {
  it("sont ceux que le script écrit à partir du fond de carte", () => {
    const { cadres, contours } = contoursDuFond(fond, silhouette);
    expect(cadresEcrits).toEqual(cadres);
    expect(contoursEcrits).toEqual(contours);
  });

  it("gardent chaque point du fond de l'IGN, à l'unité près", () => {
    const relatifs: Readonly<Record<string, string>> = contoursEcrits.departements;
    expect(Object.keys(relatifs)).toHaveLength(fond.departements.length);
    for (const { code, d } of fond.departements) {
      expect(pointsDuRelatif(relatifs[code] ?? ""), code).toBe(pointsDeLAbsolu(d));
    }
    expect(pointsDuRelatif(contoursEcrits.frontieres)).toBe(pointsDeLAbsolu(fond.frontieresRegions));
    expect(pointsDuRelatif(contoursEcrits.silhouette)).toBe(pointsDeLAbsolu(silhouette.d));
  });

  it("donnent à chaque département sa boîte, et à chaque outre-mer celle de son médaillon", () => {
    expect(CADRES.map((c) => c.code)).toEqual(fond.departements.map((d) => d.code));
    const encarts = CADRES.filter((c) => estOutreMer(c.code));
    expect(encarts.map((c) => c.code)).toEqual(fond.encarts.map((e) => e.code));
    encarts.forEach((c, i) => {
      const e = fond.encarts[i];
      expect(c.boite).toEqual([e?.x, e?.y, e?.largeur, e?.hauteur]);
    });
  });

  it("lisent les points d'un contour, et refusent ce qu'ils ne connaissent pas", () => {
    expect(enRelatif("M10 20 30 5ZM-4 8 12 40Z")).toBe("m10 20 20-15zm-14-12 16 32z");
    expect(boiteDeChemins(["M10 20 30 5Z", "M-4 8 12 40Z"])).toEqual([-4, 5, 34, 35]);
    expect(boiteDeChemins([])).toBeNull();
    expect(() => enRelatif("M10 20C1 2 3 4 5 6")).toThrow("contour inattendu");
    expect(() => enRelatif("M10.5 20")).toThrow("contour inattendu");
  });
});

describe("la carte du globe", () => {
  it("est celle que le script écrit à partir de la carte gardée", () => {
    expect(carteEcrite).toEqual(carteDuGlobe(monde));
  });

  it("rend, une fois lue, chaque point de la carte gardée, tel quel", () => {
    // A few points of the kept map are written « -0 »: the same place as 0.
    const tels = (lignes: number[][]) => lignes.map((ligne) => ligne.map((n) => n + 0));
    const lue = lireCarte(carteEcrite);
    // A speck without a ring has nothing to draw.
    expect(lue?.pays.map(([c, anneaux]) => ({ c, p: lignesDe(anneaux) }))).toEqual(
      monde.pays.flatMap(({ c, p }) => (p.length === 0 ? [] : [{ c, p: tels(p) }])),
    );
    expect(lignesDe(lue?.cotes ?? "")).toEqual(tels(monde.cotes));
    expect(lignesDe(lue?.frontieres ?? "")).toEqual(tels(monde.frontieres));
  });
});
