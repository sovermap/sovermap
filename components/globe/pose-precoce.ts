// The early pose (DESIGN.md, « Tout d'un coup »): the globe's box shows itself, whole, once its plates are placed; they used to
// be placed when the page's scripts had run (React's hydration), which on a slow phone is two seconds after the HTML is there.
// This code runs as a small script inline in the page (pose-precoce.gen.ts is its bundle), as soon as the box and the fonts
// are there: the same placement as the component's (plaques.ts), on the resting view, the static scene's. The component then
// does the same work again from the same inputs, and nothing moves.
import type { Fil } from "./geo";
import { nouvelleMemoire } from "./placement";
import { calculerPlaques, echantillonsDe, ecrirePlaques, plaquesDe } from "./plaques";
import { distanceDeRepos, poseDeRepos } from "./vue";

const nombre = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const estFil = (v: unknown): v is Fil =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as Fil).code === "string" &&
  nombre((v as Fil).lat) &&
  nombre((v as Fil).lon) &&
  nombre((v as Fil).sites);

/** The origin and the threads, as the globe's component wrote them in the box's `data-fils`. */
export function lireFils(texte: string | undefined): { origine: Fil; fils: Fil[] } | null {
  if (texte === undefined) return null;
  try {
    const v: unknown = JSON.parse(texte);
    const { origine, fils } = v as { origine?: unknown; fils?: unknown };
    if (!estFil(origine) || !Array.isArray(fils) || fils.length === 0 || !fils.every(estFil)) return null;
    return { origine, fils };
  } catch {
    return null;
  }
}

/**
 * A view kept from a page the reader left (back button) or from the other language (« #e=… »): the component decides what
 * the globe shows then, so nothing is placed here (the page shows when the component has done it).
 */
function vueGardee(): boolean {
  if (window.location.hash.startsWith("#e=")) return true;
  const etat: unknown = window.history.state;
  const gardee = typeof etat === "object" && etat !== null ? (etat as { etat?: unknown }).etat : undefined;
  return typeof gardee === "object" && gardee !== null && "globe" in gardee;
}

/** Places the plates of the box on the resting view, then lets the box show (`data-pose`). */
export function poserLePoster(conteneur: HTMLElement): void {
  const lu = lireFils(conteneur.dataset["fils"]);
  if (lu === null || vueGardee()) return;
  const { origine, fils } = lu;
  const tous = [origine, ...fils];
  const pose = poseDeRepos(origine, fils);
  const distance = distanceDeRepos(origine, fils);
  const echantillons = echantillonsDe(origine, fils);
  const placer = () => {
    const w = conteneur.clientWidth;
    const h = conteneur.clientHeight;
    if (w > 0 && h > 0) {
      const poses = plaquesDe(conteneur);
      const tailles = new Map<string, { l: number; h: number }>();
      for (const [code, p] of poses)
        if (p.el.offsetWidth > 0) tailles.set(code, { l: p.el.offsetWidth, h: p.el.offsetHeight });
      ecrirePlaques(
        poses,
        calculerPlaques({
          w,
          h,
          pose,
          distance,
          aspect: w / h,
          distanceRepos: distance,
          origine,
          tous,
          echantillons,
          taille: (code) => tailles.get(code),
          codeActif: undefined,
          memoire: nouvelleMemoire(),
        }),
      );
    }
    // The layout is read so that what was written is settled before the box shows: no plate fades in.
    void conteneur.offsetWidth;
    requestAnimationFrame(() => {
      conteneur.dataset["pose"] = "oui";
    });
  };
  // One frame first, and the layout read in it: the text is laid out, so the fonts it uses are loading, and « ready »
  // waits for them (without that read, a page parsed in one piece may find « ready » already kept, with the fallback font).
  requestAnimationFrame(() => {
    void conteneur.offsetWidth;
    void (document.fonts?.ready ?? Promise.resolve()).then(placer);
  });
}
