// What every page prepared at build says to a search engine, and what a reader finds behind each of its links: checked in
// the HTML the build wrote, all the pages together, so that a defect is seen before it is published (docs/referencement.md).
// Each page has one title, one description, one heading, one robots rule and one canonical address, its own; its versions
// name each other; its structured data says what the page shows; its links lead somewhere, without a detour; the sitemaps
// offer the pages an index may hold, and only them. Pure: scripts/lib/construction.ts reads the build. Messages in French.
import { chemin as cheminDe, type Langue, LANGUES } from "../../lib/i18n/langue";
import { TITRE_MAX } from "../../lib/i18n/navigateur-entete";
import { lecteurDeRobots } from "./robots-groupes";

/** What the HTML of a page says. */
export type PageLue = {
  /** Its public address, without the origin: « /en/ministeres ». */
  chemin: string;
  /** The language its address announces, then the one its document says. */
  langue: Langue;
  lang: string | null;
  titres: string[];
  descriptions: string[];
  robots: string[];
  canoniques: string[];
  /** Its versions: the language (« x-default » included) and the address of each. */
  versions: [langue: string, adresse: string][];
  /** The card of a shared link: each property with its values. */
  carte: ReadonlyMap<string, string[]>;
  grandsTitres: string[];
  /** Its blocks of structured data, as written. */
  blocs: string[];
  liens: string[];
  ancres: ReadonlySet<string>;
  /** The addresses of its images that have no text, not even an empty one. */
  imagesSansTexte: string[];
  /** What it shows, without a space, to look for a text whatever the markup inside. */
  texte: string;
};

/** The whole site as built, and what surrounds the pages. */
export type SiteConstruit = {
  origine: string;
  pages: ReadonlyMap<string, PageLue>;
  /** Does an address that is not a prepared page answer: a file, a feed, a page computed at its first visit? */
  repond: (chemin: string) => boolean;
  /** Does an address only send elsewhere? */
  redirige: (chemin: string) => boolean;
  /** Is a file served at this address? */
  fichier: (chemin: string) => boolean;
  /** The sitemaps, as written, and robots.txt. */
  plans: readonly string[];
  robots: string;
};

/** The lengths of a description that a result shows. */
const DESCRIPTION = [50, 180] as const;

/** The search engines the site is written for. */
const MOTEURS = ["Googlebot", "bingbot", "Applebot", "DuckDuckBot", "Qwantbot", "YandexBot"];

const ENTITES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'" };
/** A piece of text that React wrote, its few entities undone. */
const decode = (html: string): string => html.replace(/&(#?\w+);/g, (tout, nom: string) => ENTITES[nom] ?? tout);
/** The text of a piece of HTML: what follows each of its tags. */
const texteDe = (html: string): string => {
  const [debut = "", ...morceaux] = html.split("<");
  return decode([debut, ...morceaux.map((m) => m.slice(m.indexOf(">") + 1))].join(""));
};
/** A text without its spaces, whatever they are: the markup inside a sentence never hides it. */
export const serre = (texte: string): string => texte.replace(/\s+/g, "");

const BALISE = /<([a-zA-Z][\w-]*)((?:\s+[^\s"'<>/=]+(?:="[^"]*")?)*)\s*\/?>/g;
const ATTRIBUT = /([^\s"'<>/=]+)(?:="([^"]*)")?/g;

/** The attributes of a tag, their names in lower case. */
function attributs(brut: string): ReadonlyMap<string, string> {
  return new Map([...brut.matchAll(ATTRIBUT)].map((m) => [(m[1] ?? "").toLowerCase(), decode(m[2] ?? "")]));
}

/** A page without its scripts and its styles, as React writes them: they are no part of what it says. */
export function sansCode(html: string): string {
  const gardes: string[] = [];
  let place = 0;
  for (;;) {
    const debuts = ["<script", "<style"].map((balise) => html.indexOf(balise, place)).filter((i) => i !== -1);
    if (debuts.length === 0) return gardes.join("") + html.slice(place);
    const debut = Math.min(...debuts);
    gardes.push(html.slice(place, debut));
    const fin = html.indexOf(html.startsWith("<script", debut) ? "</script>" : "</style>", debut);
    if (fin === -1) return gardes.join("");
    place = html.indexOf(">", fin) + 1;
  }
}

/** The words of a piece of page: what is left once every tag is out. */
export const texteSeul = (html: string): string =>
  html
    .split("<")
    .map((morceau, i) => (i === 0 ? morceau : morceau.slice(morceau.indexOf(">") + 1)))
    .join("");

export function lirePage(chemin: string, html: string): PageLue {
  const blocs = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1] ?? "",
  );
  const net = sansCode(html);
  const finTete = net.indexOf("</head>");
  const tete = net.slice(0, finTete);
  const corps = net.slice(finTete);
  const page = {
    lang: null as string | null,
    descriptions: [] as string[],
    robots: [] as string[],
    canoniques: [] as string[],
    versions: [] as [string, string][],
    liens: [] as string[],
    imagesSansTexte: [] as string[],
  };
  const carte = new Map<string, string[]>();
  const ancres = new Set<string>();
  for (const [, nom = "", brut = ""] of net.matchAll(BALISE)) {
    const a = attributs(brut);
    const id = a.get("id");
    if (id !== undefined) ancres.add(id);
    const contenu = a.get("content") ?? "";
    const adresse = a.get("href") ?? "";
    if (nom === "html") page.lang = a.get("lang") ?? null;
    else if (nom === "meta" && a.get("name") === "description") page.descriptions.push(contenu);
    else if (nom === "meta" && a.get("name") === "robots") page.robots.push(contenu);
    else if (nom === "meta" && a.has("property")) {
      const cle = a.get("property") ?? "";
      carte.set(cle, [...(carte.get(cle) ?? []), contenu]);
    } else if (nom === "link" && a.get("rel") === "canonical") page.canoniques.push(adresse);
    else if (nom === "link" && a.get("rel") === "alternate" && a.has("hreflang"))
      page.versions.push([a.get("hreflang") ?? "", adresse]);
    else if (nom === "a" && a.has("href")) page.liens.push(adresse);
    else if (nom === "img" && !a.has("alt")) page.imagesSansTexte.push(a.get("src") ?? "?");
  }
  return {
    chemin,
    langue: LANGUES.find((l) => l !== "fr" && (chemin === `/${l}` || chemin.startsWith(`/${l}/`))) ?? "fr",
    ...page,
    titres: [...tete.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/g)].map((m) => decode(m[1] ?? "")),
    carte,
    grandsTitres: [...corps.matchAll(/<h1[\s>][\s\S]*?<\/h1>/g)].map((m) => texteDe(m[0]).trim()),
    blocs,
    ancres,
    texte: serre(texteDe(corps)),
  };
}

/** May an index hold the page? */
export const estALIndex = (p: PageLue): boolean => !p.robots.some((r) => /\bnoindex\b/.test(r));

/** An address of the site without its origin, its query and its anchor; null when it leads out of the site. */
function interne(origine: string, adresse: string): { chemin: string; ancre: string } | null {
  if (!adresse.startsWith("/") && adresse !== origine && !adresse.startsWith(`${origine}/`)) return null;
  const relative = adresse.startsWith("/") ? adresse : adresse.slice(origine.length) || "/";
  const [sansAncre = "", ancre = ""] = relative.split("#");
  return { chemin: sansAncre.split("?")[0] || "/", ancre };
}

type Noeud = Readonly<Record<string, unknown>>;
/** Every object of a block of structured data, the block itself first. */
function noeuds(valeur: unknown): Noeud[] {
  if (Array.isArray(valeur)) return valeur.flatMap(noeuds);
  if (typeof valeur !== "object" || valeur === null) return [];
  return [valeur as Noeud, ...Object.values(valeur).flatMap(noeuds)];
}
const mot = (n: Noeud, cle: string): string => (typeof n[cle] === "string" ? n[cle] : "");

/** What a page's structured data gets wrong: the breadcrumb and the questions say what the page shows, word for word. */
function ecartsDesDonnees(p: PageLue, site: SiteConstruit): string[] {
  const ecarts: string[] = [];
  for (const bloc of p.blocs) {
    let lu: unknown;
    try {
      lu = JSON.parse(bloc);
    } catch {
      ecarts.push("des données structurées ne se lisent pas");
      continue;
    }
    for (const n of noeuds(lu)) {
      for (const cle of ["url", "item", "logo", "mainEntityOfPage"]) {
        const ici = interne(site.origine, mot(n, cle));
        if (ici !== null && !site.pages.has(ici.chemin) && !site.repond(ici.chemin) && !site.fichier(ici.chemin))
          ecarts.push(`ses données structurées nomment une adresse qui ne répond pas : ${ici.chemin}`);
      }
      if (n["@type"] === "BreadcrumbList") {
        const etapes = noeuds(n["itemListElement"]).filter((e) => e["@type"] === "ListItem");
        if (etapes.length < 2 || etapes.some((e, i) => e["position"] !== i + 1))
          ecarts.push("son fil d’Ariane structuré n’est pas une suite de deux étapes au moins");
        for (const e of etapes)
          if (!p.texte.includes(serre(mot(e, "name"))) || mot(e, "name") === "")
            ecarts.push(`son fil d’Ariane structuré dit « ${mot(e, "name")} », que la page ne montre pas`);
        const fin = etapes.at(-1);
        if (fin !== undefined && mot(fin, "item") !== p.canoniques[0])
          ecarts.push("son fil d’Ariane structuré ne finit pas à son adresse");
      }
      if (n["@type"] === "Question") {
        const reponse = noeuds(n["acceptedAnswer"])[0];
        for (const dit of [mot(n, "name"), reponse === undefined ? "" : mot(reponse, "text")])
          if (dit === "" || !p.texte.includes(serre(texteDe(dit))))
            ecarts.push(`ses données structurées disent « ${dit.slice(0, 60)}… », que la page ne montre pas`);
      }
    }
  }
  return ecarts;
}

/** What the versions of a page get wrong: they name each other, and an index may hold both or neither. */
function ecartsDesVersions(p: PageLue, site: SiteConstruit): string[] {
  const absolue = (chemin: string) => `${site.origine}${chemin}`;
  const francais = p.langue === "fr" ? p.chemin : p.chemin.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  const attendues = [...LANGUES.map((l) => [l, absolue(cheminDe(l, francais))]), ["x-default", absolue(francais)]];
  const jumelles = LANGUES.filter((l) => l !== p.langue).map((l) => site.pages.get(cheminDe(l, francais)));
  if (p.versions.length === 0)
    return estALIndex(p) && jumelles.some((j) => j !== undefined && estALIndex(j))
      ? ["elle ne nomme pas son autre version, que l’index peut garder"]
      : [];
  const ecarts = JSON.stringify(p.versions) === JSON.stringify(attendues) ? [] : ["ses versions sont mal nommées"];
  for (const j of jumelles) {
    if (j === undefined) ecarts.push("elle nomme une version qui n’existe pas");
    else if (estALIndex(j) !== estALIndex(p)) ecarts.push("une seule de ses versions peut entrer à l’index");
    else if (JSON.stringify(j.versions) !== JSON.stringify(p.versions)) ecarts.push("ses versions ne se répondent pas");
  }
  return ecarts;
}

/** What the links of a page get wrong: an unknown address, a detour, an anchor that is not there. */
function ecartsDesLiens(p: PageLue, site: SiteConstruit): string[] {
  return [...new Set(p.liens)].flatMap((lien) => {
    if (lien.startsWith("#"))
      return lien === "#" || p.ancres.has(lien.slice(1)) ? [] : [`une ancre n’existe pas : ${lien}`];
    const ici = interne(site.origine, lien);
    if (ici === null) return [];
    if (site.redirige(ici.chemin)) return [`un lien fait un détour : ${lien}`];
    const cible = site.pages.get(ici.chemin);
    if (cible === undefined)
      return site.repond(ici.chemin) || site.fichier(ici.chemin) ? [] : [`un lien est mort : ${lien}`];
    // A fragment that carries a value (« #e=… », the globe’s view) is read by a script: it names no place of the page.
    return ici.ancre === "" || ici.ancre.includes("=") || cible.ancres.has(ici.ancre)
      ? []
      : [`une ancre n’existe pas : ${lien}`];
  });
}

/** Every defect of one page, in French. */
export function ecartsDePage(p: PageLue, site: SiteConstruit): string[] {
  const ecarts: string[] = [];
  const adresse = `${site.origine}${p.chemin}`;
  const un = (valeurs: readonly string[], quoi: string): string => {
    if (valeurs.length !== 1 || valeurs[0] === "") ecarts.push(`${quoi} : ${valeurs.length} au lieu d’une valeur`);
    return valeurs[0] ?? "";
  };
  const titre = un(p.titres, "titre d’onglet");
  // A name longer than the room is the whole title: never cut (lib/titre-onglet.ts).
  if (titre.length > TITRE_MAX && titre !== p.grandsTitres[0])
    ecarts.push(`son titre d’onglet a ${titre.length} caractères`);
  const description = un(p.descriptions, "description");
  if (description.length < DESCRIPTION[0] || description.length > DESCRIPTION[1])
    ecarts.push(`sa description a ${description.length} caractères`);
  un(p.grandsTitres, "grand titre");
  un(p.robots, "règle robots");
  if (un(p.canoniques, "adresse canonique") !== adresse) ecarts.push("son adresse canonique n’est pas la sienne");
  if (p.lang !== p.langue) ecarts.push(`son document se dit en « ${p.lang ?? "?"} »`);
  const carte = (cle: string) => un(p.carte.get(cle) ?? [], cle);
  if (carte("og:url") !== adresse) ecarts.push("sa carte de partage n’a pas son adresse");
  if (carte("og:title") !== titre || carte("og:description") !== description)
    ecarts.push("sa carte de partage ne dit pas la même chose qu’elle");
  if (carte("og:image:alt") === "" || !site.fichier(interne(site.origine, carte("og:image"))?.chemin ?? ""))
    ecarts.push("son image de partage manque, ou n’a pas de texte");
  for (const image of p.imagesSansTexte) ecarts.push(`une image n’a pas de texte : ${image}`);
  return [...ecarts, ...ecartsDesVersions(p, site), ...ecartsDesDonnees(p, site), ...ecartsDesLiens(p, site)];
}

/** The addresses of a sitemap, each with its day, if any, and its versions. */
function adressesDuPlan(plan: string): { adresse: string; jour: string | null; versions: [string, string][] }[] {
  return [...plan.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, bloc = ""]) => ({
    adresse: decode(/<loc>([^<]*)<\/loc>/.exec(bloc)?.[1] ?? ""),
    jour: /<lastmod>([^<]*)<\/lastmod>/.exec(bloc)?.[1] ?? null,
    versions: [...bloc.matchAll(/hreflang="([^"]*)" href="([^"]*)"/g)].map((m): [string, string] => [
      m[1] ?? "",
      decode(m[2] ?? ""),
    ]),
  }));
}

/** What the sitemaps get wrong against the pages, both ways, then what robots.txt closes of them. */
function ecartsDesPlans(site: SiteConstruit): string[] {
  const ecarts: string[] = [];
  const annoncees = site.plans.flatMap(adressesDuPlan);
  const permis = lecteurDeRobots(site.robots);
  const vues = new Set<string>();
  for (const { adresse, jour, versions } of annoncees) {
    const chemin = interne(site.origine, adresse)?.chemin ?? "?";
    const page = site.pages.get(chemin);
    const dit = (ecart: string) => ecarts.push(`${chemin} : ${ecart}`);
    if (vues.has(chemin)) dit("deux fois dans les plans du site");
    vues.add(chemin);
    if (page === undefined) dit("dans un plan du site, sans page préparée");
    else {
      if (!estALIndex(page)) dit("dans un plan du site, mais fermée à l’index");
      if (versions.length > 0 && JSON.stringify(versions) !== JSON.stringify(page.versions))
        dit("le plan du site et la page ne nomment pas les mêmes versions");
      const dates = page.blocs.flatMap((b) => [...b.matchAll(/"dateModified":"([^"]*)"/g)].map((m) => m[1]));
      if (dates.some((d) => d !== jour))
        dit(`le plan du site dit ${jour ?? "aucune date"}, la page ${dates.join(", ")}`);
    }
    if (jour !== null && !/^\d{4}-\d{2}-\d{2}$/.test(jour)) dit(`date mal écrite : ${jour}`);
    for (const m of MOTEURS) if (!permis(m, chemin)) dit(`robots.txt la ferme à ${m}`);
  }
  for (const p of site.pages.values())
    if (estALIndex(p) && !vues.has(p.chemin))
      ecarts.push(`${p.chemin} : ouverte à l’index, mais absente des plans du site`);
  return ecarts;
}

/** Two pages that an index may hold never have the same title nor the same description, in one language. */
function doublons(site: SiteConstruit): string[] {
  const vus = new Map<string, string>();
  return [...site.pages.values()].filter(estALIndex).flatMap((p) =>
    (["titres", "descriptions"] as const).flatMap((quoi) => {
      const cle = `${p.langue}|${quoi}|${p[quoi][0] ?? ""}`;
      const deja = vus.get(cle);
      if (deja === undefined) vus.set(cle, p.chemin);
      return deja === undefined
        ? []
        : [`${p.chemin} : ${quoi === "titres" ? "même titre" : "même description"} que ${deja}`];
    }),
  );
}

/** The pages that an index may hold and that no other prepared page leads to: a reader only finds them by the search. */
export function pagesSansLien(site: SiteConstruit): string[] {
  const menees = new Set<string>();
  for (const p of site.pages.values())
    for (const lien of p.liens) {
      const ici = interne(site.origine, lien);
      if (ici !== null && ici.chemin !== p.chemin) menees.add(ici.chemin);
    }
  return [...site.pages.values()].filter((p) => estALIndex(p) && !menees.has(p.chemin)).map((p) => p.chemin);
}

/** Every defect of the site, each with the address of its page. */
export function ecartsDuSite(site: SiteConstruit): string[] {
  return [
    ...[...site.pages.values()].flatMap((p) => ecartsDePage(p, site).map((e) => `${p.chemin} : ${e}`)),
    ...doublons(site),
    ...ecartsDesPlans(site),
  ];
}
