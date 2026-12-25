// The globe at rest in the first screen of the home page. The stylesheet says the same thing, and it is what the page follows
// (app/globals.css, « .scene »); this copy is for the server, which tries the names on several screens (noms.ts).
import type { Cadre } from "./vue";

const REM = 16;
/** From this width the globe stands behind the text, on the right of the window; under it, between the texts. */
export const LARGE = 62 * REM;

export function cadreDeRepos(l: number, hauteur: number): Cadre {
  if (l >= LARGE) {
    // What the header leaves of the window.
    const h = Math.max(hauteur - 3.9375 * REM, 40 * REM);
    // Never over the text, on the left; never higher than the names need.
    const r = Math.min(0.84 * h, l - 41 * REM);
    return { cx: Math.max(l / 2 + 0.893 * r, 32 * REM + r), cy: r + Math.max(0.27 * h, 11.875 * REM), r };
  }
  const m = Math.min(l, 34 * REM);
  const r = 0.65 * m;
  return { cx: l / 2 + 0.12 * m, cy: 6.5 * REM + r, r };
}
