// The menu and the footer of the site (chantier 5, F): three families of pages, a short footer. Pure: the components
// draw them (components/coque/Navigation.tsx, Coque.tsx), the tests read them.
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, cheminFrancais, type Langue } from "@/lib/i18n/langue";
import { pagesDeTexte } from "@/lib/i18n/pages-de-texte";

export type Famille = "explorer" | "comprendre" | "donnees";
export type LienDeMenu = { vers: string; texte: string };

/** The pages of each family, by their French addresses, in the order of the menu. Every page of the site stays reachable. */
export const FAMILLES: readonly { cle: Famille; pages: readonly string[] }[] = [
  { cle: "explorer", pages: ["/ministeres", "/societes", "/territoires", "/demarches"] },
  {
    cle: "comprendre",
    pages: ["/methode", "/pourquoi-ca-compte", "/questions-frequentes", "/radiographie-de-sovermap"],
  },
  { cle: "donnees", pages: ["/donnees", "/qualite", "/journal", "/sources", "/citer"] },
];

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
  const d = dictionnaire(langue);
  const cle = NOMS_DE_DONNEES[adresse];
  if (cle !== undefined) return d.coque.navigation[cle];
  return pagesDeTexte(langue).find((p) => cheminFrancais(p.chemin) === adresse)?.court;
}

const lien = (langue: Langue, adresse: string): LienDeMenu => ({
  vers: chemin(langue, adresse),
  texte: nomDeLaPage(langue, adresse) ?? adresse,
});

/** The three families of the menu, in `langue`: their names and their links. */
export function famillesDeMenu(langue: Langue): { cle: Famille; nom: string; liens: LienDeMenu[] }[] {
  const noms = dictionnaire(langue).coque.navigation.familles;
  return FAMILLES.map((f) => ({ cle: f.cle, nom: noms[f.cle], liens: f.pages.map((p) => lien(langue, p)) }));
}

/** The footer's links, in `langue`. */
export const liensDuPied = (langue: Langue): LienDeMenu[] => PIED.map((p) => lien(langue, p));
