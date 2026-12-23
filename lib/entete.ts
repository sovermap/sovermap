// What a page says of itself in its <head>: its title (the tab, a search result), its description, its addresses, whether
// the search engines may keep it, and the card of a shared link. A page gives it to its shell (components/coque/Coque.tsx),
// and components/entete/EnTete.tsx writes the tags. Light: the browser reads it too.
import type { Langue } from "./i18n/langue";

/**
 * The kinds of page that have a share image (public/partage/<type>.png, and public/partage/en/<type>.png in English:
 * drawn by scripts/design/partage.ts).
 */
export const TYPES_PARTAGE = ["accueil", "radiographie", "ministere", "societe", "pays"] as const;
export type TypePartage = (typeof TYPES_PARTAGE)[number];

/** The folder of a language's share images, under public/ (scripts/design/partage.ts): « /partage », « /partage/en ». */
export const dossierPartage = (langue: Langue): string => (langue === "fr" ? "/partage" : `/partage/${langue}`);

/** The French address of the journal's Atom feed (lib/journal-flux.ts): a family of its own behind the production door. */
export const CHEMIN_FLUX = "/journal/flux.xml";

export type EnTeteDePage = {
  /** Its title, which the site's name follows. The home page gives none: its own starts with that name. */
  titre?: string;
  /** The site's own when a page gives none. */
  description?: string;
  /** Its canonical address, in French, whatever the view shown of it. A page that found nothing has none. */
  adresse?: string;
  /** Its share image, when it is not the site's general one. */
  partage?: TypePartage;
  /** Kept out of the engines' indexes, its links still followed (docs/referencement.md). */
  horsIndex?: boolean;
  /** It names no version in the other language: there is none, or the engines are offered this one only. */
  seule?: boolean;
  /** The journal: its Atom feed, announced to feed readers. */
  flux?: boolean;
  /** The waiting page of a closed door, and its own share image. */
  attente?: boolean;
};

/** What is written of it, once the server has said its robots rule (lib/referencement.ts, enTeteEcrit). */
export type EnTeteEcrit = Omit<EnTeteDePage, "horsIndex" | "seule" | "flux" | "attente"> & {
  robots?: string;
  seule?: true;
  flux?: true;
  attente?: true;
};
