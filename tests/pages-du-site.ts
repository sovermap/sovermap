// The tests' view of the site's pages (plan K): each page is a component of components/pages/, rendered by its route in
// each language (app/(fr)/…/page.tsx and app/(en)/en/…/page.tsx), which gives it its language and nothing else. The tests
// that read a page's code read its component, wherever it lives. A helper, not a test file.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The files of the app named `nom` (page.tsx, route.ts), under `dossier`. */
export function fichiers(nom: string, dossier = "app"): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return fichiers(nom, chemin);
    return e.name === nom ? [chemin] : [];
  });
}

/**
 * The French address of a page or a route of app/, its values as « :x » (a route group and the English « en » add
 * nothing to the French address: plan K).
 */
export function adresseDe(fichier: string): string {
  const segments = fichier.split(path.sep).slice(1, -1);
  const gardes = segments.filter((s, i) => !/^\(.*\)$/.test(s) && !(s === "en" && segments[i - 1] === "(en)"));
  return `/${gardes.join("/")}`.replace(/\[(\w+)\]/g, ":$1");
}

/** The code of a function a module exports, from its declaration to its closing brace (at the start of a line). */
export function codeDe(fichier: string, nom: string): string {
  const code = readFileSync(fichier, "utf8");
  const debut = code.search(new RegExp(`export (?:async )?function ${nom}\\b`));
  if (debut < 0) return "";
  const fin = code.indexOf("\n}\n", debut);
  return code.slice(debut, fin < 0 ? undefined : fin + 2);
}

/** The page component a route renders, and the module of components/pages/ that exports it; null when it has none. */
export function pageDeLaRoute(route: string): { module: string; composant: string } | null {
  const code = readFileSync(route, "utf8");
  const composant = /return <(\w+) /.exec(code)?.[1];
  if (composant === undefined) return null;
  const porteur = [...code.matchAll(/from "@\/components\/pages\/(\w+)"/g)]
    .map((m) => path.join("components", "pages", `${m[1] ?? ""}.tsx`))
    .find((f) => existsSync(f) && codeDe(f, composant) !== "");
  return porteur === undefined ? null : { module: porteur, composant };
}

/** The code of a page: its component's, when its route delegates; else the route's own, from its default export. */
export function codeDeLaPage(route: string): string {
  const page = pageDeLaRoute(route);
  if (page !== null) return codeDe(page.module, page.composant);
  const code = readFileSync(route, "utf8");
  return code.slice(code.indexOf("export default"));
}

/** The code of a page's metadata: the module's function its route calls, or the route's own generateMetadata. */
export function codeDesMetadonnees(route: string): string {
  const code = readFileSync(route, "utf8");
  const page = pageDeLaRoute(route);
  if (page === null) {
    const debut = code.indexOf("export async function generateMetadata");
    return debut < 0 ? "" : code.slice(debut, code.indexOf("\n}\n", debut));
  }
  const appel = /return (metadonnees\w+)\("/.exec(code)?.[1];
  return appel === undefined ? "" : codeDe(page.module, appel);
}
