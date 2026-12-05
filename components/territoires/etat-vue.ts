// What a page of the territories keeps for the next one (the same page in the other language, the page it comes back to),
// without writing anything in the browser: no cookie, no localStorage, no sessionStorage (the Confidentiality page's
// promise). Two carriers that are not storage: the state of the history entry (the browser gives it back when the page is
// shown again: the back button), and the fragment of the language switch's link (« /en/territoires#e=… »), which never
// leaves the browser and which no server reads; it is read once, then removed from the address. A fragment can be written
// by anyone: a component takes from it only what its own checker accepts (a known code, a number in its bounds).

type Fournisseur = () => unknown;
const fournisseurs = new Map<string, Fournisseur>();
let fragmentRecu: Record<string, unknown> | null = null;
let liensInstalles = false;

const PREFIXE = "#e=";
/** The longest fragment read: what the language switch writes is a few hundred characters. */
export const FRAGMENT_MAX = 2000;

const objet = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** The state written in a fragment (« #e=… »), or null when it is not one, or too long. */
export function decoderFragment(fragment: string): Record<string, unknown> | null {
  if (!fragment.startsWith(PREFIXE) || fragment.length > FRAGMENT_MAX) return null;
  try {
    return objet(JSON.parse(decodeURIComponent(fragment.slice(PREFIXE.length))));
  } catch {
    return null;
  }
}

/** A state as a fragment. */
export const coderFragment = (etat: Record<string, unknown>): string =>
  `${PREFIXE}${encodeURIComponent(JSON.stringify(etat))}`;

/** What the page was given: the fragment (read once, kept a moment for the components that ask) and the history entry's state. */
function charger(): { fragment: Record<string, unknown> | null; histoire: Record<string, unknown> | null } {
  if (window.location.hash.startsWith(PREFIXE)) {
    fragmentRecu = decoderFragment(window.location.hash);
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

/** What a component was given under its key, checked by `valider` (null: nothing, or not what it keeps). */
export function lire<T>(cle: string, valider: (v: unknown) => T | null): T | null {
  const { fragment, histoire } = charger();
  if (fragment !== null && cle in fragment) return valider(fragment[cle]);
  return valider(histoire?.[cle]);
}

/** A component says what it keeps; the function it gets back stops that. */
export function enregistrer(cle: string, fournisseur: Fournisseur): () => void {
  fournisseurs.set(cle, fournisseur);
  installerLiens();
  return () => {
    if (fournisseurs.get(cle) === fournisseur) fournisseurs.delete(cle);
  };
}

function recolter(): Record<string, unknown> {
  const etat: Record<string, unknown> = {};
  for (const [cle, f] of fournisseurs) {
    const v = f();
    if (v !== null && v !== undefined) etat[cle] = v;
  }
  return etat;
}

/** Writes the state into the current history entry: to call while the page is still the entry's. */
export function memoriser(): void {
  try {
    window.history.replaceState({ ...objet(window.history.state), etat: recolter() }, "");
  } catch {
    // The history may refuse: the page simply comes back at its resting view.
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
    const fragment = coderFragment(recolter());
    lien.setAttribute("href", fragment.length <= FRAGMENT_MAX ? `${base.split("#")[0] ?? base}${fragment}` : base);
    memoriser();
  };
  for (const type of ["pointerdown", "keydown", "click", "focusin"]) document.addEventListener(type, pourLien, true);
  window.addEventListener("pagehide", memoriser);
  // A link of the site does not unload the page (the router swaps it): the state is written when one is used, so that the
  // back button finds the page as it was left.
  document.addEventListener(
    "click",
    (e) => {
      if (e.target instanceof Element && e.target.closest("a[href]")) memoriser();
    },
    true,
  );
}
