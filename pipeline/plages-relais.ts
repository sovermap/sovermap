// The ranges that a relay (a CDN, a security relay) publishes as its own (docs/sources.md, card 27). An address inside
// them proves that the site goes through that relay (docs/methode.md, couche 9). The files are read from the day's
// sources: they are never copied into the repository, and never republished.
import { estPlage, type FormatDeListe, type PlagesOfficielles } from "./cdn";
import { validerListeFastly } from "./valider";

export type ListeDeRelais = {
  /** The id of the downloaded file (pipeline/telechargements.ts). */
  source: string;
  /** The relay it speaks for (the « id » of referentiels/cdn.json). */
  relais: string;
  url: string;
  format: FormatDeListe;
  frequence: "jour" | "semaine";
  /** Fewer ranges than this: the file is not the list any more, and the last copy serves. */
  auMoins: number;
};

export const LISTES_DES_RELAIS: readonly ListeDeRelais[] = [
  {
    source: "cloudflare-ipv4",
    relais: "cloudflare",
    url: "https://www.cloudflare.com/ips-v4",
    format: "texte",
    frequence: "jour",
    auMoins: 1,
  },
  {
    source: "cloudflare-ipv6",
    relais: "cloudflare",
    url: "https://www.cloudflare.com/ips-v6",
    format: "texte",
    frequence: "jour",
    auMoins: 1,
  },
  {
    source: "fastly",
    relais: "fastly",
    url: "https://api.fastly.com/public-ip-list",
    format: "fastly-json",
    frequence: "jour",
    auMoins: 1,
  },
  // These two change a few times a year: read once a week.
  {
    source: "plages-f5",
    relais: "f5",
    url: "https://www.f5.com/content/dam/f5/geofeed.txt",
    format: "geofeed",
    frequence: "semaine",
    auMoins: 5,
  },
  {
    source: "plages-imperva",
    relais: "imperva",
    url: "https://docs-cybersec-be.thalesgroup.com/api/bundle/z-kb-articles-knowledgebase-support/page/290228110.html",
    format: "article-json",
    frequence: "semaine",
    auMoins: 5,
  },
];

/**
 * A relay's network, not one of its machines nor a continent: from /12 to /24 in IPv4, from /20 to /48 in IPv6. Outside
 * these lengths, a line is something else (the address of a single server, the city of a point of presence, an example
 * of a firewall rule such as « 0.0.0.0/0 ») and says nothing about where a site is served from.
 */
const LONGUEURS = { 4: [12, 24], 6: [20, 48] } as const;
/** The largest file and the longest list read (the largest list read so far has 125 lines, the largest file 21 KB). */
const CARACTERES_AU_PLUS = 1024 * 1024;
const PLAGES_AU_PLUS = 2_000;

function plageDeRelais(brut: string): string | null {
  const plage = brut.trim().toLowerCase();
  if (plage.length > 50 || !estPlage(plage)) return null;
  const [court, long] = LONGUEURS[plage.includes(":") ? 6 : 4];
  const longueur = Number(plage.slice(plage.indexOf("/") + 1));
  return longueur >= court && longueur <= long ? plage : null;
}

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** What each format holds, before the ranges are chosen: texts that may be ranges, never anything else. */
const MORCEAUX: Readonly<Record<FormatDeListe, (corps: string) => string[]>> = {
  texte: (corps) => corps.split(/\r?\n/),
  "fastly-json": (corps) => validerListeFastly(JSON.parse(corps) as unknown),
  // RFC 8805: « prefix,country,region,city,postal » on each line, « # » before a comment.
  geofeed: (corps) => corps.split(/\r?\n/).map((ligne) => ligne.replace(/#.*$/, "").split(",")[0] ?? ""),
  // An article of a documentation portal: its text is HTML inside JSON, and the list is a table of it.
  "article-json": (corps) => {
    const article: unknown = JSON.parse(corps);
    if (!estObjet(article) || typeof article["topic_html"] !== "string") throw new Error("article sans texte");
    return article["topic_html"].split(/<[^<>]*>|\s+/);
  },
};

/** The ranges of a relay's file, each one once; throws when the file is not the list the supplier publishes. */
export function lireListeDeRelais(liste: ListeDeRelais, corps: string): string[] {
  if (corps.length > CARACTERES_AU_PLUS) throw new Error(`${liste.source} : ${corps.length} caractères, trop long`);
  const plages = [
    ...new Set(
      MORCEAUX[liste.format](corps)
        .map(plageDeRelais)
        .filter((p) => p !== null),
    ),
  ];
  if (plages.length < liste.auMoins) throw new Error(`${liste.source} : ${plages.length} plage(s), trop peu`);
  if (plages.length > PLAGES_AU_PLUS) throw new Error(`${liste.source} : ${plages.length} plages, trop`);
  return plages;
}

/**
 * The official ranges of every relay, from the day's files (`lire` gives the text of a source, or null without a copy).
 * A file that does not read is left out: that relay is then recognised by its alias or by its network only.
 */
export function plagesDesRelais(lire: (source: string) => string | null): PlagesOfficielles {
  const plages: PlagesOfficielles = {};
  for (const liste of LISTES_DES_RELAIS) {
    const corps = lire(liste.source);
    if (corps === null) continue;
    let lues: string[];
    try {
      lues = lireListeDeRelais(liste, corps);
    } catch {
      continue;
    }
    const deja = plages[liste.relais];
    plages[liste.relais] = {
      plages: [...(deja?.plages ?? []), ...lues],
      source: deja === undefined ? liste.url : `${deja.source}, ${liste.url}`,
      date: "",
    };
  }
  return plages;
}
