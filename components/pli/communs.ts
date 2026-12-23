import table from "./communs.json";
import type { Gabarit } from "./forme";

/**
 * The gabarits (forme.ts) that come back from page to page: they are in the site's code, once, and a page names them by
 * their rank here. Drawn from the pages of a build by scripts/gabarits.ts. A table that has aged costs weight, never
 * exactness: what it lacks is written in the page.
 */
export const COMMUNS = table as unknown as readonly Gabarit[];
