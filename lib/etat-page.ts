// What a page of the Atlas keeps for the next one (the same page in the other language, the page it comes back to), without
// writing anything in the browser: no cookie, no localStorage, no sessionStorage, no IndexedDB (the Confidentiality page's
// promise, proved by e2e-site/site.spec.ts). Two carriers that are not storage:
//   - the state of the history entry, which the browser gives back with the page when it is shown again (back and forward);
//   - the fragment of the language switch's link (« /en#e=… »): a fragment never leaves the browser and no server reads it,
//     so the page keeps its clean address (lib/adresse-propre.ts); it is read once and removed from the address.
// Each component of the page says what it keeps (`enregistrer`) and asks what it was given (`lire`), and is told where the
// value comes from: a fragment can be written by anyone (a link made up by a third party), so a component never trusts
// it more than a number or a word it checks; it takes an image from the history entry only (`Origine`).

/** What one component keeps: `plein` is true for the history entry (which may carry an image), false for the fragment. */
type Fournisseur = (plein: boolean) => unknown;
const fournisseurs = new Map<string, Fournisseur>();
/** The fragment this page was loaded with, kept for the few moments its components take to ask for what they keep. */
let fragmentRecu: Record<string, unknown> | null = null;
let liensInstalles = false;

/** Where a value comes from: the fragment of the address (anyone may have written it), or the history entry (the page itself did). */
export type Origine = "fragment" | "histoire";

/** The longest fragment read: what the language switch writes is a few hundred characters. */
const FRAGMENT_MAX = 2000;

const PREFIXE = "#e=";

/** The keys of an object, or null when it is no object. */
const objet = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** The state written in a fragment (« #e=… »), or null. */
export function decoderFragment(fragment: string): Record<string, unknown> | null {
  if (!fragment.startsWith(PREFIXE) || fragment.length > FRAGMENT_MAX) return null;
  try {
    return objet(JSON.parse(decodeURIComponent(fragment.slice(PREFIXE.length))));
  } catch {
    return null;
  }
}
/** A state as a fragment. */
export const coderFragment = (etat: Record<string, unknown>): string => `${PREFIXE}${encodeURIComponent(JSON.stringify(etat))}`;

/**
 * What the page was given: the fragment of the address (read when the page was loaded, then removed from the address, and
 * kept only for the moments its components take to ask) and the history entry's state (read each time: the page may be
 * shown again, in the same visit, by the back button, and the entry then holds what it kept when it was left).
 */
function charger(): { fragment: Record<string, unknown> | null; histoire: Record<string, unknown> | null } {
  if (window.location.hash.startsWith(PREFIXE)) {
    fragmentRecu = decoderFragment(window.location.hash);
    // The address is clean again. The fragment's content is not copied into the history: what the components keep, once
    // they have checked it, is written by `memoriser`.
    try {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    } catch {
      // The history may refuse (a sandbox): the state still serves this page.
    }
    window.setTimeout(() => {
      fragmentRecu = null;
    }, 1500);
  }
  return { fragment: fragmentRecu, histoire: objet(objet(window.history.state)?.["etat"]) };
}

/**
 * What a component was given under its key, checked by `valider`, which is told where it comes from (null: nothing, or not
 * what it keeps). The fragment comes first (the other language's page), then the history entry.
 */
export function lire<T>(cle: string, valider: (v: unknown, origine: Origine) => T | null): T | null {
  const { fragment, histoire } = charger();
  if (fragment !== null && cle in fragment) return valider(fragment[cle], "fragment");
  return valider(histoire?.[cle], "histoire");
}

/** A component says what it keeps; the function it gets back stops that. */
export function enregistrer(cle: string, fournisseur: Fournisseur): () => void {
  fournisseurs.set(cle, fournisseur);
  installerLiens();
  return () => {
    if (fournisseurs.get(cle) === fournisseur) fournisseurs.delete(cle);
    // No page keeps anything any more (the Atlas is gone): its listeners go too, so that no other page of the same document
    // gets a state it never asked for.
    if (fournisseurs.size === 0) desinstallerLiens();
  };
}

function recolter(plein: boolean): Record<string, unknown> {
  const etat: Record<string, unknown> = {};
  for (const [cle, f] of fournisseurs) {
    const v = f(plein);
    if (v !== null && v !== undefined) etat[cle] = v;
  }
  return etat;
}

/** Writes the state in the current history entry: to call while the page is still the entry's (before leaving it). */
export function memoriser(): void {
  try {
    const etat = recolter(true);
    window.history.replaceState({ ...objet(window.history.state), etat }, "");
  } catch {
    // The history may refuse, or the image be too large for it: the page simply comes back at its resting view.
  }
}

/**
 * The address of the language switch's link with the state in its fragment: the address as the page gave it, without any
 * fragment of an earlier use, and with the state only when there is one (a page that keeps nothing leaves the link as it is).
 */
export function lienAvecEtat(href: string, etat: Record<string, unknown>): string {
  const base = href.split("#")[0] ?? href;
  return Object.keys(etat).length === 0 ? base : `${base}${coderFragment(etat)}`;
}

const TYPES_DU_LIEN = ["pointerdown", "keydown", "click", "focusin"] as const;
let pourLien: ((e: Event) => void) | null = null;

/**
 * The language switch's link carries the view of the page in its fragment, at the moment it is used. Only the view: the
 * image of the globe is written in the history entry when the page goes (pagehide), never at each press or key.
 */
function installerLiens(): void {
  if (liensInstalles) return;
  liensInstalles = true;
  pourLien = (e: Event) => {
    const lien = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>(".langues a[hreflang]") : null;
    if (!lien) return;
    lien.setAttribute("href", lienAvecEtat(lien.getAttribute("href") ?? "", recolter(false)));
  };
  // Before the click acts (a press, a key) and at the click itself: the link is right whichever way it is used.
  for (const type of TYPES_DU_LIEN) document.addEventListener(type, pourLien, true);
  window.addEventListener("pagehide", memoriser);
}

function desinstallerLiens(): void {
  if (!liensInstalles) return;
  liensInstalles = false;
  if (pourLien !== null) for (const type of TYPES_DU_LIEN) document.removeEventListener(type, pourLien, true);
  pourLien = null;
  window.removeEventListener("pagehide", memoriser);
}
