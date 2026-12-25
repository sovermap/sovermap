import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { formats } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import type { Langue } from "../lib/i18n/langue";
import { saisir, telephone } from "./appareil";

// The territories' map that descends, door and indexing open, on the made-up published state of
// scripts/donnees-essai.ts, on a computer and a Pixel 7. Ille-et-Vilaine (35) has 24 domains, 6 outside the EU: 25 %,
// the last class; Bretagne (53) has 25, 6 outside the EU: 24 % (confirmed or probable); Morbihan (56) and Guadeloupe (971, région
// 01) have one domain each: hatched, no share. Its 23 communes are Rennes and « Commune Exemple 01 » to « 22 ».
const D = { fr: fr.carteTerritoires, en: en.carteTerritoires } as const;
const TERR = { fr: fr.territoires, en: en.territoires } as const;

/** The map's SVG, its panel and the root of the widget. */
const carte = (page: Page) => page.locator(".carte-descente");
const panneau = (page: Page) => page.locator(".carte-panneau");
const svg = (page: Page) => page.locator("svg.carte-terr");
const pret = async (page: Page) => expect(carte(page)).toHaveAttribute("data-pret", "oui");
/** The width of the plane the map shows (its viewBox): the smaller, the closer. */
async function largeurDeVue(page: Page): Promise<number> {
  const [, , w] = ((await svg(page).getAttribute("viewBox")) ?? "").split(" ").map(Number);
  return w ?? 0;
}
/**
 * The width of the view once the map has stopped moving (the framing is animated). Three readings in a row, a quarter of a
 * second apart: on a busy runner a frame can stall for 200 ms, and two equal readings would then be taken mid-animation.
 */
async function vueImmobile(page: Page): Promise<number> {
  let derniere = -1;
  let egales = 0;
  await expect
    .poll(
      async () => {
        const w = await largeurDeVue(page);
        egales = Math.abs(w - derniere) < 0.01 ? egales + 1 : 0;
        derniere = w;
        return egales >= 2;
      },
      { intervals: [250] },
    )
    .toBe(true);
  return derniere;
}
// A button of the panel: never the trail's (« Bretagne » is both a row of the list and a link of the trail).
const bouton = (page: Page, nom: RegExp | string) =>
  panneau(page).getByRole("button", { name: nom }).and(page.locator(":not(.carte-fil-lien)"));
const fil = (page: Page) => panneau(page).getByRole("navigation");
/** What the page says of a territory (the status line's text). */
const dit = (langue: Langue, nom: string, total: number, pourcent: number) =>
  D[langue].commun.chiffre(
    nom,
    D[langue].commun.domaines(total, formats(langue).nombre(total)),
    formats(langue).pourcent(pourcent, 1),
  );
/** The same figures in the bubble under the pointer, on one line. */
const bulleDe = (nom: string, total: number, pourcent: number) =>
  D.fr.commun.bulle(nom, D.fr.commun.domaines(total, formats("fr").nombre(total)), formats("fr").pourcent(pourcent, 1));

/** Requests to another domain and console errors, from the page's opening. */
function surveiller(page: Page, origine: string) {
  const etrangeres: string[] = [];
  const erreurs: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith("http") && url.origin !== origine) etrangeres.push(url.origin);
  });
  page.on("console", (m) => {
    if (m.type() === "error") erreurs.push(m.text());
  });
  return { etrangeres, erreurs };
}

test("carte : colorée sans script, ses classes et ses hachures sont dans le HTML", async ({ browser, baseURL }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? "" });
  const page = await contexte.newPage();
  await page.goto("/territoires");
  // The shapes carry their class of the scale: Bretagne's départements the last one, a département with one domain none.
  await expect(page.locator("#t-35")).toHaveAttribute("data-cr", "4");
  await expect(page.locator("#t-35")).toHaveAttribute("data-cd", "4");
  await expect(page.locator("#t-56")).toHaveAttribute("data-cd", "peu");
  await expect(page.locator("#t-971")).toHaveAttribute("data-cr", "peu");
  // The legend and its reading help, in words; the one list of the régions, with the share of each.
  for (const palier of D.fr.commun.paliers) await expect(page.locator(".legende-classes")).toContainText(palier);
  await expect(page.locator(".legende-classes")).toContainText(D.fr.commun.peu("20"));
  await expect(page.locator(".carte-lire > summary")).toHaveText(fr.carteLire.titre);
  await expect(page.locator("main table")).toHaveCount(0);
  await expect(page.locator("ul.carte-liste")).toHaveCount(1);
  await expect(page.locator(".carte-liste li", { hasText: "Bretagne" })).toContainText(formats("fr").pourcent(24, 1));
  await expect(page.locator(".carte-liste li", { hasText: "Guadeloupe" })).not.toContainText("%");
  // An overseas collectivity that the map does not draw is a row of the same list, a link to its page.
  await expect(page.locator(".carte-liste a[href*='977']")).toHaveCount(1);
  await contexte.close();
});

for (const langue of ["fr", "en"] as const) {
  const racine = langue === "fr" ? "/territoires" : "/en/territoires";
  const t = D[langue];

  test(`carte (${langue}) : un clic choisit sans bouger la carte, descendre est un bouton, « Recentrer » et le fil remontent`, async ({
    page,
    baseURL,
  }) => {
    const { etrangeres, erreurs } = surveiller(page, new URL(baseURL ?? "http://127.0.0.1:3101").origin);
    // This test is about what a choice does to the framing, not about the animation of it: the page writes the final framing
    // at once. A software-drawn browser (the CI, a headless one) can stall for half a second in the last frames of the
    // animation, and two equal readings in a row then pass for a map that has stopped.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(racine);
    await pret(page);
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(t.carte.regions);
    const largeurFrance = await largeurDeVue(page);

    // A click on a shape CHOOSES its région: it is outlined and its figures are in the panel, and the map does not move.
    await page.locator("#t-35").click();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
    await expect(panneau(page).getByRole("status")).toHaveText(dit(langue, "Bretagne", 25, 24));
    await expect(carte(page)).toHaveAttribute("data-zoom", "non");
    await page.waitForTimeout(700);
    expect(await largeurDeVue(page)).toBeCloseTo(largeurFrance, 0);
    await expect(svg(page).locator(".carte-choix-region path")).not.toHaveCount(0);
    // The list is still the régions', the chosen one marked; going down is a button of its own, with its name.
    await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.carte.regions);
    await expect(bouton(page, /^Bretagne/)).toHaveAttribute("aria-current", "true");
    const descendre = bouton(page, t.carte.descendre.departements(formats(langue).nombre(2)));
    await descendre.click();

    // Down one level, on purpose: the map is framed on the région and the list is its départements'.
    await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.carte.departements);
    await expect(bouton(page, /^Ille-et-Vilaine/)).toBeVisible();
    await expect(bouton(page, /^Morbihan/)).toBeVisible();
    await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
    await expect.poll(() => largeurDeVue(page)).toBeLessThan(largeurFrance / 2);
    const largeurRegion = await vueImmobile(page);
    // « Recentrer » has nothing to do while the map is where the level puts it.
    await expect(page.getByRole("button", { name: t.carte.recentrer })).toHaveAttribute("aria-disabled", "true");

    // A département is chosen like a région (outlined, its figures); its communes are one more explicit step.
    await bouton(page, /^Ille-et-Vilaine/).click();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
    await expect(panneau(page).getByRole("status")).toHaveText(dit(langue, "Ille-et-Vilaine", 24, 25));
    await expect(panneau(page).locator(".carte-communes")).toHaveCount(0);
    expect(await largeurDeVue(page)).toBeCloseTo(largeurRegion, 0);
    await bouton(page, t.carte.descendre.communes).click();
    await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(
      t.carte.communes(formats(langue).nombre(23)),
    );
    await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
    const rennes = panneau(page).locator(".carte-communes").getByRole("link", { name: "Rennes" });
    await expect(rennes).toHaveAttribute(
      "href",
      langue === "fr" ? "/communes/35238-rennes" : "/en/communes/35238-rennes",
    );
    const repartition = panneau(page).locator(".repartition-liste");
    await expect(repartition).toContainText(`${t.commun.categories.horsUE}6`);
    await expect(repartition).toContainText(`${t.commun.categories.france}17`);
    await expect(repartition).toContainText(`${t.commun.categories.nonDetermine}1`);
    await expect(repartition).toContainText(`${t.commun.categories.neRepondPas}0`);

    // Moved away, the map is no longer where its level puts it: « Recentrer » wakes up and puts it back (the same level).
    await expect.poll(() => largeurDeVue(page)).toBeLessThan(largeurRegion);
    const largeurDepartement = await vueImmobile(page);
    await page.getByRole("button", { name: t.carte.dezoomer, exact: true }).click();
    await expect.poll(() => largeurDeVue(page)).toBeGreaterThan(largeurDepartement * 1.3);
    const recentrer = page.getByRole("button", { name: t.carte.recentrer });
    await expect(recentrer).not.toHaveAttribute("aria-disabled", "true");
    await recentrer.click();
    await expect.poll(() => largeurDeVue(page)).toBeCloseTo(largeurDepartement, 0);

    // The trail goes back up: the région (its départements, framed on it), then France (the whole map).
    await panneau(page).getByRole("navigation").getByRole("button", { name: "Bretagne" }).click();
    await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.carte.departements);
    await expect.poll(() => largeurDeVue(page)).toBeCloseTo(largeurRegion, 0);
    await panneau(page).getByRole("navigation").getByRole("button", { name: t.carte.racine }).click();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(t.carte.regions);
    await expect.poll(() => largeurDeVue(page)).toBeCloseTo(largeurFrance, 0);
    expect(etrangeres).toEqual([]);
    expect(erreurs).toEqual([]);
  });
}

test("carte : au clavier, le panneau fait ce que fait la carte, et le fil remonte", async ({ page }) => {
  await page.goto("/territoires");
  await pret(page);
  const region = bouton(page, /^Bretagne/);
  await region.focus();
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  // Going down is a button too: Tab leads to it, Enter takes it.
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).focus();
  await page.keyboard.press("Enter");
  await bouton(page, /^Morbihan/).focus();
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Morbihan");
  // One domain only: the share is not told, and the panel says why.
  await expect(panneau(page).getByRole("status")).toHaveText(
    fr.carteTerritoires.commun.chiffrePeu("Morbihan", fr.carteTerritoires.commun.domaines(1, "1")),
  );
  // The trail goes back up to the région, then to France.
  const fil = page.getByRole("navigation", { name: fr.carteTerritoires.carte.fil });
  await fil.getByRole("button", { name: "Bretagne" }).focus();
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  await fil.getByRole("button", { name: fr.carteTerritoires.carte.racine }).focus();
  await page.keyboard.press("Space");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(fr.carteTerritoires.carte.regions);
});

test("carte : à 360 et à 320 px, chaque médaillon a une zone tactile de 44 px de haut et d'au moins 40 px de large", async ({
  page,
}) => {
  for (const largeur of [360, 320]) {
    await page.setViewportSize({ width: largeur, height: 780 });
    await page.goto("/territoires");
    await pret(page);
    const zones = await page.evaluate(() => {
      const touches = [...document.querySelectorAll<HTMLElement>(".carte-medaillon")];
      return touches.map((el) => {
        // elementFromPoint only answers inside the window: bring the key to the middle of it first.
        el.scrollIntoView({ block: "center" });
        const r = el.getBoundingClientRect();
        const y = r.top + r.height / 2;
        // The widest run of points, left and right of the key's centre, that still reach the key.
        const atteint = (x: number) => document.elementFromPoint(x, y)?.closest(".carte-medaillon") === el;
        let gauche = 0;
        while (atteint(r.left + r.width / 2 - gauche - 0.5) && gauche < 60) gauche++;
        let droite = 0;
        while (atteint(r.left + r.width / 2 + droite + 0.5) && droite < 60) droite++;
        return { largeur: gauche + droite, hauteur: r.height };
      });
    });
    expect(zones).toHaveLength(6);
    for (const z of zones) {
      expect(z.hauteur, `à ${largeur} px, la hauteur`).toBeGreaterThanOrEqual(44);
      // At 320 px the keys are 36 px wide and the margins of two keys meet: each keeps at least half of the gap it shares.
      expect(z.largeur, `à ${largeur} px, la zone tactile en largeur`).toBeGreaterThanOrEqual(
        largeur === 360 ? 43 : 40,
      );
    }
  }
});

test("carte : l'outre-mer est en médaillons dans la carte, colorés et cliquables, sans bouton ni vignette en double", async ({
  page,
}) => {
  await page.goto("/territoires");
  await pret(page);
  expect(await page.locator(".carte-outre-mer").count()).toBe(0);
  const medaillon = page.locator('.carte-medaillon[data-medaillon="971"]');
  await expect(medaillon).toBeVisible();
  expect((await medaillon.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  // The five medallions are inside the frame (the plate that holds the map, its legend and its commands).
  const cadre = await page.locator(".carte-zone").boundingBox();
  for (const m of await page.locator(".carte-medaillon").all()) {
    const b = await m.boundingBox();
    expect(b?.x ?? -1).toBeGreaterThanOrEqual((cadre?.x ?? 0) - 1);
    expect((b?.x ?? 0) + (b?.width ?? 0)).toBeLessThanOrEqual((cadre?.x ?? 0) + (cadre?.width ?? 0) + 1);
    expect((b?.y ?? 0) + (b?.height ?? 0)).toBeLessThanOrEqual((cadre?.y ?? 0) + (cadre?.height ?? 0) + 1);
  }
  // Hatched on the map: the fill is the pattern's, not a class of the scale.
  await expect(page.locator("#t-971")).toHaveCSS("fill", /url\(.*hachure-terr.*\)/);
  await medaillon.click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Guadeloupe");
  await expect(panneau(page).getByRole("status")).toHaveText(
    fr.carteTerritoires.commun.chiffrePeu("Guadeloupe", fr.carteTerritoires.commun.domaines(1, "1")),
  );
  await expect(medaillon).toHaveAttribute("data-choisi", "oui");
  await expect(panneau(page).locator(".repartition-liste")).toContainText(
    `${fr.carteTerritoires.commun.categories.horsUE}1`,
  );
  await expect(panneau(page).locator(".repartition .releve-note")).toContainText("20");
  // A choice never moves the map: still the whole of France.
  await expect(carte(page)).toHaveAttribute("data-zoom", "non");
  // Zoomed on a région, the medallions are still there and still a choice.
  await fil(page).getByRole("button", { name: fr.carteTerritoires.carte.racine }).click();
  await page.locator("#t-35").click();
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  await expect(medaillon).toBeVisible();
  await medaillon.click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Guadeloupe");
});

test("carte : les départements gardent leur couleur à toutes les échelles, un choix ne repeint rien", async ({
  page,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const remplissage = (code: string) => page.locator(`#t-${code}`).evaluate((e) => getComputedStyle(e).fill);
  // From the view of France: two départements of one région have each their own colour (Ille-et-Vilaine the last class,
  // Morbihan hatched), not the région's.
  const avant = [await remplissage("35"), await remplissage("56")];
  expect(avant[0]).not.toBe(avant[1]);
  await bouton(page, /^Bretagne/).click();
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  expect([await remplissage("35"), await remplissage("56")]).toEqual(avant);
});

test("carte : la vue ne sort jamais du plan, rien en dessous de la carte au-delà de 48 px, une seule liste", async ({
  page,
}, info) => {
  // A window wide and high enough for long drags: a mouse led by a driver never leaves the window.
  const fenetre = { width: 1920, height: 1400 };
  if (!telephone(info)) await page.setViewportSize(fenetre);
  await page.goto("/territoires");
  await pret(page);
  const vue = async () => {
    const [x = 0, y = 0, w = 0] = ((await svg(page).getAttribute("viewBox")) ?? "").split(" ").map(Number);
    return { x, y, w };
  };
  const plan = await vue();
  const hauteurPlan = ((await svg(page).boundingBox())?.height ?? 0) / ((await svg(page).boundingBox())?.width ?? 1);
  await page.getByRole("button", { name: fr.carteTerritoires.carte.zoomer, exact: true }).click();
  await expect.poll(async () => (await vue()).w).toBeLessThan(plan.w * 0.8);
  await page.getByRole("button", { name: fr.carteTerritoires.carte.zoomer, exact: true }).click();
  await expect.poll(async () => (await vue()).w).toBeLessThan(plan.w * 0.5);
  if (!telephone(info)) {
    const boite = await svg(page).boundingBox();
    const [cx, cy] = [(boite?.x ?? 0) + (boite?.width ?? 0) / 2, (boite?.y ?? 0) + (boite?.height ?? 0) / 2];
    const dedans = (v: number, taille: number) => Math.min(Math.max(v, 2), taille - 3);
    // Dragged far to the four corners, twice up to the edge of the window: the view stays on the plane, never on blank
    // space around it.
    for (const [dx, dy] of [
      [900, 900],
      [-1800, 0],
      [0, -1800],
      [1800, 0],
    ] as const) {
      for (let i = 0; i < 2; i += 1) {
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(dedans(cx + dx, fenetre.width), dedans(cy + dy, fenetre.height), { steps: 4 });
        await page.mouse.up();
      }
      const v = await vue();
      expect(v.x).toBeGreaterThanOrEqual(plan.x - 0.5);
      expect(v.y).toBeGreaterThanOrEqual(plan.y - 0.5);
      expect(v.x + v.w).toBeLessThanOrEqual(plan.x + plan.w + 0.5);
      expect(v.y + v.w * hauteurPlan).toBeLessThanOrEqual(plan.y + plan.w * hauteurPlan + 0.5);
    }
  }
  await expect(page.locator("ul.carte-liste, ul.carte-communes")).toHaveCount(1);
});

for (const largeur of [360, 412, 1366, 1920]) {
  test(`carte : aucune bande vide de plus de 48 px entre la carte et ce qui suit, à ${largeur} px`, async ({
    page,
  }, info) => {
    test.skip(telephone(info), "la largeur est celle du téléphone : les autres sont essayées sur l'ordinateur");
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto("/territoires");
    await pret(page);
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const zone = document.querySelector(".carte-zone")?.getBoundingClientRect();
      const panneau = document.querySelector(".carte-panneau")?.getBoundingClientRect();
      const widget = document.querySelector(".carte-descente");
      const suivant = widget?.closest("section")?.nextElementSibling?.getBoundingClientRect();
      if (!zone || !panneau || !suivant) return null;
      return {
        // Under the map's frame: the panel when it comes under it, nothing when it stands beside it.
        entreLaCarteEtLePanneau: panneau.top >= zone.bottom - 1 ? panneau.top - zone.bottom : 0,
        avantLaSuite: suivant.top - Math.max(zone.bottom, panneau.bottom),
        cote: panneau.top < zone.bottom - 1,
      };
    });
    expect(m, "la carte, son panneau et ce qui suit").not.toBeNull();
    expect(m?.entreLaCarteEtLePanneau ?? 999, "entre la carte et le panneau").toBeLessThanOrEqual(48);
    expect(m?.avantLaSuite ?? 999, "entre la carte et la suite de la page").toBeLessThanOrEqual(48);
    // The page is never wider than the screen.
    const [total, visible] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(total).toBeLessThanOrEqual(visible ?? 0);
  });
}

test("carte : les boutons + et − zooment, la molette aussi à l'ordinateur", async ({ page }, testInfo) => {
  await page.goto("/territoires");
  await pret(page);
  const large = await largeurDeVue(page);
  await page.getByRole("button", { name: fr.carteTerritoires.carte.zoomer, exact: true }).click();
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  await page.getByRole("button", { name: fr.carteTerritoires.carte.dezoomer, exact: true }).click();
  await expect.poll(() => largeurDeVue(page)).toBeCloseTo(large, 0);
  if (testInfo.project.name === "desktop") {
    // The buttons are under the map: the page has scrolled to them; the map comes back in view first.
    await svg(page).scrollIntoViewIfNeeded();
    const boite = await svg(page).boundingBox();
    await page.mouse.move((boite?.x ?? 0) + (boite?.width ?? 0) / 2, (boite?.y ?? 0) + (boite?.height ?? 0) / 2);
    await page.mouse.wheel(0, -400);
    await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.9);
  }
});

test("carte : l'index des communes se charge une fois, entier, au calme, et la recherche d'une commune centre la carte", async ({
  page,
}) => {
  let chargements = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/territoires/communes.json")) chargements += 1;
  });
  await page.goto("/territoires");
  await pret(page);
  // Fetched whole, once, a moment after the page is shown: a click on a département finds its list there.
  await expect.poll(() => chargements, { timeout: 10_000 }).toBe(1);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  await saisir(champ, "commune exemple 07");
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  await expect(resultats).toContainText("Commune Exemple 07");
  await expect(resultats).toContainText("Ille-et-Vilaine");
  expect(chargements).toBe(1);
  // « Rennes » by its beginning, then a name by one of its words: no accent, no capital.
  await saisir(champ, "renn");
  await expect(resultats.getByRole("link", { name: "Rennes" })).toBeVisible();
  // A choice descends to the commune's département, and lights the commune's row in its list.
  await saisir(champ, "exemple 07");
  await resultats.getByRole("link", { name: "Commune Exemple 07" }).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator('.carte-communes li[data-commune="35907"]')).toHaveClass(/choisie/);
  // Opening the list of the communes of a département needs no second load.
  expect(chargements).toBe(1);
  // Typing sends nothing: only the index file was asked for, once.
  await saisir(champ, "zzzz");
  await expect(page.locator(".recherche-etat")).toHaveText(fr.carteTerritoires.commun.recherche.nombre(0));
});

test("carte : à l'ordinateur, le champ de recherche se voit sans faire défiler le panneau", async ({ page }, info) => {
  test.skip(telephone(info), "au téléphone, le panneau n'a pas de barre : la page défile");
  await page.goto("/territoires");
  await pret(page);
  const champ = await page.getByLabel(fr.carteTerritoires.commun.recherche.libelle).boundingBox();
  const cadre = await panneau(page).boundingBox();
  const liste = await page.locator(".carte-liste-bloc").boundingBox();
  expect((champ?.y ?? 9999) + (champ?.height ?? 0)).toBeLessThan((cadre?.y ?? 0) + (cadre?.height ?? 0));
  expect((champ?.y ?? 9999) + (champ?.height ?? 0)).toBeLessThanOrEqual(liste?.y ?? 0);
});

test("carte : la recherche d'une commune n'écrit rien pendant que son index arrive, puis tout d'un coup", async ({
  page,
}) => {
  // The index is held back until the test lets it go (the page asks for it at its first use or a moment after it is shown).
  let liberer = (): void => {};
  const barriere = new Promise<void>((fin) => {
    liberer = fin;
  });
  await page.route("**/territoires/communes.json", async (route) => {
    await barriere;
    await route.continue();
  });
  await page.goto("/territoires");
  await pret(page);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  await saisir(champ, "commune exemple 07");
  const etat = page.locator(".recherche-commune .recherche-etat");
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  for (let i = 0; i < 5; i += 1) {
    await expect(etat).toHaveText("");
    await expect(resultats.locator("li")).toHaveCount(0);
    await expect(page.getByText(/Chargement|Loading/)).toHaveCount(0);
    await page.waitForTimeout(200);
  }
  liberer();
  await expect(resultats).toContainText("Commune Exemple 07");
});

test("carte : l'index des communes est un fichier de données, partagé par le CDN, sans stockage dans le navigateur", async ({
  request,
}) => {
  const reponse = await request.get("/territoires/communes.json");
  expect(reponse.status()).toBe(200);
  expect(reponse.headers()["content-type"]).toMatch(/^application\/json/);
  expect(reponse.headers()["cache-control"]).toMatch(/s-maxage=21600/);
  const json = (await reponse.json()) as { v: number; d: [string, string, unknown[]][] };
  expect(json.v).toBe(1);
  expect(json.d.map(([dep]) => dep)).toEqual(["35", "56", "971", "977"]);
  expect(json.d[0]?.[2]).toHaveLength(23);
  expect(json.d[0]?.[2]?.[0]).toEqual(["238", "Rennes", 1, 0]);
  // Counts only: no domain name travels in it.
  expect(JSON.stringify(json)).not.toContain("mairie.example");
});

test("carte : l'état se garde sans rien écrire dans le navigateur, d'une langue à l'autre et au retour", async ({
  page,
}, testInfo) => {
  await page.goto("/territoires");
  await pret(page);
  await page.locator("#t-35").click();
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  await bouton(page, fr.carteTerritoires.carte.descendre.communes).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);

  // The other language's link carries the state in its fragment, which is read once then removed.
  if (telephone(testInfo)) await page.locator(".navigation-compacte > summary").click();
  await page.locator(".langues a[hreflang='en']").filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/en\/territoires(#.*)?$/);
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).getByRole("status")).toHaveText(dit("en", "Ille-et-Vilaine", 24, 25));
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);

  // A page of the site, then the back button: the map is where it was left.
  await panneau(page).locator(".carte-communes").getByRole("link", { name: "Rennes" }).click();
  await expect(page).toHaveURL(/\/en\/communes\/35238-rennes$/);
  await page.goBack();
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");

  // Nothing was written in the browser: no cookie, no local or session storage.
  const stockage = await page.evaluate(() => ({
    cookie: document.cookie,
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(stockage).toEqual({ cookie: "", local: 0, session: 0 });
  expect(await page.context().cookies()).toEqual([]);
});

test("carte : une adresse de région ou de département s'ouvre déjà cadrée, avec ses parts dans le tableau", async ({
  page,
}) => {
  await page.goto("/regions/53-bretagne");
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  const tableau = page.locator("table.fiche");
  await expect(tableau.locator("tbody tr", { hasText: "Ille-et-Vilaine" }).locator("td").nth(1)).toHaveText(
    formats("fr").pourcent(25, 1),
  );
  await expect(tableau.locator("tbody tr", { hasText: "Morbihan" }).locator("td").nth(1)).toHaveText(
    fr.carteTerritoires.carte.sansChiffre,
  );
  await page.goto("/departements/35-ille-et-vilaine");
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
  // An overseas département is drawn in its inset: its page opens on it.
  await page.goto("/departements/971-guadeloupe");
  await pret(page);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Guadeloupe");
});

test("carte : la page anglaise parle anglais, de la légende aux boutons", async ({ page }) => {
  await page.goto("/en/territoires");
  await pret(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: en.carteTerritoires.carte.section })).toBeVisible();
  await expect(page.locator(".legende-part")).toContainText(en.carteTerritoires.commun.mesure);
  for (const palier of en.carteTerritoires.commun.paliers)
    await expect(page.locator(".legende-classes")).toContainText(palier);
  await expect(page.getByRole("button", { name: en.carteTerritoires.carte.zoomer })).toBeVisible();
  await expect(page.locator(".carte-lire > summary")).toHaveText(en.carteLire.titre);
  await expect(page.getByLabel(en.carteTerritoires.commun.recherche.libelle)).toBeVisible();
  await expect(page.locator(".carte-lire-corps")).toContainText(en.carteLire.usage);
  await expect(page.locator(".carte-credit")).toContainText(TERR.en.fond);
  await expect(page.locator("main")).not.toContainText(fr.carteTerritoires.carte.regions);
});

for (const [langue, racine] of [
  ["fr", "/territoires"],
  ["en", "/en/territoires"],
] as const) {
  test(`carte (${langue}) : axe, aucun défilement horizontal et une liste équivalente à chaque niveau`, async ({
    page,
  }) => {
    await page.goto(racine);
    await pret(page);
    const sans = async (etape: string) => {
      const resultats = await new AxeBuilder({ page }).analyze();
      expect(
        resultats.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${etape} : ${v.id}`),
        etape,
      ).toEqual([]);
      const [largeur, visible] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(largeur, etape).toBeLessThanOrEqual(visible ?? 0);
    };
    await sans("France");
    // For a reader who does not see the map: the régions in one list, with their figures.
    await expect(panneau(page).locator("ul.carte-liste")).toBeVisible();
    await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(D[langue].carte.regions);
    await page.locator("#t-35").click();
    await sans("région");
    await bouton(page, D[langue].carte.descendre.departements(formats(langue).nombre(2))).click();
    await bouton(page, /^Ille-et-Vilaine/).click();
    await bouton(page, D[langue].carte.descendre.communes).click();
    await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
    await sans("département");
    // A figure is never told by the colour alone: every territory's row of the panel has its words.
    await fil(page).getByRole("button", { name: D[langue].carte.racine }).click();
    await expect(panneau(page).locator(".carte-ligne").first()).toBeVisible();
    for (const ligne of await panneau(page).locator(".carte-ligne").all()) {
      await expect(ligne.locator(".carte-ligne-chiffre")).toContainText(/\d/);
    }
  });
}

test("carte : une commune d'une collectivité que la carte ne dessine pas s'ouvre par sa page, au clic comme à Entrée", async ({
  page,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const champ = page.getByLabel(fr.carteTerritoires.commun.recherche.libelle);
  const resultats = page.locator(".recherche-commune .recherche-resultats");
  // A click on the result: the link does what a link does, the map has nothing to show of that département.
  await saisir(champ, "gustavia");
  await resultats.getByRole("link", { name: "Gustavia" }).click();
  await expect(page).toHaveURL(/\/communes\/97701-gustavia$/);
  // Enter on the first result does the same.
  await page.goto("/territoires");
  await pret(page);
  await saisir(champ, "gustavia");
  await expect(resultats.getByRole("link", { name: "Gustavia" })).toBeVisible();
  await champ.press("Enter");
  await expect(page).toHaveURL(/\/communes\/97701-gustavia$/);
});

test("carte : un double clic zoome et ne choisit rien, un clic simple choisit", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "le double clic est un geste de souris");
  await page.goto("/territoires");
  await pret(page);
  const large = await largeurDeVue(page);
  await page.locator("#t-35").dblclick();
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  // Neither click of the double click chose a territory, even after the wait that tells a double click from a click.
  await page.waitForTimeout(700);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(fr.carteTerritoires.carte.regions);
  // Inside a région, a double click on a département does not choose it, nor drop it.
  await page.getByRole("button", { name: fr.carteTerritoires.carte.recentrer }).click();
  await page.locator("#t-35").click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  await page.locator("#t-35").dblclick();
  await page.waitForTimeout(700);
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Bretagne");
  // Down to the départements, a single click chooses one.
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await vueImmobile(page);
  await page.locator("#t-35").click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
});

test("carte : la molette ne retient jamais le défilement de la page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la molette est un geste d'ordinateur");
  await page.goto("/territoires");
  await pret(page);
  const defilement = () => page.evaluate(() => window.scrollY);
  const sur = async () => {
    // The pointer over the middle of the map, which is in view.
    await svg(page).scrollIntoViewIfNeeded();
    const b = await svg(page).boundingBox();
    await page.mouse.move((b?.x ?? 0) + (b?.width ?? 0) / 2, (b?.y ?? 0) + (b?.height ?? 0) / 2);
  };
  await sur();
  const large = await largeurDeVue(page);
  // The whole map in view and the wheel going down: the page scrolls, the map stays as it is.
  const avant = await defilement();
  await page.mouse.wheel(0, 300);
  await expect.poll(defilement).toBeGreaterThan(avant);
  expect(await largeurDeVue(page)).toBeCloseTo(large, 0);
  // A horizontal turn is not the map's.
  await sur();
  await page.mouse.wheel(300, 20);
  await page.waitForTimeout(150);
  expect(await largeurDeVue(page)).toBeCloseTo(large, 0);
  // The wheel going up zooms the map...
  await sur();
  await page.mouse.wheel(0, -400);
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.9);
  // ... until it is at its nearest: then the wheel going up is the page's again.
  const zoom = page.getByRole("button", { name: fr.carteTerritoires.carte.zoomer, exact: true });
  for (let i = 0; i < 9; i += 1) {
    await zoom.click();
    await page.waitForTimeout(450);
  }
  await expect.poll(() => largeurDeVue(page)).toBeLessThanOrEqual(large / 59);
  await sur();
  const bas = await defilement();
  await page.mouse.wheel(0, -300);
  await expect.poll(defilement).toBeLessThan(bas);
});

test("carte : au téléphone, un doigt fait défiler la page à l'échelle de départ et déplace la carte une fois zoomée, deux doigts zooment", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(!telephone(testInfo), "les gestes tactiles sont ceux du téléphone");
  // The fingers are sent through the Chrome DevTools protocol, which only Chromium has.
  test.skip(browserName !== "chromium", "les doigts passent par le protocole de Chromium");
  await page.goto("/territoires");
  await pret(page);
  await svg(page).scrollIntoViewIfNeeded();
  const cdp = await page.context().newCDPSession(page);
  // A slow phone: the processor four times slower.
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const b = await svg(page).boundingBox();
  const [cx, cy] = [(b?.x ?? 0) + (b?.width ?? 0) / 2, (b?.y ?? 0) + (b?.height ?? 0) / 2];
  const toucher = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number; id: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const defilement = () => page.evaluate(() => window.scrollY);
  const vueDe = async () => (await svg(page).getAttribute("viewBox")) ?? "";
  const large = await largeurDeVue(page);

  // At the starting scale one finger swiping up over the map scrolls the page, and the map does not move.
  const avant = await defilement();
  const vue0 = await vueDe();
  await toucher("touchStart", [{ x: cx, y: cy + 90, id: 0 }]);
  for (let i = 1; i <= 12; i += 1) await toucher("touchMove", [{ x: cx, y: cy + 90 - i * 14, id: 0 }]);
  await toucher("touchEnd", []);
  await expect.poll(defilement).toBeGreaterThan(avant);
  expect(await vueDe()).toBe(vue0);
  // The page may still glide from that swipe: two fingers put down then would only stop it, as in any browser.
  let dernier = Number.NaN;
  await expect
    .poll(
      async () => {
        const [precedent, y] = [dernier, await defilement()];
        dernier = y;
        return y === precedent;
      },
      { intervals: [300] },
    )
    .toBe(true);

  // Two fingers moving apart: the map zooms, the page does not scroll (real touch events, through the browser's own
  // handling of touch-action; the pointers are not cancelled).
  await svg(page).scrollIntoViewIfNeeded();
  const b2 = await svg(page).boundingBox();
  const [px, py] = [(b2?.x ?? 0) + (b2?.width ?? 0) / 2, (b2?.y ?? 0) + (b2?.height ?? 0) / 2];
  const avantZoom = await defilement();
  await toucher("touchStart", [
    { x: px - 30, y: py, id: 0 },
    { x: px + 30, y: py, id: 1 },
  ]);
  for (let i = 1; i <= 14; i += 1) {
    await toucher("touchMove", [
      { x: px - 30 - i * 8, y: py, id: 0 },
      { x: px + 30 + i * 8, y: py, id: 1 },
    ]);
  }
  await toucher("touchEnd", []);
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  expect(await defilement()).toBe(avantZoom);

  // Zoomed, one finger drags the map and the page stays where it is; the map never leaves its frame.
  const vue1 = await vueDe();
  const avantGlisse = await defilement();
  await toucher("touchStart", [{ x: px, y: py + 60, id: 0 }]);
  for (let i = 1; i <= 12; i += 1) await toucher("touchMove", [{ x: px - i * 6, y: py + 60 - i * 10, id: 0 }]);
  await toucher("touchEnd", []);
  await expect.poll(vueDe).not.toBe(vue1);
  expect(await defilement()).toBe(avantGlisse);
  const [x = 0, y = 0, w = 0] = (await vueDe()).split(" ").map(Number);
  const [x0 = 0, y0 = 0, w0 = 0] = vue0.split(" ").map(Number);
  const h = (w0 * (b?.height ?? 1)) / (b?.width ?? 1);
  expect(x).toBeGreaterThanOrEqual(x0 - 0.5);
  expect(y).toBeGreaterThanOrEqual(y0 - 0.5);
  expect(x + w).toBeLessThanOrEqual(x0 + w0 + 0.5);
  expect(y + (w * h) / w0).toBeLessThanOrEqual(y0 + h + 0.5);
  // A short touch on the zoomed map chooses the département under the finger (a drag did not choose anything).
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText(fr.carteTerritoires.carte.regions);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
});

test("carte : si la liste des communes ne se charge pas, le panneau le dit et propose de réessayer", async ({
  page,
}) => {
  let enPanne = true;
  await page.route("**/territoires/communes.json", (route) =>
    enPanne ? route.fulfill({ status: 503, body: "" }) : route.continue(),
  );
  await page.goto("/territoires");
  await pret(page);
  await page.locator("#t-35").click();
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  await bouton(page, fr.carteTerritoires.carte.descendre.communes).click();
  const t = fr.carteTerritoires.commun.recherche;
  await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.erreur);
  // A new try while the file is still down: the same words.
  await panneau(page).getByRole("button", { name: t.reessayer }).click();
  await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(t.erreur);
  // The file is back: the next try loads.
  enPanne = false;
  await panneau(page).getByRole("button", { name: t.reessayer }).click();
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
});

test("carte : un département choisi avant l'arrivée de l'index attend l'index, et le panneau s'affiche d'un coup, jamais avec « Chargement »", async ({
  page,
}) => {
  const t = fr.carteTerritoires.commun.recherche;
  // Every change of the page is watched from its first byte: the loading line must never have been there, even for a frame.
  await page.addInitScript((mot: string) => {
    const etat = window as unknown as { __chargementVu: boolean };
    etat.__chargementVu = false;
    new MutationObserver(() => {
      if (document.body?.textContent?.includes(mot) === true) etat.__chargementVu = true;
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, t.chargement);
  // The index comes late (1.2 s): the click on the département comes before it.
  await page.route("**/territoires/communes.json", async (route) => {
    await new Promise((fini) => setTimeout(fini, 1200));
    await route.continue();
  });
  await page.goto("/territoires");
  await pret(page);
  await page.locator("#t-35").click();
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await bouton(page, /^Ille-et-Vilaine/).click();
  await bouton(page, fr.carteTerritoires.carte.descendre.communes).click();
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Ille-et-Vilaine");
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
  expect(await page.evaluate(() => (window as unknown as { __chargementVu: boolean }).__chargementVu)).toBe(false);
});

test("carte : un territoire d'outre-mer choisi s'affiche en grand à la place de la France (clic, toucher, clavier)", async ({
  page,
  hasTouch,
  browserName,
}) => {
  await page.goto("/territoires");
  await pret(page);
  const groupe = page.getByRole("group", { name: fr.carteTerritoires.carte.medaillons });
  const medaillon = groupe.getByRole("button", { name: "Guadeloupe" });
  const grande = page.locator('svg.carte-outre[data-grand="971"]');
  const titre = panneau(page).getByRole("heading", { level: 3 });
  const visibilite = (cible: ReturnType<Page["locator"]>) => cible.evaluate((e) => getComputedStyle(e).visibility);
  const recentrer = page.getByRole("button", { name: fr.carteTerritoires.carte.recentrer });
  // Nothing chosen: the map of France is drawn, no large picture.
  expect(await visibilite(svg(page))).toBe("visible");
  expect(await visibilite(grande)).toBe("hidden");
  // The keyboard: the medallion is a button, Tab leads to it, Enter chooses it.
  await medaillon.focus();
  await page.keyboard.press("Enter");
  await expect(titre).toHaveText("Guadeloupe");
  await expect(medaillon).toHaveAttribute("aria-current", "true");
  await expect.poll(() => visibilite(grande)).toBe("visible");
  await expect.poll(() => visibilite(svg(page))).toBe("hidden");
  // The large picture stands where the map of France stood (same height, same centre): nothing moves.
  const [a, b] = [await svg(page).boundingBox(), await grande.boundingBox()];
  expect(Math.abs((a?.y ?? 0) - (b?.y ?? 99))).toBeLessThan(1);
  expect(Math.abs((a?.height ?? 0) - (b?.height ?? 99))).toBeLessThan(1);
  expect(Math.abs((a?.x ?? 0) + (a?.width ?? 0) / 2 - ((b?.x ?? 99) + (b?.width ?? 0) / 2))).toBeLessThan(1);
  // The zoom has nothing to do on it: « − » and « + » are dimmed; « Recentrer » goes back to the whole of France.
  for (const nom of [fr.carteTerritoires.carte.zoomer, fr.carteTerritoires.carte.dezoomer]) {
    await expect(page.getByRole("button", { name: nom, exact: true })).toHaveAttribute("aria-disabled", "true");
  }
  await expect(recentrer).not.toHaveAttribute("aria-disabled", "true");
  await recentrer.click();
  await expect(titre).toHaveText(fr.carteTerritoires.carte.regions);
  await expect.poll(() => visibilite(svg(page))).toBe("visible");
  await expect.poll(() => visibilite(grande)).toBe("hidden");
  await expect(recentrer).toHaveAttribute("aria-disabled", "true");
  // A click, or a tap, anywhere on the medallion (the frame as well as the shape): the same.
  // (The driver of the machine's own Firefox sends no touch at all: a click there.)
  if (hasTouch && browserName !== "firefox") await medaillon.tap();
  else await medaillon.click();
  await expect(titre).toHaveText("Guadeloupe");
  await expect.poll(() => visibilite(grande)).toBe("visible");
  // Going down to the communes is a button, and keeps the large picture; the trail brings the map of France back.
  await bouton(page, fr.carteTerritoires.carte.descendre.communes).click();
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(1);
  await expect.poll(() => visibilite(grande)).toBe("visible");
  await fil(page).getByRole("button", { name: fr.carteTerritoires.carte.racine }).click();
  await expect(titre).toHaveText(fr.carteTerritoires.carte.regions);
  await page.locator("#t-35").click();
  await expect(titre).toHaveText("Bretagne");
  await expect.poll(() => visibilite(svg(page))).toBe("visible");
  await expect.poll(() => visibilite(grande)).toBe("hidden");
});

test("carte : la page d'une région d'outre-mer s'ouvre sur son territoire en grand", async ({ page }) => {
  await page.goto("/regions/01-guadeloupe");
  await pret(page);
  await expect(page.locator('svg.carte-outre[data-grand="971"]')).toHaveCSS("visibility", "visible");
  await expect(svg(page)).toHaveCSS("visibility", "hidden");
  await expect(panneau(page).getByRole("heading", { level: 3 })).toHaveText("Guadeloupe");
});

test("carte : la page d'un département a déjà la liste de ses communes : rien n'est chargé, aucun « Chargement »", async ({
  page,
}) => {
  // The index of the communes never arrives: the list of the page's own département is there all the same.
  await page.route("**/territoires/communes.json", () => new Promise(() => {}));
  await page.goto("/departements/35-ille-et-vilaine");
  await pret(page);
  const t = fr.carteTerritoires.commun.recherche;
  await expect(panneau(page).getByRole("heading", { level: 4 })).toHaveText(fr.carteTerritoires.carte.communes("23"));
  await expect(panneau(page).locator(".carte-communes li")).toHaveCount(23);
  await expect(page.getByText(t.chargement)).toHaveCount(0);
});

// ---- The level of a click follows the zoom; the first medallion is metropolitan France; six on one line.

test("carte : un clic choisit la région à l'échelle de départ, le département une fois zoomée, et le survol dit le même niveau", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "le survol et le double clic sont des gestes de souris");
  await page.goto("/territoires");
  await pret(page);
  const titre = panneau(page).getByRole("heading", { level: 3 });
  const bulle = page.locator(".carte-bulle");
  const large = await largeurDeVue(page);
  // At the starting scale: the bubble and the click are the région's.
  await page.locator("#t-35").hover();
  await expect(bulle).toHaveText(bulleDe("Bretagne", 25, 24));
  await page.locator("#t-35").click();
  await expect(titre).toHaveText("Bretagne");
  // Chosen, its figures are in the panel: the bubble leaves the map, and does not come back over the same région.
  await expect(bulle).toBeHidden();
  await page.locator("#t-56").hover();
  await expect(bulle).toBeHidden();
  // Zoomed (a double click zooms and chooses nothing): the bubble and the click are the département's.
  await page.locator("#t-35").dblclick();
  await expect.poll(() => largeurDeVue(page)).toBeLessThan(large * 0.7);
  await vueImmobile(page);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  await page.locator("#t-35").hover();
  await expect(bulle).toHaveText(bulleDe("Ille-et-Vilaine", 24, 25));
  await page.locator("#t-35").click();
  await expect(titre).toHaveText("Ille-et-Vilaine");
  const miettes = fil(page);
  await expect(miettes).toContainText(fr.carteTerritoires.carte.racine);
  await expect(miettes).toContainText("Bretagne");
  await expect(miettes).toContainText("Ille-et-Vilaine");
  expect((await miettes.innerText()).replace(/\s+/g, " ")).toMatch(/France\s*›\s*Bretagne\s*›\s*Ille-et-Vilaine/);
  // Back to the starting scale: the choice is kept, and the next click is the région's again.
  const moins = page.getByRole("button", { name: fr.carteTerritoires.carte.dezoomer, exact: true });
  await moins.click();
  await vueImmobile(page);
  await moins.click();
  await expect.poll(() => largeurDeVue(page)).toBeCloseTo(large, 0);
  await expect(carte(page)).toHaveAttribute("data-zoom", "non");
  await expect(titre).toHaveText("Ille-et-Vilaine");
  await page.locator("#t-56").click();
  await expect(titre).toHaveText("Bretagne");
});

test("carte : la bulle tient sur une ligne sous la souris ; sous un doigt, elle ne couvre pas la région choisie", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName === "firefox" && telephone(testInfo), "Playwright n'y envoie aucun toucher à la page");
  await page.goto("/territoires");
  await pret(page);
  const bulle = page.locator(".carte-bulle");
  const interligne = () => bulle.evaluate((b) => b.clientHeight / parseFloat(getComputedStyle(b).lineHeight));
  if (!telephone(testInfo)) {
    await page.locator("#t-35").hover();
    await expect(bulle).toHaveText(bulleDe("Bretagne", 25, 24));
    // One line and its two half-line margins.
    expect(await interligne()).toBeLessThan(2);
    return;
  }
  await page.locator("#t-35").tap();
  await expect(bulle).toContainText("Bretagne");
  // The bubble is placed in the frame after the tap.
  await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
  const [b, region, cadre] = await Promise.all([
    bulle.boundingBox(),
    page.locator("svg.carte-terr").evaluate((carte) => {
      const reg = carte.querySelector<SVGPathElement>("#t-35")!.dataset["reg"];
      const boites = [...carte.querySelectorAll(`path[id][data-reg="${reg}"]`)].map((x) => x.getBoundingClientRect());
      return { haut: Math.min(...boites.map((x) => x.top)), bas: Math.max(...boites.map((x) => x.bottom)) };
    }),
    page.locator(".carte-cadre").boundingBox(),
  ]);
  expect(b!.y + b!.height <= region.haut || b!.y >= region.bas).toBe(true);
  expect(b!.x).toBeGreaterThanOrEqual(cadre!.x - 1);
  expect(b!.x + b!.width).toBeLessThanOrEqual(cadre!.x + cadre!.width + 1);
  expect(await interligne()).toBeLessThan(3);
});

test("carte : le médaillon France métropolitaine ramène la métropole entière et choisit la France, comme ceux de l'outre-mer", async ({
  page,
}, testInfo) => {
  await page.goto("/territoires");
  await pret(page);
  const medaillons = page.getByRole("group", { name: fr.carteTerritoires.carte.medaillons });
  const metropole = medaillons.getByRole("button", { name: fr.carteTerritoires.carte.metropole });
  const guadeloupe = medaillons.getByRole("button", { name: "Guadeloupe" });
  const titre = panneau(page).getByRole("heading", { level: 3 });
  // The first of the six, with its name for a screen reader; chosen at the start, since the map of France is the one shown.
  await expect(page.locator(".carte-medaillon").first()).toHaveAttribute("data-medaillon", "metropole");
  await expect(page.locator(".carte-medaillon")).toHaveCount(6);
  await expect(metropole).toHaveAttribute("aria-current", "true");
  await expect(guadeloupe).not.toHaveAttribute("aria-current", "true");
  if (testInfo.project.name === "desktop") {
    await metropole.hover();
    const bulle = page.locator(".carte-bulle");
    await expect(bulle).toHaveText(fr.carteTerritoires.carte.metropole);
    // Over the row of medallions, never on it: the ones beside stay in view.
    const rangee = await page.locator(".carte-medaillons").boundingBox();
    await expect
      .poll(async () => {
        const b = await bulle.boundingBox();
        return (b?.y ?? 0) + (b?.height ?? 0);
      })
      .toBeLessThanOrEqual(rangee?.y ?? 0);
  }
  const large = await largeurDeVue(page);
  // Down on a région and a département: zoomed and chosen, so the médaillon is no longer the chosen one's... it is the
  // map of France that is shown, so it stays marked; the way back is to the whole metropole, at the starting scale.
  await page.locator("#t-35").click();
  await bouton(page, fr.carteTerritoires.carte.descendre.departements("2")).click();
  await vueImmobile(page);
  await expect(carte(page)).toHaveAttribute("data-zoom", "oui");
  await metropole.click();
  await expect(titre).toHaveText(fr.carteTerritoires.carte.regions);
  await expect.poll(() => largeurDeVue(page)).toBeCloseTo(large, 0);
  await expect(carte(page)).toHaveAttribute("data-zoom", "non");
  await expect(metropole).toHaveAttribute("aria-current", "true");
  // An overseas territory shown large: it is the chosen one, the metropole is not; the metropole brings the map of France back.
  await guadeloupe.click();
  await expect(titre).toHaveText("Guadeloupe");
  await expect(guadeloupe).toHaveAttribute("aria-current", "true");
  await expect(metropole).not.toHaveAttribute("aria-current", "true");
  await metropole.click();
  await expect(titre).toHaveText(fr.carteTerritoires.carte.regions);
  await expect(metropole).toHaveAttribute("aria-current", "true");
  await expect(guadeloupe).not.toHaveAttribute("aria-current", "true");
});

test("carte : la page d'une région d'outre-mer s'ouvre avec son médaillon choisi, pas celui de la métropole", async ({
  page,
}) => {
  await page.goto("/regions/01-guadeloupe");
  await pret(page);
  const medaillons = page.getByRole("group", { name: fr.carteTerritoires.carte.medaillons });
  await expect(medaillons.getByRole("button", { name: "Guadeloupe" })).toHaveAttribute("aria-current", "true");
  await expect(medaillons.getByRole("button", { name: fr.carteTerritoires.carte.metropole })).not.toHaveAttribute(
    "aria-current",
    "true",
  );
});

for (const langue of ["fr", "en"] as const) {
  for (const largeur of [360, 393, 412, 768, 1366, 1920]) {
    test(`carte : les six médaillons sont sur une seule ligne, centrés sous la carte, à ${largeur} px, en ${langue}`, async ({
      page,
    }, info) => {
      test.skip(telephone(info), "la largeur est celle du téléphone : les autres sont essayées sur l'ordinateur");
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto(langue === "fr" ? "/territoires" : "/en/territoires");
      await pret(page);
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => {
        const boite = (e: Element | null) => {
          const r = e?.getBoundingClientRect();
          return r ? { x: r.x, y: r.y, l: r.width, h: r.height } : null;
        };
        return {
          carte: boite(document.querySelector("svg.carte-terr")),
          cadre: boite(document.querySelector(".carte-cadre")),
          medaillons: [...document.querySelectorAll(".carte-medaillon")].map((e) => boite(e)),
          largeurPage: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
        };
      });
      const cles = m.medaillons.flatMap((x) => (x === null ? [] : [x]));
      expect(cles).toHaveLength(6);
      // One line: the same top for all of them.
      for (const x of cles) expect(Math.abs(x.y - (cles[0]?.y ?? 0)), "même ligne").toBeLessThanOrEqual(1);
      // Targets of 40 px at least, 4 px apart at least, never over one another.
      for (const x of cles) {
        expect(x.l, "largeur de la cible").toBeGreaterThanOrEqual(40);
        expect(x.h, "hauteur de la cible").toBeGreaterThanOrEqual(40);
      }
      for (let i = 1; i < cles.length; i += 1) {
        const [a, b] = [cles[i - 1], cles[i]];
        expect((b?.x ?? 0) - ((a?.x ?? 0) + (a?.l ?? 0)), `écart entre ${i} et ${i + 1}`).toBeGreaterThanOrEqual(3.5);
      }
      // Centred under the map, to 2 px.
      const gauche = Math.min(...cles.map((x) => x.x));
      const droite = Math.max(...cles.map((x) => x.x + x.l));
      const centreRangee = (gauche + droite) / 2;
      const centreCarte = (m.carte?.x ?? 0) + (m.carte?.l ?? 0) / 2;
      expect(Math.abs(centreRangee - centreCarte), "centre de la rangée et de la carte").toBeLessThanOrEqual(2);
      // Inside the frame and the screen: no side scroll.
      expect(gauche).toBeGreaterThanOrEqual((m.cadre?.x ?? 0) - 1);
      expect(droite).toBeLessThanOrEqual((m.cadre?.x ?? 0) + (m.cadre?.l ?? 0) + 1);
      expect(m.largeurPage[0] ?? 0).toBeLessThanOrEqual(m.largeurPage[1] ?? 0);
      // The first one is metropolitan France, named in the language of the page.
      await expect(page.getByRole("button", { name: D[langue].carte.metropole })).toBeVisible();
    });
  }
}
