// What a page of the Atlas keeps for the next one (the same page in the other language, the page it comes back to), without
// writing anything in the browser: no cookie, no localStorage, no sessionStorage, no IndexedDB (the Confidentiality page's
// promise, proved by e2e-site/site.spec.ts). Two carriers that are not storage:
//   - the state of the history entry, which the browser gives back with the page when it is shown again (back and forward);
//   - the fragment of the language switch's link (« /en#e=… »): a fragment never leaves the browser and no server reads it,
//     so the page keeps its clean address (lib/adresse-propre.ts); it is read once and removed from the address.
// Each component of the page says what it keeps (`enregistrer`) and asks what it was given (`lire`).

/** What one component keeps: `plein` is true for the history entry (which may carry an image), false for the fragment. */
type Fournisseur = (plein: boolean) => unknown;
const fournisseurs = new Map<string, Fournisseur>();
let recu: Record<string, unknown> | null = null;
let liensInstalles = false;

const PREFIXE = "#e=";

/** The keys of an object, or null when it is no object. */
const objet = (v: unknown): Record<string, unknown> | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** The state written in a fragment (« #e=… »), or null. */
export function decoderFragment(fragment: string): Record<string, unknown> | null {
  if (!fragment.startsWith(PREFIXE)) return null;
  try {
    return objet(JSON.parse(decodeURIComponent(fragment.slice(PREFIXE.length))));
  } catch {
    return null;
  }
}
/** A state as a fragment. */
export const coderFragment = (etat: Record<string, unknown>): string => `${PREFIXE}${encodeURIComponent(JSON.stringify(etat))}`;

/** What the page was given, read once: the fragment first (the page of the other language), else the history entry's state. */
function charger(): Record<string, unknown> {
  if (recu !== null) return recu;
  const dufragment = decoderFragment(window.location.hash);
  const histoire = objet(objet(window.history.state)?.["etat"]);
  recu = dufragment ?? histoire ?? {};
  if (dufragment !== null) {
    // The address is clean again, and the state is now the entry's own (a reload or a back keeps it).
    try {
      window.history.replaceState({ ...objet(window.history.state), etat: dufragment }, "", `${window.location.pathname}${window.location.search}`);
    } catch {
      // The history may refuse (a sandbox): the state still serves this page.
    }
  }
  return recu;
}

/** What a component was given under its key, checked by `valider` (null: nothing, or not what it keeps). */
export function lire<T>(cle: string, valider: (v: unknown) => T | null): T | null {
  return valider(charger()[cle]);
}

/** A component says what it keeps; the function it gets back stops that. */
export function enregistrer(cle: string, fournisseur: Fournisseur): () => void {
  fournisseurs.set(cle, fournisseur);
  installerLiens();
  return () => {
    if (fournisseurs.get(cle) === fournisseur) fournisseurs.delete(cle);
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
    recu = { ...etat };
    window.history.replaceState({ ...objet(window.history.state), etat }, "");
  } catch {
    // The history may refuse, or the image be too large for it: the page simply comes back at its resting view.
  }
}

/** The language switch's link carries the state of the page in its fragment, at the moment it is used. */
function installerLiens(): void {
  if (liensInstalles) return;
  liensInstalles = true;
  const pourLien = (e: Event) => {
    const lien = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>(".langues a[hreflang]") : null;
    if (!lien) return;
    const base = lien.dataset["base"] ?? lien.getAttribute("href") ?? "";
    lien.dataset["base"] = base;
    lien.setAttribute("href", `${base.split("#")[0] ?? base}${coderFragment(recolter(false))}`);
    memoriser();
  };
  // Before the click acts (a press, a key) and at the click itself: the link is right whichever way it is used.
  for (const type of ["pointerdown", "keydown", "click", "focusin"]) document.addEventListener(type, pourLien, true);
  window.addEventListener("pagehide", memoriser);
}
