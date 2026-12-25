// The lines of the map as the globe draws them: its shores (whole rings), the European Union, its borders (those of Europe
// apart: they are closer together, and lighter). Read once by the server for the still image, once by the live scene.

/** The members of the European Union, as the map names them (AX: the Åland Islands, Finnish; MF: Saint Martin,
 *  French). */
const UNION = new Set(
  "AT AX BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MF MT NL PL PT RO SE SI SK".split(" "),
);
export const dansLUnion = (code: string) => UNION.has(code);

/** Lines of [longitude, latitude, …], in degrees. */
export type Lignes = readonly (readonly number[])[];
export type Terres = { rivages: Lignes; union: Lignes; frontieres: Lignes; europe: Lignes };

type Etendue = [ouest: number, est: number, sud: number, nord: number];
function etendue(l: readonly number[]): Etendue {
  const e: Etendue = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i + 1 < l.length; i += 2) {
    const [x, y] = [l[i]!, l[i + 1]!];
    e[0] = Math.min(e[0], x);
    e[1] = Math.max(e[1], x);
    e[2] = Math.min(e[2], y);
    e[3] = Math.max(e[3], y);
  }
  return e;
}
const enEurope = (l: readonly number[]) => {
  const [o, e, s, n] = etendue(l);
  return o >= -11 && e <= 32 && s >= 35 && n <= 71;
};
const taille = (l: readonly number[]) => {
  const [o, e, s, n] = etendue(l);
  return Math.hypot((e - o) * Math.cos((s * Math.PI) / 180), n - s);
};
/** Outside Europe, an island of less than two degrees is a scribble at this scale: it is not drawn. */
const utile = (l: readonly number[]) => taille(l) > (enEurope(l) ? 0.5 : 2);

/** The pieces of coast (the map cuts them at each border) sewn end to end, in their own sense: the land on the right. */
export function recoudre(morceaux: Lignes): number[][] {
  const pris = morceaux.map(() => false);
  const anneaux: number[][] = [];
  for (let depart = morceaux.length - 1; depart >= 0; depart -= 1) {
    if (pris[depart]) continue;
    pris[depart] = true;
    const a = [...morceaux[depart]!];
    for (;;) {
      // Hundreds of pieces, each looked at for every join, while the page starts: squares, and no function.
      const [x, y] = [a.at(-2)!, a.at(-1)!];
      let meilleur = -1;
      let dmin = (a[0]! - x) ** 2 + (a[1]! - y) ** 2;
      for (let i = 0; i < morceaux.length && dmin > 0; i += 1) {
        if (pris[i]) continue;
        const d = (morceaux[i]![0]! - x) ** 2 + (morceaux[i]![1]! - y) ** 2;
        if (d < dmin) [meilleur, dmin] = [i, d];
      }
      if (meilleur < 0 || dmin > 1.2 ** 2) break;
      pris[meilleur] = true;
      a.push(...morceaux[meilleur]!.slice(dmin < 0.01 ** 2 ? 2 : 0));
    }
    // Closed: its first point again at the end.
    if (Math.hypot(a[0]! - a.at(-2)!, a[1]! - a.at(-1)!) > 0.01) a.push(a[0]!, a[1]!);
    anneaux.push(a);
  }
  return anneaux;
}

export function terresDe(carte: {
  pays: readonly (readonly [code: string, anneaux: Lignes])[];
  cotes: Lignes;
  frontieres: Lignes;
}): Terres {
  return {
    rivages: recoudre(carte.cotes).filter(utile),
    union: carte.pays.flatMap(([code, anneaux]) => (dansLUnion(code) ? anneaux : [])).filter(utile),
    frontieres: carte.frontieres.filter((l) => !enEurope(l)),
    europe: carte.frontieres.filter(enEurope),
  };
}
