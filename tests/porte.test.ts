import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it } from "vitest";
import { redirections } from "../lib/anciennes-adresses";
import { fr } from "../lib/i18n/fr";
import { CHEMIN_CLE_INDEXNOW } from "../lib/indexnow";
import {
  ADRESSES_PORTE,
  type Attendu,
  CHEMIN_FERME,
  FAMILLES_A_VALEUR,
  REECRITURE_ENCODEE,
  REECRITURE_ENCODEE_ANGLAISE,
  REECRITURES_DOSSIER_DE_RECHERCHE,
  reecritures,
  reecrituresPorte,
} from "../lib/porte";
import { securityTxt } from "../lib/securite-txt";
import { indexingOpen, sitePublic } from "../lib/site";
import { ecartsPorte, SIGNES_DE_DONNEES } from "../scripts/lib/porte-controle";

// The rewrite of a closed door, matched the way Next.js matches a rewrite: its own path matcher, in strict mode
// (next/dist/server/lib/router-utils/filesystem.js). The e2e tests and probe:prod check the real answers.
const [regle] = reecrituresPorte({});
const correspond =
  regle === undefined ? () => false : getPathMatch(regle.source, { strict: true, removeUnnamedParams: true });
const fermee = (chemin: string) => correspond(chemin) !== false;
/** The door's target, as a name: no file, folder or route may ever carry it. */
const CIBLE = CHEMIN_FERME.slice(1);

describe("the production door (brief of chantier 2, A.6)", () => {
  it("opens only on the exact value SITE_PUBLIC=open", () => {
    expect(sitePublic({ SITE_PUBLIC: "open" })).toBe(true);
    for (const valeur of [undefined, "", "OPEN", "open ", " open", "1", "true", "yes", "closed", "ouvert"]) {
      expect(sitePublic({ SITE_PUBLIC: valeur }), String(valeur)).toBe(false);
    }
  });

  it("keeps search engines out unless the door is open AND SITE_INDEXING=open", () => {
    expect(indexingOpen({ SITE_PUBLIC: "open", SITE_INDEXING: "open" })).toBe(true);
    expect(indexingOpen({ SITE_INDEXING: "open" })).toBe(false);
    expect(indexingOpen({ SITE_PUBLIC: "closed", SITE_INDEXING: "open" })).toBe(false);
    expect(indexingOpen({ SITE_PUBLIC: "open", SITE_INDEXING: "closed" })).toBe(false);
    expect(indexingOpen({})).toBe(false);
  });

  it("rewrites nothing when open, and one rule, to an address nothing can serve, when closed", () => {
    expect(reecrituresPorte({ SITE_PUBLIC: "open" })).toEqual([]);
    expect(reecrituresPorte({ SITE_PUBLIC: "" })).toHaveLength(1);
    expect(regle?.destination).toBe(CHEMIN_FERME);
    // One segment whose name starts with « _ »: a private folder of the App Router, never a route.
    expect(CHEMIN_FERME).toMatch(/^\/_[a-z-]+$/);
    // Nothing in public/ starts with the target's name: on Vercel, the suffixes of Next.js' internal requests (.rsc,
    // .prefetch.rsc, .segments/…) are added after the door, so a file « _porte-fermee.rsc » would answer them.
    expect(readdirSync("public").filter((nom) => nom.toLowerCase().startsWith(CIBLE))).toEqual([]);
  });

  it("leaves no other way around the door: no proxy, no other rewrite", async () => {
    // A proxy (formerly « middleware ») runs before the door; afterFiles and fallback rewrites run after the file
    // system and could take the target; a rewrite of vercel.json runs on the platform. Adding one means reviewing the
    // door first (lib/porte.ts).
    for (const nom of ["proxy", "middleware"]) {
      for (const fichier of [".ts", ".tsx", ".js", ".mjs"].flatMap((ext) => [`${nom}${ext}`, `src/${nom}${ext}`])) {
        expect(existsSync(fichier), fichier).toBe(false);
      }
    }
    const config = (await import("../next.config")).default;
    expect(await config.rewrites?.()).toEqual({ beforeFiles: reecritures(), afterFiles: [], fallback: [] });
    // The merged pages' redirects (chantier 5, F) exist behind an open door only: none says a page ever existed.
    expect(await config.redirects?.()).toEqual(redirections());
    expect(redirections({})).toEqual([]);
    expect(reecritures({})).toEqual([
      ...reecrituresPorte({}),
      REECRITURE_ENCODEE,
      REECRITURE_ENCODEE_ANGLAISE,
      ...REECRITURES_DOSSIER_DE_RECHERCHE,
    ]);
    expect(reecritures({ SITE_PUBLIC: "open" })).toEqual([
      REECRITURE_ENCODEE,
      REECRITURE_ENCODEE_ANGLAISE,
      ...REECRITURES_DOSSIER_DE_RECHERCHE,
    ]);
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as Record<string, unknown>;
    expect(Object.keys(vercel).filter((cle) => ["rewrites", "routes"].includes(cle))).toEqual([]);
  });

  it("finds no dynamic segment, nor a folder named after the target, at the root of the site", () => {
    // Route groups « (x) » and parallel routes « @x » add no segment to the address: their children are at the root.
    const segmentsALaRacine = (dossier: string): string[] =>
      readdirSync(dossier, { withFileTypes: true })
        .filter((entree) => entree.isDirectory())
        .flatMap((entree) =>
          /^[(@]/.test(entree.name) ? segmentsALaRacine(join(dossier, entree.name)) : [entree.name],
        );
    const segments = segmentsALaRacine("app");
    const dynamiques = segments.filter((nom) => nom.startsWith("["));
    expect(dynamiques, "un segment dynamique à la racine prendrait la cible de la porte pour une valeur").toEqual([]);
    // A folder « %5Fporte-fermee » is a real route at /_porte-fermee (an encoded « _ » is not a private folder).
    const decode = (nom: string) => {
      try {
        return decodeURIComponent(nom).toLowerCase();
      } catch {
        return nom.toLowerCase();
      }
    };
    expect(segments.filter((nom) => decode(nom).startsWith(CIBLE))).toEqual([]);
  });

  it("lets the waiting page's addresses through", () => {
    for (const chemin of [
      "/",
      "/robots.txt",
      "/sitemap.xml",
      "/icon.svg",
      "/licenses/manrope-OFL.txt",
      "/licenses/chakra-petch-OFL.txt",
      "/.well-known/security.txt",
      "/_next/static/chunks/0dwdep2qwupfl.css",
      "/_next/static/media/manrope_latin_wght_normal.woff2",
      "/_next/webpack-hmr",
    ]) {
      expect(fermee(chemin), chemin).toBe(false);
    }
  });

  it("closes every other address", () => {
    for (const chemin of [
      "/globe/monde.json",
      "/site/www.impots.gouv.fr",
      "/ministeres",
      "/api/etat",
      "/_next/image",
      "/_next/static",
      "/_next/staticx/a.js",
      "/_next/data/x.json",
      "/robots.txt.bak",
      "/robots.txtx",
      "/sitemap-0.xml",
      "/sitemaps/index.xml",
      "/icon.svg.map",
      "/licenses/a/b.txt",
      "/licenses/manrope-OFL.txt.gz",
      "/donnees/etat.json",
      "/recherche/index.json",
      "/territoires/communes.json",
      "/opengraph-image",
      "/favicon.ico",
      "/_porte-fermee",
      "/porte-fermee",
      "/index.rsc",
      "/.well-known/security.txt.bak",
      "/.well-known/security.txtx",
      "/.well-known/",
      "/.well-known/change-password",
      "/security.txt",
      "/llms.txt",
      "/llms-full.txt",
      CHEMIN_CLE_INDEXNOW,
    ]) {
      expect(fermee(chemin), chemin).toBe(true);
    }
  });

  it("agrees with the addresses that probe:prod and the e2e tests ask", () => {
    for (const adresse of ADRESSES_PORTE) {
      const chemin = adresse.chemin.split("?")[0] ?? adresse.chemin;
      const parLaRegle =
        (adresse.attendu === "introuvable" || adresse.attendu === "refusee") && !adresse.laisseeParLaRegle;
      expect(fermee(chemin), adresse.chemin).toBe(parLaRegle);
    }
  });

  it("checks each answer the way probe:prod does", () => {
    const adresse = (attendu: Attendu) => ({ chemin: "/x", famille: "essai", attendu });
    const reponse = (status: number, contentType: string, texte = "") => ({ status, contentType, texte });
    expect(ecartsPorte(adresse("refusee"), reponse(400, "text/plain", "INVALID_IMAGE_OPTIMIZE_REQUEST"))).toEqual([]);
    expect(ecartsPorte(adresse("refusee"), reponse(404, "text/html", fr.notFound.title))).toEqual([]);
    expect(ecartsPorte(adresse("refusee"), reponse(200, "image/png"))).toHaveLength(2);
    expect(ecartsPorte(adresse("introuvable"), reponse(404, "text/html", `<h1>${fr.notFound.title}</h1>`))).toEqual([]);
    expect(ecartsPorte(adresse("introuvable"), reponse(200, "text/html", "<h1>Atlas</h1>"))).toHaveLength(2);
    expect(ecartsPorte(adresse("robots-ferme"), reponse(200, "text/plain", "User-Agent: *\nDisallow: /\n"))).toEqual(
      [],
    );
    expect(ecartsPorte(adresse("robots-ferme"), reponse(200, "text/plain", "User-Agent: *\nAllow: /\n"))).toHaveLength(
      2,
    );
    expect(ecartsPorte(adresse("plan-vide"), reponse(200, "application/xml", "<urlset><url>"))).toHaveLength(1);
    expect(ecartsPorte(adresse("fichier"), reponse(200, "text/plain", '{"statut": "preparation"}'))).toHaveLength(1);
    // Data hidden in Next.js' page payload (an escaped string) or written as HTML entities is still seen.
    const page404 = `<h1>${fr.notFound.title}</h1>`;
    const echappee = `${page404}<script>self.__next_f.push([1,"{\\"statut\\":\\"ok\\"}"])</script>`;
    const entites = `${page404}<p>{&quot;statut&quot;: &quot;ok&quot;}</p>`;
    expect(ecartsPorte(adresse("introuvable"), reponse(404, "text/html", echappee))).toHaveLength(1);
    expect(ecartsPorte(adresse("introuvable"), reponse(404, "text/html", entites))).toHaveLength(1);
    expect(ecartsPorte(adresse("attente-rsc"), reponse(200, "text/x-component", fr.attente.status))).toEqual([]);
    expect(ecartsPorte(adresse("attente-rsc"), reponse(200, "text/html", "<h1>Atlas</h1>"))).toHaveLength(2);
    // security.txt: the file of the build, then one that expired, one without its contact, an HTML page.
    const securite = securityTxt(new Date());
    expect(ecartsPorte(adresse("security-txt"), reponse(200, "text/plain; charset=utf-8", securite))).toEqual([]);
    const perime = securityTxt(new Date(Date.now() - 400 * 86_400_000));
    expect(ecartsPorte(adresse("security-txt"), reponse(200, "text/plain", perime))).toEqual([
      "/x : la date Expires est passée",
    ]);
    const tropLoin = securityTxt(new Date(Date.now() + 30 * 86_400_000));
    expect(ecartsPorte(adresse("security-txt"), reponse(200, "text/plain", tropLoin))).toHaveLength(1);
    const sansContact = securite.replace(/^Contact:.*$/m, "");
    expect(ecartsPorte(adresse("security-txt"), reponse(200, "text/plain", sansContact))).toEqual([
      "/x : le contact manque",
    ]);
    expect(
      ecartsPorte(adresse("security-txt"), reponse(200, "text/html", `<h1>${fr.notFound.title}</h1>`)),
    ).toHaveLength(4);
  });

  it("keeps every sign of data out of the dictionaries the browser receives (scan:build, 22/11/2026)", () => {
    // The browser's components import lib/i18n/navigateur.ts (with format.ts; plan K), which takes its words from
    // lib/i18n/fr.ts and lib/i18n/en.ts: their whole text is in the files served whatever the door. Words that name the
    // data live in modules only the server reads (fr-donnees.ts, en-donnees.ts; the fresh review of PR 23).
    for (const fichier of [
      "lib/i18n/fr.ts",
      "lib/i18n/en.ts",
      "lib/i18n/langue.ts",
      "lib/i18n/dictionnaire.ts",
      "lib/i18n/navigateur.ts",
      "lib/i18n/format.ts",
    ]) {
      const texte = readFileSync(fichier, "utf8");
      for (const signe of SIGNES_DE_DONNEES) expect(texte, `${fichier} : ${signe.source}`).not.toMatch(signe);
    }
  });
});

describe("the folder of the search index (the 500 of 05/12/2026 on Vercel)", () => {
  const prise = (chemin: string) =>
    REECRITURES_DOSSIER_DE_RECHERCHE.some((r) => getPathMatch(r.source, { strict: true })(chemin) !== false);

  it("sends the two bare folders to the door's target, door open or closed, and never the index itself", () => {
    for (const r of REECRITURES_DOSSIER_DE_RECHERCHE) expect(r.destination).toBe(CHEMIN_FERME);
    expect(prise("/recherche")).toBe(true);
    expect(prise("/en/recherche")).toBe(true);
    for (const chemin of ["/recherche/index.json", "/en/recherche/index.json", "/recherches", "/en", "/"]) {
      expect(prise(chemin), chemin).toBe(false);
    }
  });
});

describe("an encoded segment (the fresh audit of the whole site, G.9)", () => {
  // The French rule and the English one (plan K): the same families, after /en.
  const regles = [REECRITURE_ENCODEE, REECRITURE_ENCODEE_ANGLAISE].map((r) =>
    getPathMatch(r.source, { strict: true, removeUnnamedParams: true }),
  );
  const prise = (chemin: string) => regles.some((encodee) => encodee(chemin) !== false);

  it("never reaches a page whose segment is a value: it goes to the door's target", () => {
    expect(REECRITURE_ENCODEE.destination).toBe(CHEMIN_FERME);
    expect(REECRITURE_ENCODEE_ANGLAISE.destination).toBe(CHEMIN_FERME);
    for (const chemin of [
      "/pays/%65tats-unis",
      "/radiographie/nuage%2Eexample",
      "/radiographie/nuage%2eexample",
      "/societes/hebergeur%2Dfr",
      "/communes/35238-r%C3%A9nnes",
      "/journal/2026-11-2%31",
    ]) {
      expect(prise(chemin), chemin).toBe(true);
      expect(prise(`/en${chemin}`), `/en${chemin}`).toBe(true);
    }
  });

  it("leaves every address of the site as it is, and covers each family whose segment is a value", () => {
    for (const chemin of [
      "/pays/etats-unis",
      "/radiographie/nuage.example",
      "/radiographie/xn--mairie-sr-75a.fr",
      "/societes/hebergeur-fr",
      "/communes/35238-rennes",
      "/ministeres/comparer",
      "/qualite",
      "/",
      "/_next/static/chunks/a.js",
      "/recherche/index.json",
      "/territoires/communes.json",
      "/en",
      "/en/pays/etats-unis",
      "/en/radiographie/nuage.example",
      "/en/recherche/index.json",
    ]) {
      expect(prise(chemin), chemin).toBe(false);
    }
    // The French pages (app/(fr)/, whose addresses are the site's own), and the English ones, the same after /en.
    for (const racine of [join("app", "(fr)"), join("app", "(en)", "en")]) {
      const familles = readdirSync(racine, { withFileTypes: true })
        .filter((e) => e.isDirectory() && readdirSync(join(racine, e.name)).some((n) => n.startsWith("[")))
        .map((e) => e.name)
        .sort();
      expect(familles, racine).toEqual([...FAMILLES_A_VALEUR].sort());
    }
  });
});
