// The computer's menu: the pages of the open family unfold in a
// column under its name, one key under the other, never in a band across the bar; the page does not move, Escape and a
// click elsewhere close it.
import { expect, test } from "@playwright/test";
import { telephone } from "./appareil";

for (const chemin of ["/", "/en"]) {
  test(`menu de l'ordinateur : sur ${chemin}, les pages d'une famille s'ouvrent en colonne, sans rien déplacer`, async ({
    page,
  }, info) => {
    test.skip(telephone(info), "la barre de l'ordinateur");
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(chemin);
    const entete = page.locator("header.entete");
    const titre = page.locator("h1").first();
    const enteteAvant = await entete.boundingBox();
    const titreAvant = await titre.boundingBox();
    const familles = page.locator(".navigation-barre li.famille");
    expect(await familles.count()).toBe(3);
    for (let i = 0; i < 3; i++) {
      const famille = familles.nth(i);
      const nom = famille.locator("summary");
      await nom.click();
      const plaque = famille.locator("ul.famille-liens");
      await expect(plaque).toBeVisible();
      const cases = await famille.locator("ul.famille-liens a").evaluateAll((liens) =>
        liens.map((a) => {
          const r = a.getBoundingClientRect();
          return { gauche: r.left, haut: r.top, bas: r.bottom, largeur: r.width, hauteur: r.height };
        }),
      );
      expect(cases.length, `famille ${i + 1}`).toBeGreaterThanOrEqual(4);
      for (const [j, c] of cases.entries()) {
        // One column: the same left edge and width for every key, each one under the one before.
        expect(
          Math.abs(c.gauche - (cases[0]?.gauche ?? 0)),
          `famille ${i + 1}, touche ${j + 1} : le bord gauche`,
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(c.largeur - (cases[0]?.largeur ?? 0)),
          `famille ${i + 1}, touche ${j + 1} : la largeur`,
        ).toBeLessThanOrEqual(1);
        if (j > 0)
          expect(c.haut, `famille ${i + 1}, touche ${j + 1} : sous la précédente`).toBeGreaterThanOrEqual(
            (cases[j - 1]?.bas ?? 0) - 1,
          );
        expect(c.hauteur, `famille ${i + 1}, touche ${j + 1} : une cible d'au moins 44 px`).toBeGreaterThanOrEqual(44);
      }
      // Under the header, inside the screen, and under the name of its family (its left edge is the name's).
      const nomBoite = await nom.boundingBox();
      const dernier = cases.at(-1);
      expect(cases[0]?.haut ?? 0, `famille ${i + 1} : sous l'en-tête`).toBeGreaterThanOrEqual(
        (enteteAvant?.y ?? 0) + (enteteAvant?.height ?? 0),
      );
      expect(dernier?.bas ?? 9999, `famille ${i + 1} : dans l'écran`).toBeLessThanOrEqual(768);
      expect(
        Math.abs((cases[0]?.gauche ?? 0) - (nomBoite?.x ?? 0)),
        `famille ${i + 1} : sous son nom`,
      ).toBeLessThanOrEqual(12);
      // Nothing moves under it.
      expect(await entete.boundingBox(), `famille ${i + 1} : l'en-tête`).toEqual(enteteAvant);
      expect(await titre.boundingBox(), `famille ${i + 1} : le titre de la page`).toEqual(titreAvant);
      // Escape closes it and gives the focus back to its name.
      await page.keyboard.press("Escape");
      await expect(plaque).toBeHidden();
      await expect(nom).toBeFocused();
    }
    // A click elsewhere closes it too.
    await familles.nth(0).locator("summary").click();
    await expect(familles.nth(0).locator("ul.famille-liens")).toBeVisible();
    await page.mouse.click(700, 500);
    await expect(familles.nth(0).locator("ul.famille-liens")).toBeHidden();
  });
}

// The menu says where the page stands: its family is said to who listens, and underlined in the bar; the page, or the list it
// belongs to, is the reversed key. The record of a site comes from every list of « Explorer »: the family alone. The home
// stands nowhere.
test("menu : la famille de la page lue est dite et soulignée, et la liste dont elle vient est marquée", async ({
  page,
}, info) => {
  const auTelephone = telephone(info);
  if (!auTelephone) await page.setViewportSize({ width: 1366, height: 768 });
  const menu = auTelephone ? ".navigation-compacte" : ".navigation-barre";
  for (const [chemin, famille, marque] of [
    ["/societes", 0, "page"],
    ["/ministeres/ministere-de-l-exemple", 0, "true"],
    ["/pays/etats-unis", 0, "true"],
    ["/departements/35-ille-et-vilaine", 0, "true"],
    ["/en/regions/53-bretagne", 0, "true"],
    ["/radiographie/service.example", 0, null],
    ["/methode", 1, "page"],
    ["/journal/2026-11-21", 2, "true"],
    ["/", null, null],
    ["/a-propos", null, null],
  ] as const) {
    await page.goto(chemin);
    const vus = await page.locator(`${menu} li.famille`).evaluateAll((familles) =>
      familles.map((f) => {
        const nom = f.querySelector("summary, .famille-nom");
        return {
          dite: nom?.getAttribute("aria-current") === "true",
          soulignee: nom !== null && getComputedStyle(nom).textDecorationLine === "underline",
          marques: [...f.querySelectorAll("a[aria-current]")].map((a) => a.getAttribute("aria-current")),
        };
      }),
    );
    expect(vus, chemin).toEqual(
      [0, 1, 2].map((i) => ({
        dite: i === famille,
        soulignee: i === famille && !auTelephone,
        marques: i === famille && marque !== null ? [marque] : [],
      })),
    );
  }
});

// The bar's keys touch the bar's own menus, never the folds of the page (a fold that closes would move the text under it).
test("menu de l'ordinateur : la recherche ne referme pas les volets de la page, Échap ne vole pas le focus", async ({
  page,
}, info) => {
  test.skip(telephone(info), "la barre de l'ordinateur");
  await page.setViewportSize({ width: 1366, height: 768 });
  // A fold of the page's flow (the globe's note is a bubble that closes on a press outside, by design).
  await page.goto("/territoires");
  const volet = page.locator("details.carte-lire");
  await volet.locator("summary").click();
  await expect(volet).toHaveAttribute("open", "");
  await page.locator(".entete-recherche > button").click();
  await expect(page.locator(".entete-recherche-panneau")).toBeVisible();
  await expect(volet, "le volet de la page reste ouvert").toHaveAttribute("open", "");
  // A family open in the bar, the focus in the page: Escape closes the family and the focus stays where it is.
  await page.keyboard.press("Escape");
  await page.locator(".navigation-barre li.famille summary").first().click();
  await expect(page.locator(".navigation-barre li.famille ul.famille-liens").first()).toBeVisible();
  await page
    .locator("h1")
    .first()
    .evaluate((h) => {
      h.tabIndex = -1;
      h.focus();
    });
  await page.keyboard.press("Escape");
  await expect(page.locator(".navigation-barre li.famille ul.famille-liens").first()).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("H1");
});
