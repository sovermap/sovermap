// The foundations of search-engine indexing (D.7; docs/referencement.md): the robots rule of a page, the sitemaps and
// the site's structured data. Pure: the pages, the sitemap routes and the tests share it.
import type { Viewport } from "next";
import type { EnTeteDePage, EnTeteEcrit } from "@/lib/entete";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";
import { donneesOuvertes as donneesOuvertesEn } from "@/lib/i18n/en-donnees";
import { donneesOuvertes } from "@/lib/i18n/fr-donnees";
import { chemin, cheminFrancais, type Langue, LANGUES } from "@/lib/i18n/langue";
import { ORGANISATION } from "@/lib/donnees/ouvertes";
import { DEPOT } from "@/lib/llms";
import { indexingOpen, sitePublic } from "@/lib/site";

type Env = Readonly<Record<string, string | undefined>>;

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

/**
 * What is written of a page in its <head>, with what the server alone knows: its robots rule (none for a page that found
 * nothing: Next.js writes « noindex » there, and a second rule would contradict it), and whether it names its version in
 * the other language (never behind a closed door: the English pages answer 404 there, lib/porte.ts).
 */
export function enTeteEcrit(entete: EnTeteDePage, env: Env = process.env): EnTeteEcrit {
  const { horsIndex = false, seule = false, flux = false, attente = false, ...reste } = entete;
  const { index, follow } = robotsDe(!horsIndex, env);
  return {
    ...reste,
    ...(entete.adresse === undefined
      ? {}
      : { robots: `${index ? "index" : "noindex"}, ${follow ? "follow" : "nofollow"}` }),
    ...(seule || !sitePublic(env) ? { seule: true } : {}),
    ...(flux ? { flux: true } : {}),
    ...(attente ? { attente: true } : {}),
  };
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

/**
 * A page of a sitemap: its French path, the day of its last confirmed change when the data give it (YYYY-MM-DD), and the
 * languages it is offered in (both, unless said: lib/a-l-index.ts).
 */
export type AdressePlan = { chemin: string; date?: string; langues?: readonly Langue[] };

/** The namespace of the alternates of a page in a sitemap (Google's documentation, « Localized versions »). */
const ESPACE_XHTML = "http://www.w3.org/1999/xhtml";

/**
 * A sitemap: the pages by their absolute canonical addresses, 50,000 at most (the route says when it cuts), in each
 * language they are offered in. A page offered in both is listed twice, each time with the alternates of both and the
 * French one by default (hreflang fr, en and x-default), as the pages themselves name them
 * (components/entete/EnTete.tsx); a page offered in one language names no other.
 */
export function plan(origine: string, adresses: readonly AdressePlan[]): string {
  const absolue = (chemin: string) => echapper(`${origine}${chemin}`);
  const entrees = adresses
    .flatMap((a) => {
      const langues = a.langues ?? LANGUES;
      return langues.map((langue) => ({ ...a, loc: chemin(langue, a.chemin), bilingue: langues.length > 1 }));
    })
    .slice(0, ADRESSES_PAR_PLAN);
  const lignes = entrees.map(({ chemin: cheminFr, loc, date, bilingue }) => {
    const jour = date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `<lastmod>${date}</lastmod>` : "";
    const alternatives = bilingue
      ? [
          ...LANGUES.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${absolue(chemin(l, cheminFr))}"/>`),
          `<xhtml:link rel="alternate" hreflang="x-default" href="${absolue(cheminFr)}"/>`,
        ].join("")
      : "";
    return `<url><loc>${absolue(loc)}</loc>${jour}${alternatives}</url>`;
  });
  const espaces = `xmlns="${ESPACE}"${entrees.some((e) => e.bilingue) ? ` xmlns:xhtml="${ESPACE_XHTML}"` : ""}`;
  return `${ENTETE}\n<urlset ${espaces}>\n${lignes.join("\n")}\n</urlset>\n`;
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
    // lives in the « donnees » branch, which is no downloadable file.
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
 * What a text page (part E) says of itself: its title, its description, its address; for a page kept out of the
 * indexes (the legal notices, which name the publisher), « noindex, follow » once indexing opens.
 * Never the publisher's name: it is in the page's body only.
 */
export function enTeteDeTexte(
  page: { chemin: string; titre: string; description: string; horsIndex?: true },
  langue: Langue = "fr",
): EnTeteDePage {
  const adresse = cheminFrancais(page.chemin);
  return {
    titre: titreDePage(adresse, page.titre, langue),
    description: page.description,
    adresse,
    horsIndex: page.horsIndex === true,
  };
}

/**
 * The structured data of the page of answers (schema.org FAQPage): each question with its answer as plain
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
 * The site's structured data, on the home page: schema.org WebSite (its name and its home
 * page, which Google reads for the site's name, with its alternate name: the name, a dash and the question, in each language) and Organization (Sovermap, the site's address, its logo, its GitHub
 * organization), as the text of a script that is never executed: JSON whose « < » can never close the script. No person
 * is named: the publisher's name is on the legal notices only, out of the indexes.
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
