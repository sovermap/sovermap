import { preparerLaCarte } from "@/components/territoires/charger-carte";

const ACCUEIL = /^\/(?:en\/?)?(?:#.*)?$/;

/**
 * What a page shows beside the shell that every page has: asked for at the click that opens it, in the same trip as the page
 * itself. The browser would otherwise learn of it by reading the page's answer: one more trip to the server, for the map of
 * the territories (its code and its outlines) and for the home page (the globe and the search).
 */
export function preparerLaPage(adresse: string): void {
  if (ACCUEIL.test(adresse))
    // A request that fails is made again by the page.
    import("@/components/atlas/code").catch(() => undefined);
  else preparerLaCarte(adresse);
}
