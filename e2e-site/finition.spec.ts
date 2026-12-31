import { expect, type Page, test } from "@playwright/test";
import { attendreNoms } from "./scene";
import { codeLance, telephone } from "./appareil";

// The finish of the site (« Brume geste », DESIGN.md §4, §7, §8): the home's first screen holds whole at the
// sizes of the charter and at two common ones, in both languages; no page shows « Chargement », a fade or an animation at rest; no request leaves the
// site; the globe has a glow and no ring; the pointer's light is off for a visitor who asked for less motion or for forced
// colours and is never driven by a touch; the buttons of the globe keep their words on a phone of 360 px; nothing scrolls
// sideways from 360 to 1920 px. On the made-up published state of scripts/donnees-essai.ts, door and indexing open.

const TAILLES = [
  { nom: "petit ordinateur", largeur: 1280, hauteur: 720 },
  { nom: "ordinateur portable", largeur: 1366, hauteur: 768 },
  { nom: "ordinateur à 125 %", largeur: 1536, hauteur: 864 },
  { nom: "écran de 2560 px à 150 %", largeur: 1707, hauteur: 800 },
  { nom: "ordinateur", largeur: 1920, hauteur: 1080 },
  { nom: "grand écran", largeur: 2560, hauteur: 1440 },
  { nom: "Pixel 7", largeur: 412, hauteur: 915 },
  { nom: "téléphone de 432 px", largeur: 432, hauteur: 800 },
  { nom: "petit téléphone", largeur: 360, hauteur: 732 },
] as const;

const ACCUEILS = ["/", "/en"] as const;

/** One page of each family, in French (the English ones are the same, under /en). */
const FAMILLES = [
  "/",
  "/ministeres/ministere-de-l-exemple",
  "/societes/hebergeur-fr",
  "/pays/etats-unis",
  "/radiographie/service.example",
  "/territoires",
  "/regions/53-bretagne",
  "/societes",
  "/demarches",
  "/journal",
  "/methode",
  "/mentions-legales",
  "/page-qui-n-existe-pas",
];

async function pret(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".scene")).toHaveAttribute("data-etat", /pret|repli/, { timeout: 20_000 });
  await attendreNoms(page);
}

for (const accueil of ACCUEILS) {
  for (const t of TAILLES) {
    test(`finition : le premier écran de ${accueil} tient en entier à ${t.largeur} × ${t.hauteur} (${t.nom})`, async ({
      page,
    }, info) => {
      // A phone project keeps its own touch screen; the sizes are set by the test, whatever the project.
      await page.setViewportSize({ width: t.largeur, height: t.hauteur });
      await page.goto(accueil);
      await pret(page);
      // The made-up state is old: the page adds the notice « données en retard » (more than 36 hours), a few lines that a day on
      // time does not have. The first screen is measured as it is on a day on time.
      await page.evaluate(() => document.querySelector(".fraicheur-retard")?.remove());
      const m = await page.evaluate(() => {
        const cadre = (e: Element | null) => e?.getBoundingClientRect() ?? null;
        const bas = (selecteur: string) => cadre(document.querySelector(selecteur))?.bottom ?? Infinity;
        const outils = [...document.querySelectorAll<HTMLElement>(".scene-outils .bouton")];
        const terre = cadre(document.querySelector(".affiche"));
        return {
          sceneHaut: cadre(document.querySelector(".scene"))?.top ?? -1,
          terreHaut: terre?.top ?? Infinity,
          // What the window shows of the planet, across.
          terreLargeur: terre ? Math.min(innerWidth, terre.right) - Math.max(0, terre.left) : 0,
          bas: Object.fromEntries(
            [".atlas-definition", ".scene + .releve-note", ".scene-pied", ".scene-outils"].map((s) => [s, bas(s)]),
          ),
          gauche: Object.fromEntries(
            [".atlas-voisins", ".fraicheur", ".atlas-recherche", ".demarche"].map((s) => [s, bas(`.atlas-haut ${s}`)]),
          ),
          defile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          // The words of a button stay inside it.
          coupes: outils.filter((b) => b.scrollWidth > b.clientWidth + 1).length,
          dehors: outils.filter(
            (b) => b.getBoundingClientRect().left < 0 || b.getBoundingClientRect().right > innerWidth,
          ).length,
        };
      });
      const ou = `${accueil} à ${t.largeur} × ${t.hauteur} (${info.project.name})`;
      expect(m.sceneHaut, ou).toBeGreaterThanOrEqual(0);
      for (const [quoi, y] of Object.entries(m.bas)) expect(y, `${ou} : ${quoi}`).toBeLessThanOrEqual(t.hauteur);
      // On a computer, everything on the left is in the first screen too: the other countries, the date, the search, the two ways in.
      if (t.largeur >= 992)
        for (const [quoi, y] of Object.entries(m.gauche))
          if (y !== Infinity) expect(y, `${ou} : ${quoi}`).toBeLessThanOrEqual(t.hauteur);
      // A planet that is seen: its horizon in the upper two thirds of the screen, more than half the width of a phone.
      expect(m.terreHaut, `${ou} : l'horizon`).toBeLessThan(t.hauteur * 0.67);
      expect(m.terreLargeur, `${ou} : la planète`).toBeGreaterThan(Math.min(480, t.largeur * 0.5));
      expect(m.defile, ou).toBe(false);
      expect(m.coupes, `${ou} : un bouton dont le mot dépasse`).toBe(0);
      expect(m.dehors, `${ou} : un bouton hors de l'écran`).toBe(0);
    });
  }
}

for (const chemin of FAMILLES) {
  for (const prefixe of ["", "/en"]) {
    const adresse = chemin === "/" ? prefixe || "/" : `${prefixe}${chemin}`;
    test(`finition : ${adresse} ne montre ni « Chargement », ni fondu, ni animation au repos, et n'appelle aucun autre domaine`, async ({
      page,
      baseURL,
    }) => {
      const etrangeres: string[] = [];
      const origine = new URL(baseURL ?? "http://127.0.0.1:3101").origin;
      page.on("request", (r) => {
        const u = new URL(r.url());
        if (u.protocol === "http:" || u.protocol === "https:") if (u.origin !== origine) etrangeres.push(r.url());
      });
      await page.goto(adresse);
      await page.evaluate(() => document.fonts.ready);
      if ((await page.locator(".scene").count()) > 0) await pret(page);
      await page.waitForTimeout(600);
      const texte = await page.evaluate(() => document.body.innerText);
      expect(texte, adresse).not.toMatch(/Chargement|Loading/i);
      const mouvements = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a.playState === "running")
          .map(
            (a) =>
              `${(a.effect as KeyframeEffect | null)?.target?.className ?? "?"}:${(a as CSSTransition).transitionProperty ?? (a as CSSAnimation).animationName ?? "?"}`,
          ),
      );
      expect(mouvements, `${adresse} : rien ne bouge au repos`).toEqual([]);
      // Whole at once: the content is at its full opacity, with no ancestor that fades.
      const opacites = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("main, .contenu, .entete, .pied")].map((e) =>
          Number(getComputedStyle(e).opacity),
        ),
      );
      expect(
        opacites.every((o) => o === 1),
        adresse,
      ).toBe(true);
      expect(etrangeres, adresse).toEqual([]);
    });
  }
}

for (const accueil of ACCUEILS) {
  test(`finition : le globe de ${accueil} a une lueur et aucun contour clair`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(accueil);
    await pret(page);
    // No ring, no orbit, no arc: the scene has one pseudo-element, the glow, a colour seen through a gradient, with no border and no shadow.
    const css = await page.evaluate(() => {
      const scene = document.querySelector<HTMLElement>(".scene")!;
      const [avant, apres] = [getComputedStyle(scene, "::before"), getComputedStyle(scene, "::after")];
      const [boite, terre] = [
        scene.getBoundingClientRect(),
        document.querySelector(".affiche")!.getBoundingClientRect(),
      ];
      return {
        bordure: avant.borderTopWidth,
        voile: avant.maskImage,
        force: Number(avant.opacity),
        ombre: avant.boxShadow,
        apres: apres.content,
        terre: { x: terre.x + terre.width / 2, y: terre.y + terre.height / 2, r: terre.width / 2 },
        boite: { x: boite.x, y: boite.y },
      };
    });
    expect(css.bordure).toBe("0px");
    expect(css.voile).toContain("radial-gradient");
    expect(css.force).toBeLessThanOrEqual(0.2);
    expect(css.ombre).toBe("none");
    expect(["none", "normal"]).toContain(css.apres);
    // On the image: going out from the edge of the planet, the page never gets lighter, then darker, then lighter again: the
    // glow is a blue the page loses into, never a pale line. Measured in the sky, at angles where no word and no line stands.
    await page.addStyleTag({ content: ".etiquettes, .releve-note, .geste-lueur { visibility: hidden !important; }" });
    const image = await page.screenshot({ scale: "css" });
    const profil = await page.evaluate(
      async ([base64, { x, y, r }]) => {
        // The site's own policy refuses to fetch a data: address: the bytes are decoded here.
        const octets = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const bm = await createImageBitmap(new Blob([octets], { type: "image/png" }));
        const g = Object.assign(document.createElement("canvas"), { width: bm.width, height: bm.height }).getContext(
          "2d",
        )!;
        g.drawImage(bm, 0, 0);
        const lum = (px: number, py: number) => {
          const d = g.getImageData(Math.round(px), Math.round(py), 1, 1).data;
          return 0.2126 * d[0]! + 0.7152 * d[1]! + 0.0722 * d[2]!;
        };
        // The median of the angles at each distance.
        const angles = [240, 248, 256, 264, 272, 280, 288].map((deg) => (deg * Math.PI) / 180);
        return Array.from({ length: 20 }, (_, i) => {
          const d = r + 4 + i * 8;
          return angles.map((a) => lum(x + d * Math.cos(a), y + d * Math.sin(a))).sort((m, n) => m - n)[3]!;
        });
      },
      [image.toString("base64"), css.terre] as const,
    );
    const lu = profil.map((v) => Math.round(v)).join(" ");
    // From the edge outward the page only gets lighter (the glow fades into the ground), by at most a little noise.
    for (let i = 1; i < profil.length; i += 1)
      expect(profil[i]! - profil[i - 1]!, `luminance ${lu}`).toBeGreaterThanOrEqual(-1.5);
    // The glow is there: just outside the planet the page is darker than far from it; so there is no pale contour.
    expect(profil.at(-1)! - profil[0]!, `lueur : ${lu}`).toBeGreaterThanOrEqual(8);
  });
}

test("finition : la lueur du pointeur est petite et pâle, suit un pointeur fin, et n'existe ni au doigt ni en couleurs forcées", async ({
  page,
}, info) => {
  await page.goto("/");
  await pret(page);
  const lueur = page.locator(".geste-lueur");
  if (telephone(info)) {
    await expect(lueur).toBeHidden();
    return;
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // Nothing before the pointer has moved, then the light under it.
  await expect(lueur).toBeHidden();
  await codeLance(page);
  await page.mouse.move(300, 300);
  await expect(lueur).toBeVisible();
  // Half the radius it had, at 0.36 of its strength: 0.6 of the 0.6 it had.
  expect(
    await lueur.evaluate((e) => [Math.round(parseFloat(getComputedStyle(e).width)), getComputedStyle(e).opacity]),
  ).toEqual([461, "0.36"]);
  await page.mouse.move(420, 360, { steps: 4 });
  await expect.poll(() => lueur.evaluate((e) => (e as HTMLElement).style.transform)).toContain("420px");
  // The local Firefox does not emulate the motion and colour preferences (as for the print media in site.spec.ts).
  if (info.project.name.startsWith("firefox")) return;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(lueur).toBeHidden();
  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
  await expect(lueur).toBeHidden();
});

// Under 62 rem a haze ends the planet (DESIGN.md §8): it only lightens what is under it, and its last step is the colour of the
// page, so that no edge shows. On paper and in forced colours, where it would hide the planet, the mask of the scene does it.
test("finition : une brume termine la planète sous 62 rem, jamais sur le papier ni en couleurs forcées", async ({
  page,
  browserName,
}) => {
  const lire = () =>
    page.evaluate(() => {
      const scene = document.querySelector(".scene")!;
      const brume = getComputedStyle(scene, "::after");
      const teintes = brume.backgroundImage.match(/(?:rgb|color)\([^)]*\)/g) ?? [];
      const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
      const clarte = (couleur: string) => {
        g.fillStyle = couleur;
        g.fillRect(0, 0, 1, 1);
        const [r = 0, v = 0, b = 0] = g.getImageData(0, 0, 1, 1).data;
        return Math.round(0.2126 * r + 0.7152 * v + 0.0722 * b);
      };
      return {
        brume: !["none", "normal"].includes(brume.content),
        melange: brume.mixBlendMode,
        clartes: teintes.map(clarte),
        page: clarte(getComputedStyle(document.body).backgroundColor),
        masque: getComputedStyle(scene).maskImage,
      };
    });
  await page.goto("/");
  await pret(page);
  for (const width of [320, 432, 768, 991]) {
    await page.setViewportSize({ width, height: 900 });
    const vu = await lire();
    expect(vu.brume, `${width} px`).toBe(true);
    expect(vu.melange).toBe("lighten");
    expect(vu.masque).toBe("none");
    expect(vu.clartes.length).toBeGreaterThan(5);
    // From the night to the page, lighter at every step, never lighter than the page.
    expect(vu.clartes).toEqual([...vu.clartes].sort((a, b) => a - b));
    expect(vu.clartes.at(-1)).toBe(vu.page);
  }
  await page.setViewportSize({ width: 992, height: 900 });
  expect((await lire()).brume).toBe(false);
  // Firefox does not emulate these media (as above).
  if (browserName === "firefox") return;
  await page.setViewportSize({ width: 432, height: 900 });
  for (const media of [{ media: "print" }, { media: "screen", forcedColors: "active" }] as const) {
    await page.emulateMedia(media);
    const vu = await lire();
    expect(vu.brume, JSON.stringify(media)).toBe(false);
    expect(vu.masque, JSON.stringify(media)).toContain("gradient");
  }
});

test("finition : en mouvement réduit, la page n'écoute pas le pointeur", async ({
  browser,
  baseURL,
  browserName,
}, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  test.skip(browserName === "firefox", "Firefox n'émule pas la préférence de mouvement réduit");
  const contexte = await browser.newContext({ reducedMotion: "reduce", baseURL: baseURL ?? "http://127.0.0.1:3101" });
  const page = await contexte.newPage();
  await page.goto("/");
  await pret(page);
  await page.mouse.move(420, 360, { steps: 3 });
  await page.waitForTimeout(200);
  expect(await page.locator(".geste-lueur").evaluate((e) => (e as HTMLElement).style.transform)).toBe("");
  await contexte.close();
});

test("finition : la plaque de la carte des territoires change seulement de bord sous le pointeur", async ({
  page,
}, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/territoires");
  await page.evaluate(() => document.fonts.ready);
  const zone = page.locator(".carte-zone").first();
  await zone.scrollIntoViewIfNeeded();
  const avant = await zone.evaluate((e) => getComputedStyle(e).borderTopColor);
  const boite = await zone.boundingBox();
  if (!boite) throw new Error("pas de plaque");
  await page.mouse.move(boite.x + 20, boite.y + 20);
  await page.mouse.move(boite.x + 60, boite.y + 40, { steps: 4 });
  await page.waitForTimeout(150);
  expect(await zone.evaluate((e) => getComputedStyle(e).borderTopColor)).not.toBe(avant);
});

for (const chemin of FAMILLES) {
  test(`finition : ${chemin} ne défile pas de côté, de 360 à 1920 px`, async ({ page }, info) => {
    test.skip(
      telephone(info),
      "la largeur est celle du téléphone : les autres largeurs sont essayées sur l'ordinateur",
    );
    await page.goto(chemin);
    for (const largeur of [360, 412, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.waitForTimeout(80);
      const [total, visible] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(total, `${chemin} à ${largeur} px`).toBeLessThanOrEqual(visible ?? 0);
    }
  });
}
