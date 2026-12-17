// The foundations of search-engine indexing (D.7; docs/referencement.md): the robots rule of a page, the sitemaps and
// the site's structured data. Pure: the pages, the sitemap routes and the tests share it.
import type { Metadata, Viewport } from "next";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";
import { donneesOuvertes as donneesOuvertesEn } from "@/lib/i18n/en-donnees";
import { donneesOuvertes } from "@/lib/i18n/fr-donnees";
import { chemin, cheminFrancais, type Langue, LANGUES } from "@/lib/i18n/langue";
import { ORGANISATION } from "@/lib/donnees/ouvertes";
import { DEPOT } from "@/lib/llms";
import { indexingOpen, origineDuSite, servedVersion, sitePublic } from "@/lib/site";

type Env = Readonly<Record<string, string | undefined>>;

/**
 * The metadata every page of a language shares: its root layout's, and the global 404 page's, which has no layout. The
 * address of the site (metadataBase), the title's pattern (the subject first, « · Sovermap » at the end; the home's own title starts with the name), the robots
 * rule of a page the indexing policy lists, the logo (lib/design/logo.ts, drawn by scripts/design/icones.ts, served from
 * public/ at stable addresses) and the version frozen at build time (next.config.ts), else read now (tests, tools).
 */
export function metadonneesDuSite(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  return {
    metadataBase: new URL(origineDuSite()),
    title: { default: d.meta.accueil, template: d.meta.titre("%s") },
    description: d.site.description,
    // The name the browsers and the engines read for the site itself (chantier 6, H.1).
    applicationName: d.site.name,
    robots: robotsDe(true),
    twitter: { card: "summary_large_image" },
    icons: {
      icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    other: { "sovermap-version": process.env.SOVERMAP_VERSION ?? servedVersion() },
  };
}

/** The viewport of every page: the whole screen, its safe areas included (DESIGN.md § 10). */
export const VIEWPORT: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/**
 * The robots rule of a page: closed to every engine until indexing opens (SITE_INDEXING=open behind an open door);
 * then « index, follow » for a page the indexing policy lists, « noindex, follow » for the others, whose links are
 * still followed (docs/referencement.md).
 */
export function robotsDe(indexable: boolean, env: Env = process.env): { index: boolean; follow: boolean } {
  const ouvert = indexingOpen(env);
  return { index: ouvert && indexable, follow: ouvert };
}

/** At most 50,000 addresses a sitemap (the sitemaps protocol; Google's documentation, read on 22/11/2026). */
export const ADRESSES_PAR_PLAN = 50_000;

/** The sitemaps the index lists, by their paths (spec.md, EX-26). */
export const PLANS = ["/plans/pages.xml", "/plans/radiographies.xml"] as const;

/** The sitemaps are shared an hour by the CDN, and served stale a day while they are read again (D.4). */
export const CACHE_PLANS = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

const ENTETE = '<?xml version="1.0" encoding="UTF-8"?>';
const ESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9";
const echapper = (texte: string) =>
  texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/** The empty sitemap: /sitemap.xml while the site is closed to indexing (lib/porte.ts expects it, door closed). */
export const PLAN_VIDE = `${ENTETE}\n<urlset xmlns="${ESPACE}">\n</urlset>\n`;

/** The index of the sitemaps, by their absolute addresses. */
export function indexDesPlans(origine: string): string {
  const lignes = PLANS.map((chemin) => `<sitemap><loc>${echapper(`${origine}${chemin}`)}</loc></sitemap>`);
  return `${ENTETE}\n<sitemapindex xmlns="${ESPACE}">\n${lignes.join("\n")}\n</sitemapindex>\n`;
}

/** A page of a sitemap: its path, and the day of its last confirmed change when the data give it (YYYY-MM-DD). */
export type AdressePlan = { chemin: string; date?: string };

/** The namespace of the alternates of a page in a sitemap (Google's documentation, « Localized versions »). */
const ESPACE_XHTML = "http://www.w3.org/1999/xhtml";

/**
 * A sitemap: the pages by their absolute canonical addresses, 50,000 at most (the route says when it cuts). Bilingual
 * (plan K): each page in French and in English, both listed, each with the alternates of both and the French one by
 * default (hreflang fr, en and x-default), as the pages themselves name them (alternatesDe).
 */
export function plan(origine: string, adresses: readonly AdressePlan[], bilingue = false): string {
  const absolue = (chemin: string) => echapper(`${origine}${chemin}`);
  const entrees = adresses.flatMap((a) =>
    bilingue ? LANGUES.map((langue) => ({ ...a, loc: chemin(langue, a.chemin) })) : [{ ...a, loc: a.chemin }],
  );
  const lignes = entrees.slice(0, ADRESSES_PAR_PLAN).map(({ chemin: cheminFr, loc, date }) => {
    const jour = date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `<lastmod>${date}</lastmod>` : "";
    const alternatives = bilingue
      ? [
          ...LANGUES.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${absolue(chemin(l, cheminFr))}"/>`),
          `<xhtml:link rel="alternate" hreflang="x-default" href="${absolue(cheminFr)}"/>`,
        ].join("")
      : "";
    return `<url><loc>${absolue(loc)}</loc>${jour}${alternatives}</url>`;
  });
  const espaces = bilingue ? `xmlns="${ESPACE}" xmlns:xhtml="${ESPACE_XHTML}"` : `xmlns="${ESPACE}"`;
  return `${ENTETE}\n<urlset ${espaces}>\n${lignes.join("\n")}\n</urlset>\n`;
}

/**
 * The kinds of page that have a share image (public/partage/<type>.png, and public/partage/en/<type>.png in English:
 * drawn by scripts/design/partage.ts).
 */
export const TYPES_PARTAGE = ["accueil", "radiographie", "ministere", "societe", "pays"] as const;
export type TypePartage = (typeof TYPES_PARTAGE)[number];

/** The locale of each language's Open Graph data. */
const LOCALES: Readonly<Record<Langue, string>> = { fr: "fr_FR", en: "en_GB" };

/** The folder of a language's share images, under public/ (scripts/design/partage.ts): « /partage », « /partage/en ». */
export const dossierPartage = (langue: Langue): string => (langue === "fr" ? "/partage" : `/partage/${langue}`);

/**
 * A page's Open Graph data (D.7): its title and description, and the share image of its kind, a fixed file; in the
 * page's language (plan K).
 */
export function partageDe(
  type: TypePartage,
  titre: string,
  description: string,
  langue: Langue = "fr",
): NonNullable<Metadata["openGraph"]> {
  const d = dictionnaire(langue);
  const t = d.partage[type];
  return {
    type: "website",
    siteName: d.site.name,
    locale: LOCALES[langue],
    title: titre,
    description,
    images: [
      {
        url: `${dossierPartage(langue)}/${type}.png`,
        width: 1200,
        height: 630,
        alt: d.partage.alt(t.etiquette, t.question),
      },
    ],
  };
}

/**
 * A page's addresses (D.7; plan K): its canonical address, in its language, from its French address; and, when it has
 * a version in the other language (`traduite`: an English Radiographie exists for the « État » perimeter only), its
 * alternates in both languages, the French one by default (hreflang fr, en and x-default), the same on both sides.
 * Behind a closed door, no alternate: the English pages answer 404 there (lib/porte.ts).
 */
export function alternatesDe(
  langue: Langue,
  cheminFr: string,
  traduite = true,
  env: Env = process.env,
): NonNullable<Metadata["alternates"]> {
  const canonical = chemin(langue, cheminFr);
  return traduite && sitePublic(env)
    ? { canonical, languages: { fr: cheminFr, en: chemin("en", cheminFr), "x-default": cheminFr } }
    : { canonical };
}

/**
 * The open data's structured data (schema.org Dataset, for Google Dataset Search; D.7): its name, its description, its
 * page, its licence, the day it was last published and its CSV files, as the text of a script that is never executed;
 * in the page's language (plan K).
 */
export function jsonLdDataset(
  origine: string,
  date: string,
  fichiers: readonly { fichier: string; adresse: string }[],
  langue: Langue = "fr",
): string {
  const mots = langue === "en" ? donneesOuvertesEn : donneesOuvertes;
  const donnees = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: mots.jeu,
    description: mots.description,
    url: `${origine}${chemin(langue, "/donnees")}`,
    license: "https://www.etalab.gouv.fr/licence-ouverte-open-licence/",
    isAccessibleForFree: true,
    creator: { "@type": "Organization", name: fr.site.name, url: `${origine}/` },
    dateModified: date,
    // The day the listed files describe (H.3): each is the state of that day, replaced every day; the series of the days
    // lives in the « donnees » branch, which is no downloadable file (the second fresh review).
    temporalCoverage: date.slice(0, 10),
    spatialCoverage: "France",
    distribution: fichiers.flatMap((f) => {
      const format = f.fichier.endsWith(".csv") ? "text/csv" : f.fichier.endsWith(".json") ? "application/json" : null;
      return format === null ? [] : [{ "@type": "DataDownload", encodingFormat: format, contentUrl: f.adresse }];
    }),
  };
  return JSON.stringify(donnees).replace(/</g, "\\u003c");
}

/**
 * The title of a page's tab and of its search results: the one that says what the page holds (« meta.titresDePages »,
 * keyed by its French address), else its own title.
 */
export function titreDePage(chemin: string, titre: string, langue: Langue = "fr"): string {
  return dictionnaire(langue).meta.titresDePages[chemin] ?? titre;
}

/**
 * The metadata of a text page (part E): its title, its description, its canonical address and the Atlas's image, in
 * its language (its address is already the one of its language: lib/i18n/en-textes.ts); for a page kept out of the
 * indexes (the legal notices, which name the publisher: the owner's point 05), « noindex, follow » once indexing opens.
 * Never the publisher's name: it is in the page's body only.
 */
export function metadonneesTexte(
  page: { chemin: string; titre: string; description: string; horsIndex?: true },
  langue: Langue = "fr",
): Metadata {
  const titre = titreDePage(cheminFrancais(page.chemin), page.titre, langue);
  return {
    title: titre,
    description: page.description,
    alternates: alternatesDe(langue, cheminFrancais(page.chemin)),
    openGraph: partageDe("accueil", dictionnaire(langue).meta.titre(titre), page.description, langue),
    ...(page.horsIndex === true ? { robots: robotsDe(false) } : {}),
  };
}

/**
 * The structured data of the page of answers (schema.org FAQPage, chantier 6, F.8): each question with its answer as plain
 * text, as the text of a script that is never executed (its « < » escaped).
 */
export function jsonLdQuestions(questions: readonly { question: string; reponse: string }[]): string {
  const donnees = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: { "@type": "Answer", text: q.reponse },
    })),
  };
  return JSON.stringify(donnees).replace(/</g, "\\u003c");
}

/**
 * The site's structured data, on the home page (brief of chantier 3, H.3): schema.org WebSite (its name and its home
 * page, which Google reads for the site's name, with its alternate name: the name, a dash and the question, in each language) and Organization (Sovermap, the site's address, its logo, its GitHub
 * organization), as the text of a script that is never executed: JSON whose « < » can never close the script. No person
 * is named: the publisher's name is on the legal notices only, out of the indexes (the owner's point 05).
 */
export function jsonLdSite(origine: string, langue: Langue = "fr"): string {
  const organisation = `${origine}/#organisation`;
  const donnees = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: fr.site.name,
        alternateName: [`${fr.site.name} — ${fr.site.question}`, `${en.site.name} — ${en.site.question}`],
        description: (langue === "en" ? en : fr).site.description,
        inLanguage: ["fr", "en"],
        url: `${origine}/`,
        publisher: { "@id": organisation },
      },
      {
        "@type": "Organization",
        "@id": organisation,
        name: fr.site.name,
        description: (langue === "en" ? en : fr).site.definition,
        url: `${origine}/`,
        logo: `${origine}/apple-touch-icon.png`,
        sameAs: [`https://github.com/${ORGANISATION}`, DEPOT],
      },
    ],
  };
  return JSON.stringify(donnees).replace(/</g, "\\u003c");
}
