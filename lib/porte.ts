// The production door, in ONE place. While it is closed, only the waiting page's addresses
// answer: the root, its files and icons, robots.txt and the empty sitemap. Every other address is rewritten, before any
// file or route is looked up, to an address that nothing serves, so the 404 page answers every kind of request (a
// page, an internal navigation or a prefetch of Next.js): search index, share images, sitemaps, API routes and data
// files alike.
// The rule is a routing rewrite computed at build time from the deployment's own variables (next.config.ts): no
// function runs per request (nothing counted in the shared quotas), and a deployment built closed stays closed.
// Identifiers keep the project's French domain words (porte, chemin…), like the rest of the code base.
// No "@/" alias here: next.config.ts imports this file.
import { CHEMIN_CLE_INDEXNOW } from "./indexnow";
import { sitePublic } from "./site";

type Env = Readonly<Record<string, string | undefined>>;

/**
 * What still answers behind a closed door, besides the root « / » (the waiting page). Regular expressions on the path
 * without its leading slash; each must end with « $ » or « / ». Next.js matches them without regard to letter case:
 * /ROBOTS.TXT is let through by the rule, then finds no file and answers 404. So a dynamic segment added later at
 * the root must also refuse what it does not know (dynamicParams = false), and every data reader checks sitePublic().
 */
export const LISTE_BLANCHE: readonly string[] = [
  "robots\\.txt$",
  "sitemap\\.xml$",
  // The icons of the waiting page (tab, home screen) and its share image (scripts/design/icones.ts).
  "icon\\.svg$",
  "icon-96\\.png$",
  "apple-touch-icon\\.png$",
  "partage\\.png$",
  // The licences of the fonts it uses (SIL OFL 1.1), for example manrope-OFL.txt.
  "licenses/[A-Za-z0-9-]+\\.txt$",
  // security.txt (RFC 9116): how to report a flaw, which holds no data.
  "\\.well-known/security\\.txt$",
  // Its scripts, styles and fonts: files of the build, which hold no data.
  "_next/static/",
  // The reload channel of the development server (`next dev`); a production build has none.
  "_next/webpack-hmr$",
];

/**
 * The target of the rewrite: an address that nothing serves. A folder whose name starts with « _ » is private in the
 * App Router (never a route); tests/porte.test.ts refuses a file of that name in public/ and any dynamic segment at the
 * root of app/ (it would take the target for a value and serve a page). A real page that only calls notFound() would
 * not do: on Vercel, its internal format answers 200 to a navigation or a prefetch.
 */
export const CHEMIN_FERME = "/_porte-fermee";

/** Any path (without its leading slash) that is not on the white list. */
export const MOTIF_FERME = `(?!(?:${LISTE_BLANCHE.join("|")})).+`;

export type Reecriture = { source: string; destination: string };

/** The rewrites of the door (next.config.ts, `beforeFiles`): none when it is open, one that closes everything else. */
export function reecrituresPorte(env: Env = process.env): Reecriture[] {
  return sitePublic(env) ? [] : [{ source: `/:chemin(${MOTIF_FERME})`, destination: CHEMIN_FERME }];
}

/** The families of pages whose segment is a value: a domain, a company, a ministry, a country, a day, a territory. */
export const FAMILLES_A_VALEUR = [
  "radiographie",
  "societes",
  "ministeres",
  "pays",
  "journal",
  "communes",
  "groupements",
  "regions",
  "departements",
] as const;

/**
 * Next.js decodes such a segment before the page reads it: « /pays/%65tats-unis » was the page of
 * « /pays/etats-unis » under a second address, a new entry of the CDN at each new way of writing it (measured on the
 * local build, 29/11/2026). The site's own addresses never hold a « % » (letters, digits, « - », « . »): an encoded
 * segment goes to the door's target, which nothing serves, door open or closed (a 404, static).
 */
export const REECRITURE_ENCODEE: Reecriture = {
  source: `/:famille(${FAMILLES_A_VALEUR.join("|")})/:valeur(.*%.*)`,
  destination: CHEMIN_FERME,
};

/** The same for the English pages: the same families, after /en. */
export const REECRITURE_ENCODEE_ANGLAISE: Reecriture = {
  source: `/en/:famille(${FAMILLES_A_VALEUR.join("|")})/:valeur(.*%.*)`,
  destination: CHEMIN_FERME,
};

/**
 * The folder of the search index, `/recherche` and `/en/recherche`, holds no page: only the route handler
 * `/recherche/index.json`. On Vercel the bare folder answered a 500 (the platform looked for a Pages-Router page named
 * « recherche »: `Cannot find module ./.next/server/pages/recherche.js`, read in the runtime logs on 05/12/2026), while
 * every other address that no page serves answers the 404 page. Both go to the door's target, which nothing serves, door
 * open or closed (a 404, static), as the encoded segments do. Never the index itself, which is a data file with its own
 * address.
 */
export const REECRITURES_DOSSIER_DE_RECHERCHE: readonly Reecriture[] = [
  { source: "/recherche", destination: CHEMIN_FERME },
  { source: "/en/recherche", destination: CHEMIN_FERME },
];

/**
 * Every rewrite of next.config.ts (`beforeFiles`): the door's, then the encoded segments', in both languages, then the
 * search folder's.
 */
export function reecritures(env: Env = process.env): Reecriture[] {
  return [
    ...reecrituresPorte(env),
    REECRITURE_ENCODEE,
    REECRITURE_ENCODEE_ANGLAISE,
    ...REECRITURES_DOSSIER_DE_RECHERCHE,
  ];
}

/**
 * What a closed door must answer at an address.
 * - « attente-rsc »: the waiting page's payload for an internal navigation of Next.js (header `RSC: 1`).
 * - « refusee »: an address the hosting platform answers itself, before the site's routing (Vercel's image service
 *   at /_next/image answers 400 « INVALID_IMAGE_OPTIMIZE_REQUEST »; the firewall's permanent rule answers 403):
 *   any 4xx, never an image, never data.
 */
export type Attendu =
  "attente" | "attente-rsc" | "robots-ferme" | "plan-vide" | "fichier" | "security-txt" | "introuvable" | "refusee";

export type AdressePorte = {
  chemin: string;
  famille: string;
  attendu: Attendu;
  /** Request headers, to ask the way a browser really does (an internal navigation sends `RSC: 1`). */
  entetes?: Readonly<Record<string, string>>;
  /** The rule lets it through (letter case, or a build file that does not exist): its 404 comes from the absence. */
  laisseeParLaRegle?: true;
};

/** The headers of an internal navigation of Next.js 16 (App Router), and of its two kinds of prefetch. */
const RSC = { RSC: "1" } as const;
const PRECHARGEMENT = { RSC: "1", "Next-Router-Prefetch": "1" } as const;
const PRECHARGEMENT_SEGMENTS = {
  RSC: "1",
  "Next-Router-Prefetch": "1",
  "Next-Router-Segment-Prefetch": "/_tree",
} as const;

/**
 * The addresses that `npm run probe:prod` and the e2e tests ask while the door is closed: at least one REAL address of
 * every family the site has. A PR that adds a family (pages, data files, search index, share images, sitemaps, API
 * routes) adds one of its real addresses here, in the same PR.
 */
export const ADRESSES_PORTE: readonly AdressePorte[] = [
  { chemin: "/", famille: "page d'attente", attendu: "attente" },
  { chemin: "/", famille: "navigation interne vers la page d'attente", attendu: "attente-rsc", entetes: RSC },
  // Next.js's own navigations send « _rsc » with « RSC: 1 »: the firewall's rule must never refuse them.
  {
    chemin: "/?_rsc=sonde",
    famille: "navigation interne avec sa clé _rsc, jamais refusée",
    attendu: "attente-rsc",
    entetes: RSC,
  },
  { chemin: "/robots.txt", famille: "robots.txt", attendu: "robots-ferme" },
  { chemin: "/sitemap.xml", famille: "plan du site", attendu: "plan-vide" },
  { chemin: "/icon.svg", famille: "icône de la page d'attente", attendu: "fichier" },
  { chemin: "/icon-96.png", famille: "icône en PNG, pour Google", attendu: "fichier" },
  { chemin: "/apple-touch-icon.png", famille: "icône d'écran d'accueil", attendu: "fichier" },
  { chemin: "/partage.png", famille: "image de partage de la page d'attente", attendu: "fichier" },
  { chemin: "/licenses/manrope-OFL.txt", famille: "licences des polices", attendu: "fichier" },
  { chemin: "/.well-known/security.txt", famille: "security.txt", attendu: "security-txt" },
  { chemin: "/llms.txt", famille: "llms.txt", attendu: "introuvable" },
  { chemin: "/llms-full.txt", famille: "llms-full.txt (texte statique)", attendu: "introuvable" },
  { chemin: CHEMIN_CLE_INDEXNOW, famille: "clé IndexNow", attendu: "introuvable" },
  { chemin: "/page-qui-n-existe-pas", famille: "pages", attendu: "introuvable" },
  { chemin: "/qualite", famille: "pages de données", attendu: "introuvable" },
  { chemin: "/qualite", famille: "page de données, navigation interne", attendu: "introuvable", entetes: RSC },
  { chemin: "/radiographie/impots.gouv.fr", famille: "fiches des domaines", attendu: "introuvable" },
  { chemin: "/societes", famille: "liste des sociétés", attendu: "introuvable" },
  { chemin: "/ministeres", famille: "liste des ministères", attendu: "introuvable" },
  { chemin: "/demarches", famille: "liste des démarches", attendu: "introuvable" },
  { chemin: "/journal", famille: "journal", attendu: "introuvable" },
  { chemin: "/recherche/index.json", famille: "index de recherche", attendu: "introuvable" },
  // The index of the communes of the territories' map, loaded by the browser at the first search.
  {
    chemin: "/territoires/communes.json",
    famille: "index des communes de la carte des territoires",
    attendu: "introuvable",
  },
  { chemin: "/plans/pages.xml", famille: "sous-plans du site", attendu: "introuvable" },
  { chemin: "/a-propos", famille: "pages de textes", attendu: "introuvable" },
  // The pages of answers: text pages that read the day's figures; one real address of each, and the
  // English ones below.
  { chemin: "/questions-frequentes", famille: "pages de réponses (questions fréquentes)", attendu: "introuvable" },
  {
    chemin: "/questions-frequentes",
    famille: "page de réponses, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  { chemin: "/citer", famille: "pages de réponses (citer Sovermap)", attendu: "introuvable" },
  { chemin: "/donnees", famille: "page des données ouvertes", attendu: "introuvable" },
  { chemin: "/sources", famille: "page des sources", attendu: "introuvable" },
  // The merged pages' old addresses: a 301 behind an open door only; a closed door never says that a page existed.
  { chemin: "/glossaire", famille: "ancienne adresse du glossaire, fondu dans les questions", attendu: "introuvable" },
  { chemin: "/partage/radiographie.png", famille: "images de partage des pages", attendu: "introuvable" },
  { chemin: "/partage/en/radiographie.png", famille: "images de partage des pages anglaises", attendu: "introuvable" },
  { chemin: "/pays/etats-unis", famille: "pages des pays", attendu: "introuvable" },
  { chemin: "/pays/etats-unis", famille: "page d'un pays, navigation interne", attendu: "introuvable", entetes: RSC },
  { chemin: "/journal/2026-11-21", famille: "jours du journal", attendu: "introuvable" },
  { chemin: "/journal/flux.xml", famille: "flux Atom du journal", attendu: "introuvable" },
  {
    chemin: "/journal/2026-11-21",
    famille: "jour du journal, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  { chemin: "/ministeres/ministere-de-la-culture", famille: "pages des ministères", attendu: "introuvable" },
  {
    // Two ministries of the published list (day 8, by slugMinistere), in the order of their page.
    chemin: "/ministeres/comparer/ministere-de-l-interieur/ministere-de-la-culture",
    famille: "comparaison de deux ministères",
    attendu: "introuvable",
  },
  {
    chemin: "/ministeres/comparer/ministere-de-la-culture",
    famille: "comparaison, un ministère choisi",
    attendu: "introuvable",
  },
  {
    chemin: "/ministeres/comparer/aller?a=ministere-de-la-culture&b=ministere-de-l-interieur",
    famille: "envoi de deux ministères vers leur comparaison, et ancienne adresse à paramètres",
    attendu: "introuvable",
  },
  {
    chemin: "/ministeres/ministere-de-la-culture",
    famille: "page d'un ministère, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  { chemin: "/territoires", famille: "carte des territoires", attendu: "introuvable" },
  { chemin: "/regions/53-bretagne", famille: "pages des régions", attendu: "introuvable" },
  { chemin: "/departements/35-ille-et-vilaine", famille: "pages des départements", attendu: "introuvable" },
  { chemin: "/communes/35238-rennes", famille: "pages des communes", attendu: "introuvable" },
  {
    chemin: "/communes/35238-rennes",
    famille: "page d'une commune, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  {
    chemin: "/groupements/243500139-rennes-metropole",
    famille: "pages des groupements de communes",
    attendu: "introuvable",
  },
  { chemin: "/societes/celeste", famille: "pages des sociétés", attendu: "introuvable" },
  {
    chemin: "/societes/celeste",
    famille: "page d'une société, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  // The views a record page's query leads to (lib/vues.ts), computed on demand: the same address with its key, then the
  // view's own address, which the routing sends the first to.
  {
    chemin: "/radiographie/impots.gouv.fr?mode=expert",
    famille: "vue experte d'une fiche de domaine",
    attendu: "introuvable",
  },
  {
    chemin: "/vues/societes/celeste?page=2",
    famille: "vue d'une société, adresse propre de la vue",
    attendu: "introuvable",
  },
  {
    chemin: "/radiographie/impots.gouv.fr",
    famille: "fiche d'un domaine, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  // The English pages: one real address of each English family, behind a closed door as every other.
  { chemin: "/en", famille: "accueil anglais", attendu: "introuvable" },
  { chemin: "/en", famille: "accueil anglais, navigation interne", attendu: "introuvable", entetes: RSC },
  { chemin: "/en/radiographie/impots.gouv.fr", famille: "fiches anglaises des domaines", attendu: "introuvable" },
  {
    chemin: "/en/radiographie/impots.gouv.fr",
    famille: "fiche anglaise d'un domaine, navigation interne",
    attendu: "introuvable",
    entetes: RSC,
  },
  { chemin: "/en/ministeres", famille: "pages anglaises de données", attendu: "introuvable" },
  { chemin: "/en/pays/etats-unis", famille: "pages anglaises des pays", attendu: "introuvable" },
  { chemin: "/en/methode", famille: "pages anglaises de textes", attendu: "introuvable" },
  { chemin: "/en/questions-frequentes", famille: "pages anglaises de réponses (questions)", attendu: "introuvable" },
  { chemin: "/en/citer", famille: "pages anglaises de réponses (citer)", attendu: "introuvable" },
  {
    chemin: "/en/credits",
    famille: "ancienne adresse anglaise des crédits, fondus dans les sources",
    attendu: "introuvable",
  },
  // The English pages made for each key (an operator, a ministry, a day, a territory, a comparison) and the English legal
  // notices, whose French twins have their own address above: one real address each. The
  // English lists and texts are sampled by « /en/ministeres » and « /en/methode ».
  { chemin: "/en/societes/celeste", famille: "pages anglaises des sociétés", attendu: "introuvable" },
  {
    chemin: "/en/radiographie/impots.gouv.fr?mode=expert",
    famille: "vue experte anglaise d'une fiche",
    attendu: "introuvable",
  },
  // The page prepared at build for a domain that ends in « .gouv.fr », at the address the routing sends its own to.
  {
    chemin: "/preparees/radiographie/impots.gouv.fr",
    famille: "page préparée d'une fiche de domaine, adresse interne",
    attendu: "introuvable",
  },
  {
    chemin: "/en/preparees/radiographie/impots.gouv.fr",
    famille: "page préparée anglaise d'une fiche de domaine, adresse interne",
    attendu: "introuvable",
  },
  {
    chemin: "/en/ministeres/ministere-de-la-culture",
    famille: "pages anglaises des ministères",
    attendu: "introuvable",
  },
  { chemin: "/en/regions/53-bretagne", famille: "pages anglaises des régions", attendu: "introuvable" },
  {
    chemin: "/en/departements/35-ille-et-vilaine",
    famille: "pages anglaises des départements",
    attendu: "introuvable",
  },
  {
    chemin: "/en/groupements/243500139-rennes-metropole",
    famille: "pages anglaises des groupements de communes",
    attendu: "introuvable",
  },
  { chemin: "/en/journal/2026-11-21", famille: "jours anglais du journal", attendu: "introuvable" },
  { chemin: "/en/communes/35238-rennes", famille: "pages anglaises des communes", attendu: "introuvable" },
  {
    chemin: "/en/ministeres/comparer/ministere-de-l-interieur/ministere-de-la-culture",
    famille: "comparaison anglaise de deux ministères",
    attendu: "introuvable",
  },
  {
    chemin: "/en/ministeres/comparer/aller?a=ministere-de-la-culture&b=ministere-de-l-interieur",
    famille: "envoi anglais de deux ministères vers leur comparaison",
    attendu: "introuvable",
  },
  { chemin: "/en/mentions-legales", famille: "mentions légales anglaises", attendu: "introuvable" },
  { chemin: "/en/recherche/index.json", famille: "index anglais de recherche", attendu: "introuvable" },
  { chemin: "/recherche", famille: "dossier de l'index de recherche, sans page", attendu: "introuvable" },
  { chemin: "/en/recherche", famille: "dossier anglais de l'index de recherche, sans page", attendu: "introuvable" },
  { chemin: "/en/journal/flux.xml", famille: "flux Atom anglais du journal", attendu: "introuvable" },
  { chemin: "/en/page-qui-n-existe-pas", famille: "pages anglaises inconnues", attendu: "introuvable" },
  { chemin: "/page-qui-n-existe-pas", famille: "navigation interne de Next.js", attendu: "introuvable", entetes: RSC },
  { chemin: "/page-qui-n-existe-pas", famille: "préchargement", attendu: "introuvable", entetes: PRECHARGEMENT },
  {
    chemin: "/page-qui-n-existe-pas",
    famille: "préchargement par segments",
    attendu: "introuvable",
    entetes: PRECHARGEMENT_SEGMENTS,
  },
  // Without the RSC header, the firewall's permanent rule refuses it at Vercel (403); the build, without a
  // firewall, answers 404: either is a refusal.
  { chemin: "/page-qui-n-existe-pas?_rsc=porte", famille: "requêtes internes de Next.js", attendu: "refusee" },
  { chemin: CHEMIN_FERME, famille: "cible de la porte", attendu: "introuvable" },
  { chemin: CHEMIN_FERME, famille: "cible de la porte, navigation interne", attendu: "introuvable", entetes: RSC },
  { chemin: "/globe/carte.json", famille: "fichiers publics hors de la page d'attente", attendu: "introuvable" },
  {
    chemin: "/globe/carte.json",
    famille: "fichier public, préchargement",
    attendu: "introuvable",
    entetes: PRECHARGEMENT,
  },
  { chemin: "/_next/image?url=%2Ficon.svg&w=64&q=75", famille: "images optimisées", attendu: "refusee" },
  { chemin: "/ROBOTS.TXT", famille: "liste blanche en capitales", attendu: "introuvable", laisseeParLaRegle: true },
  {
    chemin: "/_NEXT/STATIC/x.js",
    famille: "liste blanche en capitales",
    attendu: "introuvable",
    laisseeParLaRegle: true,
  },
  {
    chemin: "/_next/static/x.js",
    famille: "fichier du build inexistant",
    attendu: "introuvable",
    laisseeParLaRegle: true,
  },
  // A path that climbs out of the build's folder: the rule lets each through.
  // A browser and fetch() resolve « .. » and « %2e%2e » before sending (WHATWG URL), so the first two ask /qualite;
  // « ..%2f » is sent as it is. Each must answer the door's 404, whatever the platform makes of it.
  {
    chemin: "/_next/static/../../qualite",
    famille: "chemin qui remonte",
    attendu: "introuvable",
    laisseeParLaRegle: true,
  },
  {
    chemin: "/_next/static/%2e%2e/%2e%2e/qualite",
    famille: "chemin qui remonte, points encodés",
    attendu: "introuvable",
    laisseeParLaRegle: true,
  },
  {
    chemin: "/_next/static/..%2f..%2fqualite",
    famille: "chemin qui remonte, barres encodées",
    attendu: "introuvable",
    laisseeParLaRegle: true,
  },
];
