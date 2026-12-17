// The plates of the globe (the label of each country, and the line that links it to its point): where each stands for a view, and
// how that is written on the page. One code for the two places that need it: the globe's component, which follows the live
// view, and the early pose (pose-precoce.ts), which places them on the resting view before the page's scripts have run,
// so that the poster shows at once (DESIGN.md, « Tout d'un coup »). No DOM here but what `ecrirePlaques` is given.
import { surSphere, type Fil } from "./geo";
import { placer, type Ancre, type Memoire, type Place, type Point } from "./placement";
import { arc, cachePar, projeter, type Pose } from "./vue";

/** The echantillons of a thread: the points of its arc, as the globe draws them (the plates keep off them). */
export type Echantillon = { code: string; points: ReturnType<typeof arc> };

/** The samples of every thread of a set, from the country of origin. */
export const echantillonsDe = (origine: Fil, fils: readonly Fil[]): Echantillon[] =>
  fils.map((f) => ({ code: f.code, points: arc(origine, f, 48, 1.006) }));

export type EntreePlaques = {
  /** The size of the box (px). */
  w: number;
  h: number;
  /** The view: where the camera looks, how far, and the box's proportions. */
  pose: Pose;
  distance: number;
  aspect: number;
  /** The distance of the resting view: farther in than 1.3 times, the globe is zoomed. */
  distanceRepos: number;
  origine: Fil;
  /** The origin first, then the threads. */
  tous: readonly Fil[];
  echantillons: readonly Echantillon[];
  /** The measured size of the plate of a country (px), or nothing if it is not measured. */
  taille: (code: string) => { l: number; h: number } | undefined;
  /** The country whose plate has the keyboard focus, if any. */
  codeActif: string | undefined;
  memoire: Memoire;
  /** The globe has not been touched: the plates only follow their points, none comes and none goes. */
  fige?: boolean;
};

export type SortiePlaques = {
  places: Place[];
  /** 1 when the country faces the camera and is inside the globe's round window, else 0. */
  visibilite: Map<string, number>;
  /** The visible pieces of the threads on the screen (the plates keep off them). */
  filsEcran: Point[][];
};

/**
 * Zoomed in, a plate stays against its point or is dropped (never one over another, never a long line): the country stays
 * in the bubble at the hover and in the list. France's plate and the plate that has the focus keep their leader line; the
 * plate that has the focus is placed first, then the biggest destinations.
 */
export function calculerPlaques(e: EntreePlaques): SortiePlaques {
  const { w, h, pose, distance, aspect } = e;
  const zoome = e.distanceRepos / distance > 1.3;
  const parSites = [...e.tous].sort(
    (x, y) => Number(y.code === e.codeActif) - Number(x.code === e.codeActif) || y.sites - x.sites,
  );
  const ancres: Ancre[] = [];
  const visibilite = new Map<string, number>();
  for (const f of parSites) {
    const q = projeter(surSphere(f.lat, f.lon, 1.004), pose, distance, aspect);
    // Facing the camera, and inside the round window of the globe (zoomed in, a country may leave it).
    const dedans = Math.hypot(q.x * w - w / 2, q.y * h - h / 2) < (Math.min(w, h) / 2) * 0.97;
    // « Facing » from 0.05: with France at the centre, the United States stand at the very edge of the globe (about 70 degrees
    // away), and their plate stays on it (chantier 6, D.1) instead of leaving at the first grazing view.
    // A plate that is there while the globe is at rest stays, were its country a hair past the edge.
    const v = (dedans && q.face > 0.05) || (e.fige && e.memoire.has(f.code)) ? 1 : 0;
    visibilite.set(f.code, v);
    const t = e.taille(f.code);
    if (v === 1 && t) {
      const sansLigne = zoome && f.code !== e.origine.code && f.code !== e.codeActif;
      ancres.push({ code: f.code, x: q.x * w, y: q.y * h, l: t.l, h: t.h, ...(sansLigne ? { sansLigne } : {}) });
    }
  }
  // The visible pieces of the threads, which the plates keep off.
  const filsEcran: Point[][] = [];
  for (const s of e.echantillons) {
    let morceau: Point[] = [];
    for (const p of s.points) {
      if (cachePar(p, pose, distance)) {
        if (morceau.length > 1) filsEcran.push(morceau);
        morceau = [];
        continue;
      }
      const q = projeter(p, pose, distance, aspect);
      morceau.push({ x: q.x * w, y: q.y * h });
    }
    if (morceau.length > 1) filsEcran.push(morceau);
  }
  const places = placer(ancres, filsEcran, { largeur: w, hauteur: h, basLibre: 8 }, e.memoire, { x: w / 2, y: h / 2 }, e.fige);
  return { places, visibilite, filsEcran };
}

/** A plate on the page, with the lines of its thread (the halo and the line). */
export type PlaqueDom = { el: HTMLElement; filets: SVGLineElement[] };

/** The plates of a box, by country. */
export function plaquesDe(conteneur: HTMLElement): Map<string, PlaqueDom> {
  return new Map(
    [...conteneur.querySelectorAll<HTMLElement>(".etiquette-pays")].map((el) => {
      const code = el.dataset["code"] ?? "";
      return [code, { el, filets: [...conteneur.querySelectorAll<SVGLineElement>(`line[data-code="${code}"]`)] }];
    }),
  );
}

/** Writes where the plates and their lines stand. A plate that has no place is not shown. */
export function ecrirePlaques(poses: ReadonlyMap<string, PlaqueDom>, s: SortiePlaques): void {
  const posees = new Map(s.places.map((p) => [p.code, p]));
  for (const [code, p] of poses) {
    const place = posees.get(code);
    const v = s.visibilite.get(code) ?? 0;
    if (!place) {
      p.el.style.opacity = "0";
      p.el.dataset["visible"] = "non";
      for (const l of p.filets) l.style.opacity = "0";
      continue;
    }
    p.el.style.transform = `translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px)`;
    p.el.style.opacity = String(v);
    p.el.dataset["visible"] = v === 1 ? "oui" : "non";
    for (const l of p.filets) {
      if (place.ligne) {
        l.setAttribute("x1", place.ligne.x1.toFixed(1));
        l.setAttribute("y1", place.ligne.y1.toFixed(1));
        l.setAttribute("x2", place.ligne.x2.toFixed(1));
        l.setAttribute("y2", place.ligne.y2.toFixed(1));
      }
      l.style.opacity = place.ligne ? String(v) : "0";
    }
  }
}
