// The view of a map that is moved and zoomed (chantier 4): the part of the plane the SVG shows, written in its
// `viewBox`. A view is its left, its top and its width; its height follows the box's shape. Pure: the arithmetic of the
// wheel, the pinch, the buttons and the framing of a territory, tested apart from the browser.
import type { BoiteCarte } from "@/lib/donnees/carte-territoires";

export type Vue = { x: number; y: number; w: number };
/** The plane (width, height) and how far a view may go into the margin around it, in plane units. */
export type Plan = { l: number; h: number };

/** The widest view is the whole plane; the narrowest is one sixtieth of it (a département inside its région). */
export const ZOOM_MAX = 60;

export const hauteurDe = (v: Vue, plan: Plan) => (v.w * plan.h) / plan.l;

/** The view that frames a box with a margin (a fraction of its larger side), centred on it. */
export function cadrer(boite: BoiteCarte, plan: Plan, marge = 0.12): Vue {
  const [x, y, l, h] = boite;
  const w = Math.max(l, (h * plan.l) / plan.h) * (1 + 2 * marge);
  const cadre = { x: x + l / 2 - w / 2, y: y + h / 2 - (w * plan.h) / plan.l / 2, w };
  return borner(cadre, plan);
}

/** A view kept inside the plane (a little margin allowed) and between the two zoom limits. */
export function borner(v: Vue, plan: Plan): Vue {
  const w = Math.min(plan.l, Math.max(plan.l / ZOOM_MAX, v.w));
  const h = (w * plan.h) / plan.l;
  const marge = 0.04;
  const x = Math.min(plan.l * (1 + marge) - w, Math.max(-plan.l * marge, v.x));
  const y = Math.min(plan.h * (1 + marge) - h, Math.max(-plan.h * marge, v.y));
  return { x, y, w };
}

/** The view zoomed by `facteur` (above 1: closer) so that the point of the plane (px, py) stays where it is on screen. */
export function zoomerAutour(v: Vue, facteur: number, px: number, py: number, plan: Plan): Vue {
  const w = v.w / facteur;
  const f = w / v.w;
  return borner({ x: px - (px - v.x) * f, y: py - (py - v.y) * f, w }, plan);
}

/** The point of the plane under a point of the screen (fractions 0..1 of the box's width and height). */
export const dansLePlan = (v: Vue, plan: Plan, fx: number, fy: number): [number, number] => [
  v.x + v.w * fx,
  v.y + hauteurDe(v, plan) * fy,
];

/** Between two views (t from 0 to 1): the width on a logarithmic scale, so that a zoom looks even; the centre straight. */
export function entre(a: Vue, b: Vue, t: number, plan: Plan): Vue {
  const w = a.w * (b.w / a.w) ** t;
  const [ax, ay] = [a.x + a.w / 2, a.y + hauteurDe(a, plan) / 2];
  const [bx, by] = [b.x + b.w / 2, b.y + hauteurDe(b, plan) / 2];
  const [cx, cy] = [ax + (bx - ax) * t, ay + (by - ay) * t];
  return { x: cx - w / 2, y: cy - (w * plan.h) / plan.l / 2, w };
}

/** The zoom of a view: 1 for the whole plane. */
export const zoomDe = (v: Vue, plan: Plan) => plan.l / v.w;

/** A view read from a history entry or a fragment: numbers in the plane's bounds, or null. */
export function validerVue(valeur: unknown, plan: Plan): Vue | null {
  if (
    !Array.isArray(valeur) ||
    valeur.length !== 3 ||
    !valeur.every((n) => typeof n === "number" && Number.isFinite(n))
  )
    return null;
  const [x = 0, y = 0, w = 0] = valeur as number[];
  if (w < plan.l / ZOOM_MAX - 1e-6 || w > plan.l + 1e-6) return null;
  if (x < -plan.l || x > 2 * plan.l || y < -plan.h || y > 2 * plan.h) return null;
  return { x, y, w };
}

/** The easing of a framing: slow at both ends. */
export const adoucir = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Is a turn of the wheel left to the page? The map never traps the page's scroll: a turn that cannot zoom further goes to
 * the page (the whole map is in view and the wheel goes down; or the map is at its nearest and the wheel goes up), and so
 * does a turn that is not a vertical one. What can still zoom is the map's.
 */
export function molettePourLaPage(deltaX: number, deltaY: number, zoom: number): boolean {
  if (deltaY === 0 || Math.abs(deltaX) > Math.abs(deltaY)) return true;
  return deltaY > 0 ? zoom <= 1.001 : zoom >= ZOOM_MAX - 0.001;
}
