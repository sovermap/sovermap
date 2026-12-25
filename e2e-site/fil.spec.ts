// The thread (components/radiographie/Chaine.tsx), the gauges and the days of the Quality page, in a real browser: they fit
// every width from 360 to 2560 px, no word is laid over another, the reader aloud gets the steps in the order the eye
// follows, and a step that can be touched is as big as a finger.
import { telephone } from "./appareil";
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";

/** Every shape of the made-up day: inside the Union, outside it, nobody known, a parent not found, a company's own thread. */
const FICHES = [
  "/radiographie/service.example",
  "/radiographie/nuage.example",
  "/radiographie/relais.gouv.fr",
  "/radiographie/bouclier.example",
  "/radiographie/mairie.example",
  "/societes/relais-us",
  "/en/societes/imperva-inc",
  "/en/radiographie/relais.gouv.fr",
];
const LARGEURS = [360, 384, 412, 432, 768, 1024, 1280, 1366, 1536, 1707, 1920, 2560];

/** What sticks out of the page, and the texts of a drawing that are cut or laid over another. */
const defauts = (page: Page, dessin: string) =>
  page.evaluate((selecteur) => {
    const trouves: string[] = [];
    const large = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > large) trouves.push("la page défile de côté");
    const boites: { texte: string; r: DOMRect; noeud: Node }[] = [];
    for (const racine of document.querySelectorAll(selecteur)) {
      const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
      for (let t = marcheur.nextNode(); t !== null; t = marcheur.nextNode()) {
        const parent = t.parentElement;
        if (parent === null || (t.textContent ?? "").trim() === "" || parent.closest(".cache") !== null) continue;
        const zone = document.createRange();
        zone.selectNodeContents(t);
        for (const r of zone.getClientRects())
          if (r.width > 0) boites.push({ texte: (t.textContent ?? "").trim(), r, noeud: t });
      }
    }
    if (boites.length === 0) trouves.push("aucun dessin");
    for (const { texte, r } of boites)
      if (r.left < -0.5 || r.right > large + 0.5) trouves.push(`« ${texte} » sort de la page`);
    // The line of a text is taller than its letters: two lines may touch, never cover one another.
    boites.forEach((a, i) => {
      for (const b of boites.slice(i + 1)) {
        // Two lines of one text: its own line height.
        if (a.noeud === b.noeud) continue;
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (x > 1 && y > 4) trouves.push(`« ${a.texte} » sur « ${b.texte} »`);
      }
    });
    return trouves;
  }, dessin);

for (const [nom, pages, dessin] of [
  ["le fil des fiches", FICHES, ".chaine"],
  ["les jauges et les jours de la Qualité", ["/qualite", "/en/qualite"], ".reglettes, .hist-graphe"],
] as const) {
  test(`fil : ${nom} tient à chaque largeur, sans défiler de côté ni couvrir un mot`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "la largeur est donnée ici, une fois");
    test.setTimeout(180_000);
    const tous: string[] = [];
    for (const chemin of pages) {
      await page.goto(chemin);
      await page.evaluate(() => document.fonts.ready);
      for (const largeur of LARGEURS) {
        await page.setViewportSize({ width: largeur, height: 900 });
        for (const d of await defauts(page, dessin)) tous.push(`${chemin} à ${largeur} px : ${d}`);
      }
    }
    expect(tous, tous.join("\n")).toEqual([]);
  });
}

test("fil : les étapes se lisent dans l'ordre du dessin, avec leur niveau, et la porte est écrite", async ({
  page,
}) => {
  for (const [chemin, t] of [
    ["/radiographie/relais.gouv.fr", fr],
    ["/en/radiographie/relais.gouv.fr", en],
  ] as const) {
    await page.goto(chemin);
    const chaine = page.getByRole("list", { name: t.radiographie.chaine });
    const etapes = chaine.getByRole("listitem");
    await expect(etapes).toHaveCount(4);
    const mots = [
      t.radiographie.site,
      t.radiographie.exploitant.role["hébergé par"],
      t.radiographie.fil.mere,
      t.societes.colonnes.siege,
    ];
    for (const [i, mot] of mots.entries()) await expect(etapes.nth(i)).toContainText(mot);
    // Its own headquarters is American: the gate stands before it, once.
    await expect(chaine.getByText(t.radiographie.fil.horsUE, { exact: true })).toHaveCount(1);
    await expect(etapes.nth(1)).toContainText(t.radiographie.fil.horsUE);
    await expect(etapes.nth(3)).toContainText(t.radiographie.fil.resultat.probable);
    // Read aloud in this order, the steps also follow one another on the screen: downwards, or from left to right.
    const places = await etapes.evaluateAll((l) =>
      l.map((e) => {
        const r = e.querySelector(".chaine-mot")?.getBoundingClientRect();
        return { x: r?.left ?? 0, y: r?.top ?? 0 };
      }),
    );
    for (const [i, p] of places.slice(1).entries()) {
      const avant = places[i] ?? p;
      expect(p.x > avant.x + 1 || p.y > avant.y + 1, `${chemin} : étape ${i + 2}`).toBe(true);
    }
  }
});

test("fil : au doigt, chaque lien du dessin fait 44 px de haut", async ({ page }, testInfo) => {
  test.skip(!telephone(testInfo), "au doigt seulement");
  for (const chemin of ["/radiographie/relais.gouv.fr", "/societes/relais-us"]) {
    await page.goto(chemin);
    const petits = await page
      .locator(".chaine a")
      .evaluateAll((l) =>
        l
          .map((e) => ({ texte: (e.textContent ?? "").trim(), h: e.getBoundingClientRect().height }))
          .filter((e) => e.h < 43.5),
      );
    expect(petits, chemin).toEqual([]);
  }
});
