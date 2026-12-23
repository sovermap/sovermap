// The check of every prepared page (scripts/lib/audit-pages.ts) on a small made-up site: a sound one has no defect, and each
// defect the search engines would meet is seen, one by one.
import { describe, expect, it } from "vitest";
import { ecartsDuSite, lirePage, pagesSansLien, type SiteConstruit } from "../scripts/lib/audit-pages";

const ORIGINE = "https://sovermap.example";
const EN = "/en/ministeres";

type Reglages = {
  titre?: string;
  description?: string;
  robots?: string;
  canonique?: string;
  corps?: string;
  versions?: string;
  fil?: string;
};

const versionsDe = (francais: string) =>
  [
    ["fr", francais],
    ["en", francais === "/" ? "/en" : `/en${francais}`],
    ["x-default", francais],
  ]
    .map(([langue, adresse]) => `<link rel="alternate" hrefLang="${langue}" href="${ORIGINE}${adresse}"/>`)
    .join("");
const DESCRIPTION = "Une description assez longue pour dire ce que contient cette page du site.";

/** A page of the site, sound unless said: its address, its French one, its name. */
function html(chemin: string, francais: string, nom: string, r: Reglages = {}): string {
  const titre = r.titre ?? `${nom} · Sovermap`;
  const description = r.description ?? `${nom}. ${DESCRIPTION}`;
  const adresse = r.canonique ?? `${ORIGINE}${chemin}`;
  const fil =
    r.fil ??
    JSON.stringify({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${ORIGINE}/` },
        { "@type": "ListItem", position: 2, name: nom, item: `${ORIGINE}${chemin}` },
      ],
    });
  return [
    `<!DOCTYPE html><html lang="${chemin.startsWith("/en") ? "en" : "fr"}"><head><title>${titre}</title>`,
    `<meta name="description" content="${description}"/><meta name="robots" content="${r.robots ?? "index, follow"}"/>`,
    `<link rel="canonical" href="${adresse}"/>${r.versions ?? versionsDe(francais)}`,
    `<meta property="og:url" content="${adresse}"/><meta property="og:title" content="${titre}"/>`,
    `<meta property="og:description" content="${description}"/>`,
    `<meta property="og:image" content="${ORIGINE}/partage/accueil.png"/><meta property="og:image:alt" content="Une image"/>`,
    `</head><body><nav><a href="/">Accueil</a><a href="/ministeres">Ministères</a><a href="${EN}">English</a></nav>`,
    `<h1 id="haut">${nom}</h1><p>${nom}</p><script type="application/ld+json">${fil}</script>${r.corps ?? ""}</body></html>`,
  ].join("");
}

const NOMS = { "/": "Accueil du site", "/en": "Home page", "/ministeres": "Ministères", [EN]: "Ministries" };
type Chemin = keyof typeof NOMS;

/** The made-up site, with the settings of some of its pages. */
function site(reglages: Partial<Record<Chemin, Reglages>> = {}, autour: Partial<SiteConstruit> = {}): SiteConstruit {
  const chemins = Object.keys(NOMS) as Chemin[];
  const pages = chemins.map((c) => {
    const francais = c.replace(/^\/en(?=\/|$)/, "") || "/";
    return lirePage(c, html(c, francais, NOMS[c], reglages[c]));
  });
  return {
    origine: ORIGINE,
    pages: new Map(pages.map((p) => [p.chemin, p])),
    repond: (c) => c === "/journal/flux.xml",
    redirige: (c) => c === "/glossaire",
    fichier: (c) => c === "/partage/accueil.png",
    plans: [`<urlset>${chemins.map((c) => `<url><loc>${ORIGINE}${c}</loc></url>`).join("")}</urlset>`],
    robots: "User-agent: *\nAllow: /\n",
    ...autour,
  };
}

describe("the check of every prepared page", () => {
  it("finds nothing to say of a sound site, a home page's addresses with and without a slash included", () => {
    expect(ecartsDuSite(site())).toEqual([]);
    const liens = '<a href="/journal/flux.xml">Flux</a><a href="#haut">Haut</a><a href="/ministeres#haut">M</a>';
    expect(
      ecartsDuSite(site({ "/": { corps: `${liens}<a href="${ORIGINE}/">Accueil</a><img src="a.png" alt="">` } })),
    ).toEqual([]);
  });

  it.each<[string, Chemin, Reglages, string]>([
    ["a title the engines cut", "/", { titre: "a".repeat(71) }, "son titre d’onglet a 71 caractères"],
    ["no description worth showing", "/", { description: "Courte." }, "sa description a 7 caractères"],
    [
      "the address of another page",
      "/ministeres",
      { canonique: `${ORIGINE}/` },
      "son adresse canonique n’est pas la sienne",
    ],
    ["a dead link", "/", { corps: '<a href="/nulle-part">x</a>' }, "un lien est mort : /nulle-part"],
    [
      "a link that only sends elsewhere",
      "/",
      { corps: '<a href="/glossaire">x</a>' },
      "un lien fait un détour : /glossaire",
    ],
    [
      "an anchor that is not there",
      "/",
      { corps: '<a href="/ministeres#rien">x</a>' },
      "une ancre n’existe pas : /ministeres#rien",
    ],
    ["an image without a text", "/", { corps: '<img src="/a.png">' }, "une image n’a pas de texte : /a.png"],
    ["two headings", "/", { corps: "<h1>Un autre</h1>" }, "grand titre : 2 au lieu d’une valeur"],
    [
      "no versions, though its twin may enter the index",
      "/",
      { versions: "" },
      "elle ne nomme pas son autre version, que l’index peut garder",
    ],
    ["structured data nobody can read", "/", { fil: "{" }, "des données structurées ne se lisent pas"],
  ])("sees %s", (_, chemin, reglages, attendu) => {
    expect(ecartsDuSite(site({ [chemin]: reglages }))).toContain(`${chemin} : ${attendu}`);
  });

  it("wants the structured data to say what the page shows, at its own address", () => {
    const etape = (position: number, name: string, item: string) => ({
      "@type": "ListItem",
      position,
      name,
      item: `${ORIGINE}${item}`,
    });
    const fil = JSON.stringify({
      "@type": "BreadcrumbList",
      itemListElement: [etape(1, "Accueil", "/"), etape(2, "Un nom que la page ne montre pas", "/ministeres")],
    });
    expect(ecartsDuSite(site({ "/": { fil } }))).toEqual([
      "/ : son fil d’Ariane structuré dit « Un nom que la page ne montre pas », que la page ne montre pas",
      "/ : son fil d’Ariane structuré ne finit pas à son adresse",
    ]);
    const question = (texte: string) => ({
      corps: `<h2>Qui ?</h2><p>Une <b>réponse</b> entière.</p><script type="application/ld+json">${JSON.stringify({
        "@type": "FAQPage",
        mainEntity: [{ "@type": "Question", name: "Qui ?", acceptedAnswer: { "@type": "Answer", text: texte } }],
      })}</script>`,
    });
    expect(ecartsDuSite(site({ "/": question("Une réponse entière.") }))).toEqual([]);
    expect(ecartsDuSite(site({ "/": question("Une autre réponse.") }))).toHaveLength(1);
  });

  it("holds the sitemaps to the pages, both ways, and robots.txt to the engines", () => {
    expect(ecartsDuSite(site({ "/ministeres": { robots: "noindex, follow" } }))).toEqual(
      expect.arrayContaining([
        "/ministeres : dans un plan du site, mais fermée à l’index",
        "/ministeres : une seule de ses versions peut entrer à l’index",
      ]),
    );
    const plans = [`<urlset><url><loc>${ORIGINE}/</loc></url><url><loc>${ORIGINE}/partie</loc></url></urlset>`];
    expect(ecartsDuSite(site({}, { plans }))).toEqual([
      "/partie : dans un plan du site, sans page préparée",
      ...["/en", "/ministeres", EN].map((c) => `${c} : ouverte à l’index, mais absente des plans du site`),
    ]);
    const robots = "User-agent: *\nAllow: /\nDisallow: /ministeres\n";
    expect(ecartsDuSite(site({}, { robots }))).toHaveLength(6);
  });

  it("wants the date of a sitemap to be the page's", () => {
    const fil = JSON.stringify({ "@type": "WebPage", url: `${ORIGINE}/`, dateModified: "2026-12-22" });
    const plans = (jour: string) => [site().plans[0]?.replace("</loc>", `</loc><lastmod>${jour}</lastmod>`) ?? ""];
    expect(ecartsDuSite(site({ "/": { fil } }, { plans: plans("2026-12-22") }))).toEqual([]);
    expect(ecartsDuSite(site({ "/": { fil } }, { plans: plans("2026-12-23") }))).toEqual([
      "/ : le plan du site dit 2026-12-23, la page 2026-12-22",
    ]);
  });

  it("names two pages that say the same thing, and the pages nothing leads to", () => {
    const meme = { titre: "Le même titre", description: DESCRIPTION };
    expect(ecartsDuSite(site({ "/": meme, "/ministeres": meme }))).toEqual([
      "/ministeres : même titre que /",
      "/ministeres : même description que /",
    ]);
    expect(pagesSansLien(site())).toEqual(["/en"]);
  });
});
