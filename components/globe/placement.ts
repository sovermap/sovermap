// Placement of the labels of a scene (the globe, a map): pure geometry, no DOM, so that it is measured and tested.
//
// A label is a small plate with a solid ground: it stays readable over the page as over the globe. It stands beside its
// point (a short gap, no line); when that spot is taken, it goes farther and a thin leader line joins it to its point.
// Never two plates overlap, never a plate covers a point, a leader line never crosses another one nor a plate, and a
// plate looks for a spot off the threads. Once placed, it keeps the way it was placed (its direction and its distance)
// while it covers neither a plate nor a point: a thread that comes under it is no reason to move (the globe swings by
// itself at rest, and nothing jumps by itself). The labels follow their points and change place only when something
// comes in their way.

export type Point = { x: number; y: number };
export type Segment = { x1: number; y1: number; x2: number; y2: number };
/** A visible point and the size of its plate; `ancres` come in order of priority. */
/** A point to name: `sansLigne` keeps its plate against the point, never at the end of a leader line (the plate is left out instead). */
export type Ancre = { code: string; x: number; y: number; l: number; h: number; sansLigne?: boolean };
/** Where a plate goes (top-left corner), its leader line (null when the plate touches its point) and which candidate it is. */
export type Place = { code: string; x: number; y: number; l: number; h: number; ligne: Segment | null; essai: number };
/** What is kept from one frame to the next: the candidate of each plate. */
export type Memoire = Map<string, number>;

export const nouvelleMemoire = (): Memoire => new Map();

type Boite = { x: number; y: number; l: number; h: number };
/** The eight directions, from the point: east, north-east, south-east, north, south, north-west, west, south-west. */
const DIRECTIONS = [
  [1, 0],
  [1, -1],
  [1, 1],
  [0, -1],
  [0, 1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
] as const;
/** The gaps between a point and its plate: the first touches it (no line), the others carry a leader line. */
const ECARTS = [9, 30, 54, 82, 114, 150] as const;
/**
 * The room (px) a spot needs: between two plates, to another point, between a plate and a leader line, from a line to a
 * point, then to the frame (sides, top, bottom). A new spot asks for more than it takes to keep one already held: a
 * plate leaves it when it covers another plate or a point, or would pass the frame (the buttons sit just under it),
 * never for a line that brushes it or a point passing by.
 */
type Marges = readonly [plaque: number, point: number, trait: number, passe: number, cote: number, haut: number, bas: number];
const GARDEE: Marges = [1, 2, -3, 0, 0, 0, 0];

const orient = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
/** Two segments cross (touching at an end does not count). */
export function seCroisent(s: Segment, t: Segment): boolean {
  return (
    orient(s.x1, s.y1, s.x2, s.y2, t.x1, t.y1) * orient(s.x1, s.y1, s.x2, s.y2, t.x2, t.y2) < 0 &&
    orient(t.x1, t.y1, t.x2, t.y2, s.x1, s.y1) * orient(t.x1, t.y1, t.x2, t.y2, s.x2, s.y2) < 0
  );
}
/** A segment touches a box (enlarged by a margin): an end inside, or a crossing of one of its sides. */
export function toucheBoite(x1: number, y1: number, x2: number, y2: number, b: Boite, m: number): boolean {
  const g = b.x - m;
  const d = b.x + b.l + m;
  const h = b.y - m;
  const bas = b.y + b.h + m;
  if (Math.max(x1, x2) <= g || Math.min(x1, x2) >= d || Math.max(y1, y2) <= h || Math.min(y1, y2) >= bas) return false;
  if ((x1 > g && x1 < d && y1 > h && y1 < bas) || (x2 > g && x2 < d && y2 > h && y2 < bas)) return true;
  const c = (ax: number, ay: number, bx: number, by: number) => seCroisent({ x1, y1, x2, y2 }, { x1: ax, y1: ay, x2: bx, y2: by });
  return c(g, h, d, h) || c(d, h, d, bas) || c(d, bas, g, bas) || c(g, bas, g, h);
}
const chevauchent = (a: Boite, b: Boite, m: number) => a.x < b.x + b.l + m && b.x < a.x + a.l + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const contient = (p: Point, b: Boite, m: number) => p.x > b.x - m && p.x < b.x + b.l + m && p.y > b.y - m && p.y < b.y + b.h + m;

/** The plate of a candidate: top-left corner. */
function boite(a: Ancre, k: number, ecart: number): Boite {
  const [dx, dy] = DIRECTIONS[k] ?? [1, 0];
  const e = dx !== 0 && dy !== 0 ? ecart * 0.72 : ecart;
  const x = dx > 0 ? a.x + e : dx < 0 ? a.x - e - a.l : a.x - a.l / 2;
  const y = dy > 0 ? a.y + e : dy < 0 ? a.y - e - a.h : a.y - a.h / 2;
  return { x, y, l: a.l, h: a.h };
}

/** From just outside the point to the nearest spot of the plate. */
function ligneVers(a: Ancre, b: Boite): Segment {
  const tx = Math.min(b.x + b.l, Math.max(b.x, a.x));
  const ty = Math.min(b.y + b.h, Math.max(b.y, a.y));
  const d = Math.hypot(tx - a.x, ty - a.y) || 1;
  return { x1: a.x + ((tx - a.x) / d) * 6, y1: a.y + ((ty - a.y) / d) * 6, x2: tx, y2: ty };
}

/** A plate covers a piece of a thread. */
function surUnFil(fils: readonly Point[][], b: Boite, m: number): boolean {
  for (const fil of fils)
    for (let k = 1; k < fil.length; k += 1) {
      const p = fil[k - 1];
      const q = fil[k];
      if (p && q && toucheBoite(p.x, p.y, q.x, q.y, b, m)) return true;
    }
  return false;
}

export type Cadre = { largeur: number; hauteur: number; basLibre: number; haut?: number };

/**
 * Places the plates, in the order of `ancres` (the first have the first choice of their spot). `centre` (the middle of the
 * globe or of the map) orients the preference: a plate goes first away from the centre, so that it sits on the page
 * rather than over the sphere. The first of the list (France, or the plate that has the keyboard focus) is served before
 * all; then the plates that hold a spot keep it before the others look for one: a plate that comes into view never pushes
 * away one that is read. A plate that finds no spot at all is left out (the table below the scene lists every country).
 * `fige` (the globe swings by itself): a plate that was not there does not come.
 */
export function placer(ancres: readonly Ancre[], fils: readonly Point[][], cadre: Cadre, memoire: Memoire, centre: Point, fige = false): Place[] {
  const points = ancres.map((a) => ({ x: a.x, y: a.y }));
  const posees: Place[] = [];
  const neuve: Marges = [3, 5, 2, 5, 4, cadre.haut ?? 4, cadre.basLibre];
  /** The hard rules: inside the frame, over no plate, no point, no leader line. */
  const valide = (a: Ancre, b: Boite, ligne: Segment | null, [plaque, point, trait, passe, cote, haut, bas]: Marges): boolean => {
    if (b.x < cote || b.x + b.l > cadre.largeur - cote || b.y < haut || b.y + b.h > cadre.hauteur - bas) return false;
    for (const p of posees) {
      if (chevauchent(b, p, plaque)) return false;
      if (ligne && toucheBoite(ligne.x1, ligne.y1, ligne.x2, ligne.y2, p, trait)) return false;
      if (p.ligne && toucheBoite(p.ligne.x1, p.ligne.y1, p.ligne.x2, p.ligne.y2, b, trait)) return false;
      if (ligne && p.ligne && seCroisent(ligne, p.ligne)) return false;
    }
    for (const q of points) if ((q.x !== a.x || q.y !== a.y) && contient(q, b, point)) return false;
    if (contient(a, b, 3)) return false;
    if (ligne) {
      for (const q of points) {
        if (q.x === a.x && q.y === a.y) continue;
        // A leader line passes no other point.
        const dx = ligne.x2 - ligne.x1;
        const dy = ligne.y2 - ligne.y1;
        const l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((q.x - ligne.x1) * dx + (q.y - ligne.y1) * dy) / l2));
        if (Math.hypot(q.x - (ligne.x1 + t * dx), q.y - (ligne.y1 + t * dy)) < passe) return false;
      }
    }
    return true;
  };
  const essayer = (a: Ancre, k: number, e: number, marges: Marges): Place | null => {
    const b = boite(a, k, ECARTS[e] ?? 150);
    const ligne = e === 0 ? null : ligneVers(a, b);
    return valide(a, b, ligne, marges) ? { code: a.code, ...b, ligne, essai: e * 8 + k } : null;
  };
  // A plate with no leader line tries only the spots against its point, and forgets a remembered spot at the end of one.
  const ecartsPermis = (a: Ancre) => (a.sansLigne === true ? 1 : ECARTS.length);
  const garder = (a: Ancre): Place | null => {
    const avant = memoire.get(a.code);
    return avant !== undefined && Math.floor(avant / 8) < ecartsPermis(a) ? essayer(a, avant % 8, Math.floor(avant / 8), GARDEE) : null;
  };
  /** A new spot: off the threads if there is one, over them otherwise. */
  const chercher = (a: Ancre): Place | null => {
    // The point at the very centre (France, at rest) has no outward side: it is taken as east, never left to the last
    // digit of a rounding, which would send its plate to the other side from one drawing to the next.
    const dx = a.x - centre.x;
    const dy = a.y - centre.y;
    const sortant = Math.hypot(dx, dy) < 1 ? 0 : Math.atan2(dy, dx);
    // The directions by closeness to « away from the centre »: the plate goes outward first.
    const rang = DIRECTIONS.map((d, k) => {
      let delta = Math.abs(Math.atan2(d[1], d[0]) - sortant);
      if (delta > Math.PI) delta = 2 * Math.PI - delta;
      return { k, delta };
    }).sort((p, q) => p.delta - q.delta);
    for (const souple of [false, true])
      for (let e = 0; e < ecartsPermis(a); e += 1)
        for (const { k } of rang) {
          const p = essayer(a, k, e, neuve);
          if (p && (souple || !surUnFil(fils, p, 3))) return p;
        }
    return null;
  };
  const retenir = (p: Place) => {
    posees.push(p);
    memoire.set(p.code, p.essai);
  };
  const attente: Ancre[] = [];
  for (const a of ancres) {
    const p = garder(a) ?? (a === ancres[0] ? chercher(a) : null);
    if (p) retenir(p);
    else attente.push(a);
  }
  for (const a of attente) {
    const p = fige && !memoire.has(a.code) ? null : chercher(a);
    if (p) retenir(p);
    else memoire.delete(a.code);
  }
  for (const code of [...memoire.keys()]) if (!ancres.some((a) => a.code === code)) memoire.delete(code);
  return posees;
}
