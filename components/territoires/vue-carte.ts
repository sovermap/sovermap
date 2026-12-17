// The view of a map that is moved and zoomed (chantier 4): the part of the plane the SVG shows, written in its
// `viewBox`. A view is its left, its top and its width; its height follows the box's shape. Pure: the arithmetic of the
// wheel, the pinch, the buttons and the framing of a territory, tested apart from the browser.
import type { BoiteCarte } from "@/lib/donnees/carte-territoires";

export type Vue = { x: number; y: number; w: number };
/**
 * The plane the map shows: its width and height, and its top left corner (the origin, 0 and 0 when left out). A view never
 * leaves it: the map never shows a place that is not on it (chantier 8, F, rule 5).
 */
export type Plan = { l: number; h: number; x0?: number; y0?: number };
const origine = (plan: Plan): [number, number] => [plan.x0 ?? 0, plan.y0 ?? 0];

/** The widest view is the whole plane; the narrowest is one sixtieth of it (a département inside its région). */
export const ZOOM_MAX = 60;

export const hauteurDe = (v: Vue, plan: Plan) => (v.w * plan.h) / plan.l;

/** Whether the centre of a box is on the plane: an overseas territory is drawn apart, in its own inset, not on it. */
export function boiteSurLePlan(boite: BoiteCarte, plan: Plan): boolean {
  const [x0, y0] = origine(plan);
  const [x, y, l, h] = boite;
  const [cx, cy] = [x + l / 2, y + h / 2];
  return cx >= x0 && cx <= x0 + plan.l && cy >= y0 && cy <= y0 + plan.h;
}

/** The view that frames a box with a margin (a fraction of its larger side), centred on it. */
export function cadrer(boite: BoiteCarte, plan: Plan, marge = 0.12): Vue {
  const [x, y, l, h] = boite;
  const w = Math.max(l, (h * plan.l) / plan.h) * (1 + 2 * marge);
  const cadre = { x: x + l / 2 - w / 2, y: y + h / 2 - (w * plan.h) / plan.l / 2, w };
  return borner(cadre, plan);
}

/** A view kept inside the plane (no margin: the frame is always full of map) and between the two zoom limits. */
export function borner(v: Vue, plan: Plan): Vue {
  const [x0, y0] = origine(plan);
  const w = Math.min(plan.l, Math.max(plan.l / ZOOM_MAX, v.w));
  const h = (w * plan.h) / plan.l;
  const x = Math.min(x0 + plan.l - w, Math.max(x0, v.x));
  const y = Math.min(y0 + plan.h - h, Math.max(y0, v.y));
  return { x, y, w };
}

/** The whole plane as a view. */
export const planEntier = (plan: Plan): Vue => ({ x: plan.x0 ?? 0, y: plan.y0 ?? 0, w: plan.l });

/** Whether a view is, to a few thousandths of its width, another one (the map is where the framing put it). */
export function memeVue(a: Vue, b: Vue): boolean {
  const tolerance = Math.max(a.w, b.w) * 0.004;
  return Math.abs(a.w - b.w) <= tolerance && Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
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
  // A kept view is rounded to whole units of the plane: two units of slack, so that it still reads back.
  const marge = 2;
  if (w < plan.l / ZOOM_MAX - marge || w > plan.l + marge) return null;
  const [x0, y0] = origine(plan);
  if (x < x0 - marge || x + w > x0 + plan.l + marge || y < y0 - marge || y + (w * plan.h) / plan.l > y0 + plan.h + marge) return null;
  return borner({ x, y, w }, plan);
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
