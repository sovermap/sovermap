// The map of the live scene, asked for once, as early as it does not cost the page anything: as soon as it is loaded, at the
// lowest priority. A line of script in the page asks for it (DEMANDE), while the scripts are still starting; the component
// takes what was asked, or asks for it itself when the page was reached by a link (Globe.tsx).

declare global {
  interface Window {
    /** The map asked for by the line of script of the page, until the component takes it. */
    __sovermapCarte?: Promise<Response> | undefined;
  }
}

/** The visitor asked for a light page, the device is a weak one, or the browser has no WebGL 2: the still image stays. */
export function sceneFixe(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const faible = (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
  return nav.connection?.saveData === true || faible || !("WebGL2RenderingContext" in window);
}

/** The line of script of the page, written by hand: the rule of `sceneFixe` (a test compares them), then the request. */
export const DEMANDE =
  'addEventListener("load",()=>{let n=navigator;if(n.connection?.saveData===true||(n.hardwareConcurrency||8)<=2||(n.deviceMemory??8)<=2||!("WebGL2RenderingContext"in window))return;(window.__sovermapCarte=fetch("/globe/carte.json",{priority:"low"})).catch(()=>{})})';

export function prendreLaCarte(): Promise<Response> {
  const demandee = window.__sovermapCarte;
  window.__sovermapCarte = undefined;
  return demandee ?? fetch("/globe/carte.json", { priority: "low" });
}
