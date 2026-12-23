// The map of the live scene, asked for once, as early as it does not cost the page anything: as soon as it is loaded, at the
// lowest priority. The small script of the page asks for it (pose-precoce-entree.ts), while the scripts are still starting;
// the component takes what was asked, or asks for it itself when the page was reached by a link (Globe.tsx).

declare global {
  interface Window {
    /** The map asked for by the script of the page, until the component takes it. */
    __sovermapCarte?: Promise<Response> | undefined;
  }
}

/** The visitor asked for a light page, the device is a weak one, or the browser has no WebGL 2: the static scene stays. */
export function sceneFixe(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const faible = (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
  return nav.connection?.saveData === true || faible || !("WebGL2RenderingContext" in window);
}

const chercher = () => fetch("/globe/carte.json", { priority: "low" });

/** By the script of the page: a failure is told to the component, when it takes the answer. */
export function demanderLaCarte(): void {
  if (sceneFixe()) return;
  addEventListener("load", () => {
    (window.__sovermapCarte = chercher()).catch(() => undefined);
  });
}

export function prendreLaCarte(): Promise<Response> {
  const demandee = window.__sovermapCarte;
  window.__sovermapCarte = undefined;
  return demandee ?? chercher();
}
