// The key pages read every day as a search engine reads them (scripts/controle/pages-cles.ts), and what the days in a row
// ask for. The whole check, against a made-up site, is in tests/controle-script.test.ts.
import { describe, expect, it } from "vitest";
import { PLANS as PLANS_DU_SITE } from "@/lib/referencement";
import { CHEMINS_FERMES_A_TOUS, radiographiesPermises } from "@/lib/robots-ia";
import {
  ecartsDeLaPage,
  gesteDuJour,
  lireSuivi,
  PAGES_CLES,
  PLANS,
  REFUSEE,
  suiviDuJour,
  type PageServie,
  type Suivi,
} from "../scripts/controle/pages-cles";
import { lecteurDeRobots, MOTEURS } from "../scripts/lib/robots-groupes";

const ORIGINE = "https://sovermap.example";
const annonces = {
  origine: ORIGINE,
  plans: [`<url><loc>${ORIGINE}/methode</loc><lastmod>2026-12-23</lastmod></url>`],
  robots: "User-agent: *\nAllow: /\nDisallow: /vues/\n",
};
const canonique = (href: string) => `<link rel="canonical" href="${href}"/>`;
const servie = (change: Partial<PageServie> = {}): PageServie => ({
  statut: 200,
  mitigee: null,
  erreur: null,
  robots: null,
  texte: `<head>${canonique(`${ORIGINE}/methode`)}</head>`,
  ...change,
});
const ecarts = (change: Partial<PageServie> = {}, dit = annonces) => ecartsDeLaPage("/methode", servie(change), dit);

describe("a key page, as a search engine reads it", () => {
  it("is open when it answers, gives its own address, and is announced and allowed", () => {
    expect(ecarts()).toEqual([]);
    // A tag that says « index » closes nothing.
    expect(ecarts({ texte: `<meta name="robots" content="index, follow"/>${servie().texte}` })).toEqual([]);
  });

  it("is closed by its status, by its own word, in the page or beside it, and by another address", () => {
    expect(ecarts({ statut: 404 })).toEqual(["répond 404"]);
    expect(ecarts({ statut: 308 })).toEqual(["répond 308"]);
    expect(ecarts({ statut: 0, texte: "" })).toEqual(["ne répond pas"]);
    const horsIndex = ["se dit hors des index"];
    expect(ecarts({ texte: `<meta name="robots" content="noindex, follow"/>${servie().texte}` })).toEqual(horsIndex);
    expect(ecarts({ robots: "noindex" })).toEqual(horsIndex);
    expect(ecarts({ robots: "none" })).toEqual(horsIndex);
    expect(ecarts({ texte: canonique(`${ORIGINE}/en/methode`) })).toEqual(["donne une autre adresse canonique"]);
    expect(ecarts({ texte: "" })).toEqual(["ne donne pas son adresse canonique"]);
  });

  it("is closed when no sitemap holds it, whole, or when robots.txt refuses it to one engine", () => {
    // An address that only begins like it is another page.
    const autre = { ...annonces, plans: [`<url><loc>${ORIGINE}/methode/ancienne</loc></url>`] };
    expect(ecarts({}, autre)).toEqual(["n'est dans aucun plan du site"]);
    const pourBing = { ...annonces, robots: `${annonces.robots}\nUser-agent: bingbot\nDisallow: /methode\n` };
    expect(ecarts({}, pourBing)).toEqual(["est fermée par robots.txt à bingbot"]);
    const pourTous = { ...annonces, robots: "User-agent: *\nDisallow: /" };
    expect(ecarts({}, pourTous)?.[0]).toMatch(/Googlebot, bingbot, Applebot, DuckDuckBot, Qwantbot, YandexBot$/);
  });

  it("is not judged when Vercel answers in its place: a check of the browser, too many requests, a paused project", () => {
    expect(ecarts({ statut: 403, mitigee: "challenge" })).toBeNull();
    expect(ecarts({ statut: 429 })).toBeNull();
    expect(ecarts({ statut: 503, erreur: "DEPLOYMENT_PAUSED" })).toBeNull();
    expect(ecarts({ statut: 503 })).toEqual(["répond 503"]);
  });

  it("is closed when the firewall refuses it: an engine would meet the same refusal", () => {
    expect(ecarts({ statut: 403, mitigee: "deny" })).toEqual([REFUSEE]);
    expect(ecarts({ statut: 403 })).toEqual(["répond 403"]);
  });
});

describe("the twenty key pages", () => {
  it("are twenty addresses, in both languages, read with the site's own sitemaps", () => {
    expect(new Set(PAGES_CLES).size).toBe(20);
    expect(PAGES_CLES.filter((a) => a === "/en" || a.startsWith("/en/")).length).toBeGreaterThanOrEqual(3);
    expect([...PLANS]).toEqual(Object.values(PLANS_DU_SITE));
  });

  it("are open to every search engine in the robots.txt that the site gives", () => {
    const permises = radiographiesPermises([]).map((c) => `Allow: ${c}`);
    const fermes = CHEMINS_FERMES_A_TOUS.map((c) => `Disallow: ${c}`);
    const peutLire = lecteurDeRobots(["User-agent: *", "Allow: /", ...permises, ...fermes].join("\n"));
    for (const moteur of MOTEURS)
      expect(
        PAGES_CLES.filter((adresse) => !peutLire(moteur, adresse)),
        moteur,
      ).toEqual([]);
    // The reading is a real one: a page that the site keeps out of the engines' way is refused.
    expect(peutLire("Googlebot", "/communes/01001-a")).toBe(false);
  });
});

describe("the days in a row", () => {
  /** A day's reading: /methode closed (true), open (false), or null when nothing is known of it; the home is open. */
  const lues = (fermee: boolean | null, pourquoi = "répond 404") =>
    new Map<string, string[] | null>([
      ["/", []],
      ["/methode", fermee === null ? null : fermee ? [pourquoi] : []],
    ]);
  /** The memory after those days, with the new deployment started on the day that asks for it, as the check does. */
  const suivre = (...jours: [string, boolean | null][]) => {
    let suivi: Suivi | null = null;
    const gestes: string[] = [];
    for (const [jour, fermee] of jours) {
      suivi = suiviDuJour(suivi, lues(fermee), jour);
      const { geste } = gesteDuJour(suivi, lues(fermee));
      if (geste === "relancer") suivi.relance = jour;
      gestes.push(geste);
    }
    return { fermees: suivi?.fermees, relance: suivi?.relance, gestes };
  };

  it("count a page closed once a day, and one missed check does not break the row", () => {
    expect(suivre(["2026-12-24", true]).fermees).toEqual({ "/methode": 1 });
    expect(suivre(["2026-12-24", true], ["2026-12-24", true]).fermees).toEqual({ "/methode": 1 });
    expect(suivre(["2026-12-24", true], ["2026-12-25", true]).fermees).toEqual({ "/methode": 2 });
    expect(suivre(["2026-12-24", true], ["2026-12-26", true]).fermees).toEqual({ "/methode": 2 });
    // Three days later, nobody knows what the page was in between.
    expect(suivre(["2026-12-24", true], ["2026-12-27", true]).fermees).toEqual({ "/methode": 1 });
    // A memory of the future is no memory.
    expect(suivre(["2026-12-25", true], ["2026-12-24", true]).fermees).toEqual({ "/methode": 1 });
  });

  it("start again once the page is open, and wait while nothing can be said of it", () => {
    expect(suivre(["2026-12-24", true], ["2026-12-25", false]).fermees).toEqual({});
    expect(suivre(["2026-12-24", true], ["2026-12-25", null]).fermees).toEqual({ "/methode": 1 });
    expect(suivre(["2026-12-24", null]).fermees).toEqual({});
  });

  it("ask for nothing, then for one new deployment, then for an issue; open again, all is forgotten", () => {
    const { gestes, relance } = suivre(
      ["2026-12-24", true],
      ["2026-12-25", true],
      // The same day, the new deployment has not had its time yet.
      ["2026-12-25", true],
      ["2026-12-26", true],
      ["2026-12-27", true],
      ["2026-12-28", false],
      ["2026-12-29", true],
      ["2026-12-30", true],
    );
    expect(gestes).toEqual(["rien", "relancer", "rien", "signaler", "signaler", "rien", "rien", "relancer"]);
    expect(relance).toBe("2026-12-30");
  });

  it("ask for nothing on a day when no closed page was seen", () => {
    expect(suivre(["2026-12-24", true], ["2026-12-25", true], ["2026-12-26", null]).gestes[2]).toBe("rien");
    // The new deployment was refused by GitHub the day before: it is tried again when the page is seen closed, not before.
    const refusee: Suivi = { jour: "2026-12-25", fermees: { "/methode": 2 }, relance: null };
    expect(gesteDuJour(suiviDuJour(refusee, lues(null), "2026-12-26"), lues(null)).geste).toBe("rien");
    expect(gesteDuJour(suiviDuJour(refusee, lues(true), "2026-12-26"), lues(true)).geste).toBe("relancer");
  });

  it("never deploy twice for one closure, however long nothing could be read in between", () => {
    const { gestes } = suivre(
      ["2026-12-24", true],
      ["2026-12-25", true],
      ["2026-12-26", true],
      // Two days without a check at all, then the page is closed still.
      ["2026-12-29", true],
      ["2026-12-30", true],
      ["2026-12-31", null],
      ["2027-01-09", true],
      ["2027-01-10", true],
    );
    expect(gestes).toEqual(["rien", "relancer", "signaler", "rien", "signaler", "rien", "rien", "signaler"]);
  });

  it("deploy nothing for a refusal of the firewall, which a deployment does not lift: an issue says it", () => {
    const refusee = lues(true, REFUSEE);
    const deuxieme = suiviDuJour(suiviDuJour(null, refusee, "2026-12-24"), refusee, "2026-12-25");
    expect(gesteDuJour(deuxieme, refusee)).toEqual({ geste: "signaler", pages: ["/methode"] });
  });

  it("name only the pages closed since two days at least", () => {
    const hier: Suivi = { jour: "2026-12-24", fermees: { "/methode": 1 }, relance: null };
    const jour = new Map([
      ["/", ["répond 500"]],
      ["/methode", ["répond 404"]],
    ]);
    expect(gesteDuJour(suiviDuJour(hier, jour, "2026-12-25"), jour)).toEqual({
      geste: "relancer",
      pages: ["/methode"],
    });
  });

  it("are read from the file kept from the day before, and from nothing else", () => {
    const garde: Suivi = { jour: "2026-12-24", fermees: { "/methode": 1 }, relance: null };
    expect(lireSuivi(JSON.stringify(garde))).toEqual(garde);
    for (const texte of [
      "",
      "null",
      "[]",
      "{",
      JSON.stringify({ ...garde, jour: "hier" }),
      JSON.stringify({ ...garde, fermees: null }),
      JSON.stringify({ ...garde, fermees: { "/methode": 0 } }),
      JSON.stringify({ ...garde, fermees: { "/methode": "2" } }),
    ])
      expect(lireSuivi(texte), texte).toBeNull();
    expect(lireSuivi(JSON.stringify({ ...garde, relance: 3 }))?.relance).toBeNull();
  });
});
