import { expect, type Page, test } from "@playwright/test";
import { telephone } from "./appareil";

// The weight budget of each family of pages: what a visitor's browser receives for the code of the page
// (scripts, style sheet, fonts, images), counted as it travels (compressed), until the page is settled (network idle, the
// globe's live scene ready or kept static). A change that makes a family heavier than its budget fails the CI: the page is
// then lightened, or the budget is raised in the same pull request, with its reason. The data a page
// shows (its document, the JSON it fetches) depends on the day's data, not on the code: it is measured on the real site
// (Lighthouse), not here on the made-up state.
//
// The budgets are the measured weights of 10/12/2026 with a margin of about 8 % (the next chunk of a library, a new
// icon). Sizes are in thousands of bytes (ko). The style sheet budget rose from 11 to 12.5 ko on 12/12/2026 (Brume
// geste: 11.6 ko measured, 10.0 before; the finish of the plates, keys, rules and the pointer light, no new request).
// The journal's font budget rose from 50 to 65 ko on 14/12/2026: the figures' font is preloaded on every page, so
// that no page changes after its first paint. The style sheet budget rose from 12.5 to 14.5 ko on 17/12/2026 (one
// style sheet for every family): the choices for the home (the way in, the arrows), the menu (a bar with its column
// of keys, a full-screen panel) and the map of the territories (round medallions, compact controls) measured 13.9 ko
// in every family. The script budget of the regions and departments rose from 163 to 172 ko on 23/12/2026 (166.9
// measured): the browser draws their map itself, from the code it has, instead of reading the drawing a second time in
// the page. The document of a region weighs 29 ko instead of 56, and a click on a link to it 4.5 ko instead of 48.
// The home's fell from 325 to 320 (311.4 measured), and an operator's from 157 to 156 (154.4 measured: the page no longer
// carries the globe's texts for the field above its list). The home's fell again from 320 to 190 ko the same day (179.6
// measured, 312.8 before): the globe is drawn by the site's own code, a few hundred lines, without a 3D library.
// The style sheet budget rose from 14.5 to 17 ko on 25/12/2026 (16.5 measured, one sheet for every family): the tables that
// fold on a phone, the thread of a chain and the head of the pages. The home as a whole weighs 19 ko less than before.

type Budget = { js: number; css: number; polices: number; images: number };
// Fonts: the two weights of the monospace are preloaded on every page since 16/12/2026 (app/fonts.ts).
type Famille = { nom: string; chemin: string; budget: Budget; sceneVivante?: boolean };

const FAMILLES: readonly Famille[] = [
  // The home: the page's own code, the drawing of the live globe with it (its map is data, asked for once the page is loaded).
  { nom: "accueil", chemin: "/", budget: { js: 190, css: 17, polices: 80, images: 0 }, sceneVivante: true },
  {
    nom: "accueil (anglais)",
    chemin: "/en",
    budget: { js: 190, css: 17, polices: 80, images: 0 },
    sceneVivante: true,
  },
  {
    nom: "ministère",
    chemin: "/ministeres/ministere-de-l-exemple",
    budget: { js: 155, css: 17, polices: 80, images: 0 },
  },
  { nom: "société", chemin: "/societes/hebergeur-fr", budget: { js: 156, css: 17, polices: 80, images: 0 } },
  { nom: "région", chemin: "/regions/53-bretagne", budget: { js: 172, css: 17, polices: 80, images: 0 } },
  {
    nom: "département",
    chemin: "/departements/35-ille-et-vilaine",
    budget: { js: 172, css: 17, polices: 80, images: 0 },
  },
  {
    nom: "radiographie",
    chemin: "/radiographie/service.example",
    budget: { js: 155, css: 17, polices: 80, images: 0 },
  },
  { nom: "journal", chemin: "/journal", budget: { js: 155, css: 17, polices: 80, images: 0 } },
];

const ko = (octets: number): number => Math.round(octets / 100) / 10;

/** What the page's code weighs once it is settled, by kind, as it travels. */
async function peser(
  page: Page,
  origine: string,
  chemin: string,
  sceneVivante: boolean,
): Promise<Record<keyof Budget | "tiers", number>> {
  const mesures: Promise<[string, number, string]>[] = [];
  page.on("response", (reponse) => {
    const requete = reponse.request();
    mesures.push(
      requete
        .sizes()
        .then((t): [string, number, string] => [requete.resourceType(), t.responseBodySize, reponse.url()]),
    );
  });
  await page.goto(chemin, { waitUntil: "networkidle" });
  if (sceneVivante)
    await expect(page.locator(".scene")).not.toHaveAttribute("data-etat", "attente", { timeout: 20_000 });
  await page.waitForLoadState("networkidle");
  const total = { js: 0, css: 0, polices: 0, images: 0, tiers: 0 };
  for (const [type, octets, url] of await Promise.all(mesures)) {
    if (new URL(url).origin !== origine) total.tiers += 1;
    if (type === "script") total.js += octets;
    else if (type === "stylesheet") total.css += octets;
    else if (type === "font") total.polices += octets;
    else if (type === "image") total.images += octets;
  }
  return total;
}

test.describe("le poids de chaque famille de pages", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "les tailles reçues ne se lisent que dans Chromium");
  test.describe.configure({ mode: "serial" });

  for (const f of FAMILLES) {
    test(`${f.nom} reste dans son budget`, async ({ page, baseURL }, info) => {
      const m = await peser(
        page,
        new URL(baseURL ?? "http://127.0.0.1:3101").origin,
        f.chemin,
        f.sceneVivante === true,
      );
      const lu = { js: ko(m.js), css: ko(m.css), polices: ko(m.polices), images: ko(m.images) };
      // The weights measured are written in the report, whatever the result: the next budget is read there.
      const ligne = `${f.nom} (${info.project.name}) : ${JSON.stringify(lu)}`;
      info.annotations.push({ type: "poids", description: ligne });
      console.log(`poids : ${ligne}`);
      expect(m.tiers, "aucune requête vers un autre site").toBe(0);
      for (const nature of ["js", "css", "polices", "images"] as const) {
        expect(
          lu[nature],
          `${f.nom}, ${nature} : ${lu[nature]} ko pour un budget de ${f.budget[nature]} ko`,
        ).toBeLessThanOrEqual(f.budget[nature]);
      }
    });
  }
});

// What a click asks the server for: the page it opens, once. Under a finger nothing is loaded ahead (there is no time for
// it between the touch and the click), so the click makes one request; under a mouse the page is loaded ahead in two parts,
// what its route is made of and what it shows, and the click makes none (components/design/Prechargement.tsx). The code that
// the page alone needs (the map and its outlines, the globe and the search) is asked for with it, never after its answer, and
// never twice (components/design/preparer.ts).
const TRAJETS = [
  { de: "/", vers: "/ministeres", lien: 'main a[href="/ministeres"]' },
  { de: "/", vers: "/territoires", lien: 'main a[href="/territoires"]' },
  { de: "/methode", vers: "/", lien: 'header a[href="/"]' },
];
test.describe("ce qu'un clic demande au serveur", () => {
  // Firefox also tells as a request a file it reads again from its own cache, and its tap opens no link.
  test.skip(({ browserName }) => browserName === "firefox", "les demandes au serveur ne s'y lisent pas");
  for (const { de, vers, lien: selecteur } of TRAJETS) {
    test(`de ${de} à ${vers} : la page une seule fois, et son code avec elle`, async ({ page }, info) => {
      await page.goto(de);
      if (de === "/")
        await expect(page.locator(".scene")).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 20_000 });
      const lien = page.locator(selecteur).filter({ visible: true }).first();
      await lien.scrollIntoViewIfNeeded();
      await page.waitForLoadState("networkidle");
      const demandes: { url: string; code: boolean }[] = [];
      page.on("request", (r) => {
        // The browser reads the site's icon again at each page: it has it already (lib/cache.ts).
        if (!new URL(r.url()).pathname.startsWith("/icon"))
          demandes.push({ url: r.url(), code: r.resourceType() === "script" });
      });
      const estLaPage = (d: { url: string }) => new URL(d.url).pathname === vers;
      let avant = 0;
      if (telephone(info)) await lien.tap();
      else {
        await lien.hover();
        await expect.poll(() => demandes.filter(estLaPage).length).toBe(2);
        await page.waitForLoadState("networkidle");
        avant = demandes.length;
        await lien.click();
      }
      await page.waitForURL((u) => u.pathname === vers);
      await expect(page.locator("h1")).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(demandes.filter(estLaPage), "la page").toHaveLength(telephone(info) ? 1 : 2);
      const permises = telephone(info) ? demandes.findIndex(estLaPage) : avant;
      expect(
        demandes.slice(permises).filter((d) => d.code),
        "du code demandé après la page",
      ).toEqual([]);
      const adresses = demandes.map((d) => d.url);
      expect(new Set(adresses).size, adresses.join("\n")).toBe(adresses.length);
    });
  }
});
