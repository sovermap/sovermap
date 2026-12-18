// The outline of metropolitan France that the map's first medallion draws: the base map's départements, joined and simplified.
// The committed file must be the one the script makes from the base map, so that a change of the base map is not forgotten.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fond from "@/lib/carte/fond-de-carte.json";
import silhouetteEcrite from "@/lib/carte/silhouette-metropole.json";
import { silhouetteMetropole } from "../scripts/lib/silhouette-metropole";

describe("la silhouette de la France métropolitaine", () => {
  const calculee = silhouetteMetropole(fond);

  it("est celle que le script écrit à partir du fond de carte", () => {
    expect(silhouetteEcrite).toEqual(calculee);
    const fichier = readFileSync("lib/carte/silhouette-metropole.json", "utf8");
    expect(JSON.parse(fichier)).toEqual(calculee);
  });

  it("garde le continent, la Corse et leurs îles, sans trou ni département d'outre-mer", () => {
    const anneaux = calculee.d.split("M").slice(1);
    // The mainland, Corsica, and the islands big enough to be seen.
    expect(anneaux.length).toBeGreaterThanOrEqual(2);
    expect(anneaux.length).toBeLessThan(25);
    expect(calculee.d.length).toBeLessThan(8_000);
  });

  it("tient dans sa boîte, et sa boîte est à peu près carrée", () => {
    const nombres = [...calculee.d.matchAll(/-?\d+/g)].map((x) => Number(x[0]));
    const xs = nombres.filter((_, i) => i % 2 === 0);
    const ys = nombres.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(calculee.x);
    expect(Math.max(...xs)).toBeLessThanOrEqual(calculee.x + calculee.largeur);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(calculee.y);
    expect(Math.max(...ys)).toBeLessThanOrEqual(calculee.y + calculee.hauteur);
    expect(calculee.largeur / calculee.hauteur).toBeGreaterThan(0.8);
    expect(calculee.largeur / calculee.hauteur).toBeLessThan(1.25);
  });
});
