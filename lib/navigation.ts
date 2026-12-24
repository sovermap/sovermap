// The menu and the footer of the site: three families of pages, a short footer. Pure: the components
// draw them (components/coque/Navigation.tsx, CoqueVue.tsx), the tests read them. The browser takes this module with the
// shell: it reads the shell's words alone, never a whole dictionary.
import { chemin, type Langue } from "@/lib/i18n/langue";
import { COQUE, NOMS_COURTS } from "@/lib/i18n/navigateur-coque";

export type Famille = "explorer" | "comprendre" | "donnees";
export type LienDeMenu = { page: string; vers: string; texte: string };

/** The pages of each family, by their French addresses, in the order of the menu. Every page of the site stays reachable. */
export const FAMILLES: readonly { cle: Famille; pages: readonly string[] }[] = [
  { cle: "explorer", pages: ["/ministeres", "/societes", "/territoires", "/demarches"] },
  {
    cle: "comprendre",
    pages: ["/methode", "/pourquoi-ca-compte", "/questions-frequentes", "/radiographie-de-sovermap"],
  },
  { cle: "donnees", pages: ["/donnees", "/qualite", "/journal", "/sources", "/citer"] },
];

/** The pages that are reached from a list of the menu without lying under its address: the map's, and a country's companies. */
const LISTE_DE: Readonly<Record<string, string>> = {
  regions: "/territoires",
  departements: "/territoires",
  communes: "/territoires",
  groupements: "/territoires",
  pays: "/societes",
};

/**
 * Where a page stands in the menu, from its French address: the page of the menu that it is, or that it belongs to (a
 * ministry's belongs to the ministries), and its family. The record of a site comes from every list of « Explorer »: it has
 * the family alone. The home and the pages of the footer have no place there.
 */
export function placeDansLeMenu(adresse: string | undefined): { famille?: Famille; page?: string } {
  const debut = adresse?.split("/")[1] ?? "";
  if (debut === "radiographie") return { famille: "explorer" };
  const page = LISTE_DE[debut] ?? `/${debut}`;
  const famille = FAMILLES.find((f) => f.pages.includes(page))?.cle;
  return famille === undefined ? {} : { famille, page };
}

/** The footer: the pages about the site itself; the others are in the menu, and the site map lists them all. */
export const PIED: readonly string[] = [
  "/a-propos",
  "/corrections",
  "/mentions-legales",
  "/confidentialite",
  "/plan-du-site",
];

/** The pages that are not text pages, whose names the dictionary holds. */
const NOMS_DE_DONNEES: Readonly<
  Record<string, "ministeres" | "societes" | "territoires" | "demarches" | "donnees" | "qualite" | "journal">
> = {
  "/ministeres": "ministeres",
  "/societes": "societes",
  "/territoires": "territoires",
  "/demarches": "demarches",
  "/donnees": "donnees",
  "/qualite": "qualite",
  "/journal": "journal",
};

/** The name of a page in the menu: the dictionary's for a page of data, the text page's short name for the others. */
function nomDeLaPage(langue: Langue, adresse: string): string | undefined {
  const cle = NOMS_DE_DONNEES[adresse];
  if (cle !== undefined) return COQUE[langue].coque.navigation[cle];
  return (NOMS_COURTS[langue] as Readonly<Record<string, string>>)[adresse];
}

const lien = (langue: Langue, adresse: string): LienDeMenu => ({
  page: adresse,
  vers: chemin(langue, adresse),
  texte: nomDeLaPage(langue, adresse) ?? adresse,
});

/** The three families of the menu, in `langue`: their names and their links. */
export function famillesDeMenu(langue: Langue): { cle: Famille; nom: string; liens: LienDeMenu[] }[] {
  const noms = COQUE[langue].coque.navigation.familles;
  return FAMILLES.map((f) => ({ cle: f.cle, nom: noms[f.cle], liens: f.pages.map((p) => lien(langue, p)) }));
}

/** The footer's links, in `langue`. */
export const liensDuPied = (langue: Langue): LienDeMenu[] => PIED.map((p) => lien(langue, p));
