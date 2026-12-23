// The two files the site draws its map of the territories from, made from the base map (lib/carte/fond-de-carte.json):
// the frames (which territories, where: read by the server and by the browser alike) and the outlines (their paths, in
// the relative form of SVG: half the weight for the very same points, read only where the map is drawn). And the map that
// the globe takes, made from lib/carte/monde.json: the same points, each said from the one before.
import type { CarteEcrite } from "@/components/globe/geo";
import type { Silhouette } from "./silhouette-metropole";

export type Fond = {
  departements: readonly { code: string; region: string; d: string }[];
  encarts: readonly { code: string; x: number; y: number; largeur: number; hauteur: number }[];
  frontieresRegions: string;
};

/** A box of the base map's plane: x, y, width, height. */
type Boite = readonly [number, number, number, number];

export type Cadres = {
  source: string;
  /** Each département in the order it is drawn: its code, its région's, its box (an overseas one: its inset's). */
  departements: [code: string, region: string, ...boite: Boite][];
  /** The metropole's outline, for its medallion: its box. */
  silhouette: Boite;
};

export type Contours = {
  source: string;
  departements: Record<string, string>;
  frontieres: string;
  silhouette: string;
};

type Commande = { type: "M"; points: [number, number][] } | { type: "Z" };

/** The commands of a path of the base map: « M » followed by its points, and « Z ». Anything else stops the script. */
export function commandesDe(d: string): Commande[] {
  return (d.match(/[A-Za-z][^A-Za-z]*/g) ?? []).map((morceau): Commande => {
    if (morceau.trim() === "Z") return { type: "Z" };
    const nombres = morceau
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (morceau[0] !== "M" || nombres.length % 2 !== 0 || nombres.some((n) => !Number.isInteger(n))) {
      throw new Error(`contour inattendu : « ${morceau.slice(0, 40)} »`);
    }
    return {
      type: "M",
      points: Array.from({ length: nombres.length / 2 }, (_, i) => [
        nombres[2 * i] as number,
        nombres[2 * i + 1] as number,
      ]),
    };
  });
}

/** The same path with each point said from the one before (« m », « z »): the same whole numbers once added up. */
export function enRelatif(d: string): string {
  let [x, y] = [0, 0];
  let depart: [number, number] = [0, 0];
  let sortie = "";
  for (const c of commandesDe(d)) {
    if (c.type === "Z") {
      sortie += "z";
      [x, y] = depart;
      continue;
    }
    sortie += "m";
    c.points.forEach(([px, py], i) => {
      const [dx, dy] = [px - x, py - y];
      // A minus sign separates two numbers as well as a space.
      sortie += `${i === 0 || dx < 0 ? "" : " "}${dx}${dy < 0 ? "" : " "}${dy}`;
      [x, y] = [px, py];
      if (i === 0) depart = [px, py];
    });
  }
  return sortie;
}

/** The box of some outlines of the base map, from their points: null when there is none. */
export function boiteDeChemins(chemins: readonly string[]): Boite | null {
  const points = chemins.flatMap((d) => commandesDe(d).flatMap((c) => (c.type === "M" ? c.points : [])));
  if (points.length === 0) return null;
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const borne = (f: (a: number, b: number) => number, valeurs: number[]) => valeurs.reduce((a, b) => f(a, b));
  const [x, y] = [borne(Math.min, xs), borne(Math.min, ys)];
  return [x, y, borne(Math.max, xs) - x, borne(Math.max, ys) - y];
}

const SOURCE = "fait par scripts/contours.ts à partir de lib/carte/fond-de-carte.json : ne pas changer à la main";

export function contoursDuFond(fond: Fond, silhouette: Silhouette): { cadres: Cadres; contours: Contours } {
  const departements = fond.departements.map(({ code, region, d }): Cadres["departements"][number] => {
    const encart = fond.encarts.find((e) => e.code === code);
    const boite =
      encart === undefined ? boiteDeChemins([d]) : ([encart.x, encart.y, encart.largeur, encart.hauteur] as const);
    if (boite === null) throw new Error(`${code} : aucun contour`);
    return [code, region, ...boite];
  });
  // The medallions follow the order of the insets, which is that of the shapes: one list says both.
  const encarts = departements.flatMap(([code]) => (fond.encarts.some((e) => e.code === code) ? [code] : []));
  if (encarts.join() !== fond.encarts.map((e) => e.code).join()) throw new Error("encarts dans un autre ordre");
  return {
    cadres: {
      source: SOURCE,
      departements,
      silhouette: [silhouette.x, silhouette.y, silhouette.largeur, silhouette.hauteur],
    },
    contours: {
      source: SOURCE,
      departements: Object.fromEntries(fond.departements.map((x) => [x.code, enRelatif(x.d)])),
      frontieres: enRelatif(fond.frontieresRegions),
      silhouette: enRelatif(silhouette.d),
    },
  };
}

/** The map of the world as it is kept (Natural Earth): its lines as [longitude, latitude, …], in tenths of a degree. */
export type MondeEcrit = {
  source: string;
  pays: { c: string; p: number[][] }[];
  cotes: number[][];
  frontieres: number[][];
};

/** Some lines as one path: « M », the first point of the line, « l », then each point as a step from the one before. */
function lignesEnPas(lignes: readonly (readonly number[])[], fin: "" | "z" = ""): string {
  return lignes
    .map((ligne) => {
      let [x, y] = [0, 0];
      let sortie = "M";
      for (let i = 0; i < ligne.length; i += 2) {
        const [px, py] = [(ligne[i] ?? NaN) * 10, (ligne[i + 1] ?? NaN) * 10].map(Math.round) as [number, number];
        if (px / 10 !== ligne[i] || py / 10 !== ligne[i + 1])
          throw new Error(`point inattendu : ${ligne[i]} ${ligne[i + 1]}`);
        const [dx, dy] = [px - x, py - y];
        sortie += `${i <= 2 || dx < 0 ? "" : " "}${dx}${dy < 0 ? "" : " "}${dy}${i === 0 ? "l" : ""}`;
        [x, y] = [px, py];
      }
      return sortie + fin;
    })
    .join("");
}

/** The map that the globe takes (public/globe/carte.json), read back by lireCarte (components/globe/geo.ts). */
export function carteDuGlobe(monde: MondeEcrit): CarteEcrite {
  // The specks have a place but no ring: nothing to draw, nothing to point at.
  const pays = monde.pays.flatMap(({ c, p }): CarteEcrite["pays"] =>
    p.length === 0 ? [] : [[c, lignesEnPas(p, "z")]],
  );
  return { source: monde.source, pays, cotes: lignesEnPas(monde.cotes), frontieres: lignesEnPas(monde.frontieres) };
}
