import { expect, type Page, test } from "@playwright/test";
import { attendrePlaques } from "./plaques";
import { telephone } from "./appareil";

// The finish of the site (chantier 6, « Brume geste », DESIGN.md §4, §7, §8): the home's first screen holds whole at the four
// sizes of the charter, in both languages; no page shows « Chargement », a fade or an animation at rest; no request leaves the
// site; the globe has a glow and no ring; the pointer's light is off for a visitor who asked for less motion or for forced
// colours and is never driven by a touch; the buttons of the globe keep their words on a phone of 360 px; nothing scrolls
// sideways from 360 to 1920 px. On the made-up published state of scripts/donnees-essai.ts, door and indexing open.

const TAILLES = [
  { nom: "ordinateur portable", largeur: 1366, hauteur: 768 },
  { nom: "ordinateur", largeur: 1920, hauteur: 1080 },
  { nom: "Pixel 7", largeur: 412, hauteur: 915 },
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
  await attendrePlaques(page);
}

for (const accueil of ACCUEILS) {
  for (const t of TAILLES) {
    test(`finition : le premier écran de ${accueil} tient en entier à ${t.largeur} × ${t.hauteur} (${t.nom})`, async ({ page }, info) => {
      // A phone project keeps its own touch screen; the sizes are set by the test, whatever the project.
      await page.setViewportSize({ width: t.largeur, height: t.hauteur });
      await page.goto(accueil);
      await pret(page);
      // The made-up state is old: the page adds the notice « données en retard » (more than 36 hours), a few lines that a day on
      // time does not have. The first screen is measured as it is on a day on time.
      await page.evaluate(() => document.querySelector(".fraicheur-retard")?.remove());
      const m = await page.evaluate(() => {
        const bas = (selecteur: string) => document.querySelector(selecteur)?.getBoundingClientRect().bottom ?? Infinity;
        const scene = document.querySelector(".atlas-globe .scene")?.getBoundingClientRect();
        const outils = [...document.querySelectorAll<HTMLElement>(".scene-outils .bouton")].filter((b) => getComputedStyle(b).display !== "none");
        return {
          sceneHaut: scene?.top ?? -1,
          sceneBas: scene?.bottom ?? Infinity,
          sceneLargeur: scene?.width ?? 0,
          outilsBas: Math.max(0, ...outils.map((b) => b.getBoundingClientRect().bottom)),
          legendeBas: bas(".atlas-globe-bloc .releve-note"),
          resumeBas: bas(".atlas-globe-bloc details"),
          defile: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          // The words of a button stay inside it.
          coupes: outils.filter((b) => b.scrollWidth > b.clientWidth + 1).length,
          dehors: outils.filter((b) => b.getBoundingClientRect().left < 0 || b.getBoundingClientRect().right > innerWidth).length,
        };
      });
      const ou = `${accueil} à ${t.largeur} × ${t.hauteur} (${info.project.name})`;
      expect(m.sceneHaut, ou).toBeGreaterThanOrEqual(0);
      expect(m.sceneBas, `${ou} : le globe entier`).toBeLessThanOrEqual(t.hauteur);
      expect(m.outilsBas, `${ou} : ses boutons`).toBeLessThanOrEqual(t.hauteur);
      expect(m.legendeBas, `${ou} : sa légende`).toBeLessThanOrEqual(t.hauteur);
      // The English question wraps onto two lines and its definition is longer: on the smallest phone the line « How to read this
      // globe », under the legend, is below the fold; the legend, the globe and its buttons are not.
      if (!(accueil === "/en" && t.largeur === 360)) expect(m.resumeBas, `${ou} : « Comment lire ce globe »`).toBeLessThanOrEqual(t.hauteur);
      expect(m.sceneLargeur, `${ou} : un globe qu'on distingue`).toBeGreaterThanOrEqual(200);
      expect(m.defile, ou).toBe(false);
      expect(m.coupes, `${ou} : un bouton dont le mot dépasse`).toBe(0);
      expect(m.dehors, `${ou} : un bouton hors de l'écran`).toBe(0);
    });
  }
}

for (const chemin of FAMILLES) {
  for (const prefixe of ["", "/en"]) {
    const adresse = chemin === "/" ? prefixe || "/" : `${prefixe}${chemin}`;
    test(`finition : ${adresse} ne montre ni « Chargement », ni fondu, ni animation au repos, et n'appelle aucun autre domaine`, async ({ page, baseURL }) => {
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
          .map((a) => `${(a.effect as KeyframeEffect | null)?.target?.className ?? "?"}:${(a as CSSTransition).transitionProperty ?? (a as CSSAnimation).animationName ?? "?"}`),
      );
      expect(mouvements, `${adresse} : rien ne bouge au repos`).toEqual([]);
      // Whole at once: the content is at its full opacity, with no ancestor that fades.
      const opacites = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main, .contenu, .entete, .pied")].map((e) => Number(getComputedStyle(e).opacity)));
      expect(opacites.every((o) => o === 1), adresse).toBe(true);
      expect(etrangeres, adresse).toEqual([]);
    });
  }
}

for (const accueil of ACCUEILS) {
  test(`finition : le globe de ${accueil} a une lueur et aucun contour clair`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(accueil);
    await pret(page);
    // No ring, no orbit, no arc: the scene has one pseudo-element, the glow, a shadow with no border and no fill.
    const css = await page.evaluate(() => {
      const scene = document.querySelector<HTMLElement>(".atlas-globe .scene");
      if (!scene) return null;
      const avant = getComputedStyle(scene, "::before");
      const apres = getComputedStyle(scene, "::after");
      return {
        bordure: avant.borderTopWidth,
        fond: avant.backgroundColor,
        image: avant.backgroundImage,
        ombre: avant.boxShadow,
        masque: avant.maskImage,
        apresContenu: apres.content,
        sphere: scene.style.getPropertyValue("--sphere"),
      };
    });
    expect(css).not.toBeNull();
    expect(css?.bordure).toBe("0px");
    expect(css?.fond).toBe("rgba(0, 0, 0, 0)");
    expect(css?.image).toBe("none");
    expect(css?.ombre).not.toBe("none");
    expect(css?.apresContenu === "none" || css?.apresContenu === "normal").toBe(true);
    expect(Number(css?.sphere)).toBeGreaterThan(0.5);
    expect(Number(css?.sphere)).toBeLessThan(1);
    // On the image: going out from the edge of the sphere, the page never gets lighter, then darker, then lighter again: the
    // glow is a blue the page loses into, never a pale line. Measured on the scene's own pixels, at eight angles.
    const boite = await page.locator(".atlas-globe .scene").boundingBox();
    if (!boite) throw new Error("pas de scène");
    const marge = 90;
    const png = await page.screenshot({ scale: "css", clip: { x: boite.x - marge, y: boite.y - marge, width: boite.width + 2 * marge, height: boite.height + 2 * marge } });
    const mesure = await page.evaluate(
      async ([base64, largeur, hauteur, partSphere, m]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${base64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        if (!g) return [];
        g.drawImage(img, 0, 0);
        const cx = (largeur as number) / 2 + (m as number);
        const cy = (hauteur as number) / 2 + (m as number);
        const rayon = ((largeur as number) * (partSphere as number)) / 2;
        const lum = (x: number, y: number) => {
          const d = g.getImageData(Math.round(x), Math.round(y), 1, 1).data;
          return 0.2126 * (d[0] ?? 0) + 0.7152 * (d[1] ?? 0) + 0.0722 * (d[2] ?? 0);
        };
        // The median of eight angles at each distance: a plate or a thread that crosses the edge at one angle changes nothing.
        const angles = [20, 50, 80, 100, 130, 160, 200, 340].map((deg) => (deg * Math.PI) / 180);
        const profil: number[] = [];
        for (let d = 6; d <= 70; d += 4) {
          const v = angles.map((a) => lum(cx + (rayon + d) * Math.cos(a), cy + (rayon + d) * Math.sin(a))).sort((x, y) => x - y);
          profil.push(((v[3] ?? 0) + (v[4] ?? 0)) / 2);
        }
        return profil;
      },
      [png.toString("base64"), boite.width, boite.height, css?.sphere ? Number(css.sphere) : 0.89, marge] as const,
    );
    const profil = mesure;
    const lu = profil.map((v) => Math.round(v)).join(" ");
    // From the edge outward the page only gets lighter (the glow fades into the ground), by at most a little noise.
    for (let i = 1; i < profil.length; i += 1) expect((profil[i] ?? 0) - (profil[i - 1] ?? 0), `luminance ${lu}`).toBeGreaterThanOrEqual(-3);
    // And the first pixels outside the sphere are not lighter than the page far away: no pale contour.
    expect((profil[0] ?? 0) - (profil.at(-1) ?? 0), `contour clair : ${lu}`).toBeLessThanOrEqual(2);
    // The glow is there: just outside the sphere the page is darker than far from it.
    expect((profil.at(-1) ?? 0) - (profil[0] ?? 0), `lueur : ${lu}`).toBeGreaterThanOrEqual(8);
  });
}

test("finition : la lueur du pointeur s'éteint en mouvement réduit et en couleurs forcées, et ne suit jamais un doigt", async ({ page }, info) => {
  await page.goto("/");
  await pret(page);
  if (telephone(info)) {
    // A finger drags the globe: nothing of the pointer's gesture is written on a plate or a key.
    const bouton = page.locator(".scene-outils .bouton").last();
    const boite = await bouton.boundingBox();
    if (!boite) throw new Error("pas de bouton");
    await page.touchscreen.tap(boite.x + boite.width / 2, boite.y + boite.height / 2);
    expect(await bouton.evaluate((e) => e.style.getPropertyValue("--ax"))).toBe("");
    return;
  }
  const lueur = page.locator(".geste-lueur");
  await expect(lueur).toBeVisible();
  await page.mouse.move(300, 300);
  await page.mouse.move(420, 360, { steps: 4 });
  await expect.poll(() => lueur.evaluate((e) => (e as HTMLElement).style.transform)).toContain("420px");
  // The owner's Firefox does not emulate the motion and colour preferences (as for the print media in site.spec.ts).
  if (info.project.name.startsWith("firefox")) return;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(lueur).toBeHidden();
  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
  await expect(lueur).toBeHidden();
});

test("finition : en mouvement réduit, la page n'écoute pas le pointeur", async ({ browser, baseURL, browserName }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  test.skip(browserName === "firefox", "Firefox n'émule pas la préférence de mouvement réduit");
  const contexte = await browser.newContext({ reducedMotion: "reduce", baseURL: baseURL ?? "http://127.0.0.1:3101" });
  const page = await contexte.newPage();
  await page.goto("/");
  await pret(page);
  const bouton = page.locator(".scene-outils .bouton").last();
  const boite = await bouton.boundingBox();
  if (!boite) throw new Error("pas de bouton");
  await page.mouse.move(boite.x + 4, boite.y + 4, { steps: 3 });
  await page.waitForTimeout(200);
  expect(await bouton.evaluate((e) => e.style.getPropertyValue("--ax"))).toBe("");
  expect(await page.locator(".atlas-globe .scene").evaluate((e) => e.style.getPropertyValue("--gx"))).toBe("");
  // Pressed, the key does not shrink either: reduced motion keeps its sink (a shadow) and drops the squeeze.
  await page.mouse.down();
  await page.waitForTimeout(300);
  expect(await bouton.evaluate((e) => getComputedStyle(e).transform), "touche enfoncée en mouvement réduit").toBe("none");
  await page.mouse.up();
  await contexte.close();
});

test("finition : une touche enfoncée rétrécit un peu, sauf pour qui demande moins d'animations", async ({ page }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await pret(page);
  const bouton = page.locator(".scene-outils .bouton").last();
  await bouton.hover();
  await page.mouse.down();
  await expect.poll(() => bouton.evaluate((e) => getComputedStyle(e).transform), "touche enfoncée").toMatch(/matrix\(0\.97/);
  await page.mouse.up();
});

test("finition : une touche se redresse quand le pointeur sort de la fenêtre ou que la fenêtre perd le focus", async ({ page }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await pret(page);
  const bouton = page.locator(".scene-outils .bouton").last();
  const boite = await bouton.boundingBox();
  if (!boite) throw new Error("pas de bouton");
  const penche = () => bouton.evaluate((e) => e.style.getPropertyValue("--ax"));
  for (const sortie of ["pointeur", "focus"] as const) {
    // From elsewhere each time: a browser sends no move for a pointer that stays where it is.
    await page.mouse.move(5, 5);
    await page.mouse.move(boite.x + boite.width - 2, boite.y + boite.height - 2, { steps: 4 });
    await expect.poll(penche, "penchée sous le pointeur").not.toBe("");
    // The pointer leaves the page (its root element), or the window loses the focus: the key stands up at once.
    if (sortie === "pointeur") await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent("pointerleave")));
    else await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await expect.poll(penche, `redressée (${sortie})`).toBe("");
  }
});

// The hovered key, plate, row and list item are lit by a white gradient under a fine pointer, and by none in forced colours
// and in reduced transparency (the text takes a system colour there, which a white light could make unreadable).
const SURVOLS = [
  { nom: "une touche", chemin: "/", selecteur: ".scene-outils .bouton", dernier: true },
  { nom: "une plaque", chemin: "/radiographie/service.example", selecteur: ".couche", dernier: false },
  { nom: "une rangée de tableau", chemin: "/ministeres", selecteur: ".releve-table tbody tr", dernier: false },
  { nom: "un élément de liste", chemin: "/pays/etats-unis", selecteur: ".liste-societes li", dernier: false },
] as const;

async function fondSousLePointeur(page: Page, survol: (typeof SURVOLS)[number]): Promise<string> {
  await page.goto(survol.chemin);
  if (survol.chemin === "/") await pret(page);
  else await page.evaluate(() => document.fonts.ready);
  const cibles = page.locator(survol.selecteur);
  const cible = survol.dernier ? cibles.last() : cibles.first();
  await cible.scrollIntoViewIfNeeded();
  await cible.hover();
  return cible.evaluate((e) => getComputedStyle(e).backgroundImage);
}

test("finition : sous un pointeur fin, une touche, une plaque, une rangée et un élément de liste s'éclairent", async ({ page }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const survol of SURVOLS) expect(await fondSousLePointeur(page, survol), survol.nom).toMatch(/radial-gradient/);
});

test("finition : en couleurs forcées, aucun dégradé blanc sous le pointeur", async ({ page, browserName }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  test.skip(browserName === "firefox", "Firefox n'émule pas les couleurs forcées");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ forcedColors: "active" });
  for (const survol of SURVOLS) expect(await fondSousLePointeur(page, survol), `${survol.nom} en couleurs forcées`).toBe("none");
});

test("finition : en transparence réduite, aucun dégradé blanc sous le pointeur", async ({ page, browserName }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  test.skip(browserName !== "chromium", "la transparence réduite ne s'émule que par le protocole de Chromium");
  await page.setViewportSize({ width: 1440, height: 900 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
  for (const survol of SURVOLS) expect(await fondSousLePointeur(page, survol), `${survol.nom} en transparence réduite`).toBe("none");
});

test("finition : la plaque de la carte des territoires ne reçoit pas la lumière du pointeur, seulement un bord plus net", async ({ page }, info) => {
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
  // No variable written on the plate (every shape of the map would inherit it), but its border still answers the pointer.
  expect(await zone.evaluate((e) => [e.style.getPropertyValue("--lx"), e.style.getPropertyValue("--ly")])).toEqual(["", ""]);
  expect(await zone.evaluate((e) => getComputedStyle(e).borderTopColor)).not.toBe(avant);
});

test("finition : une touche penche vers le pointeur fin de 3 px au plus, et la scène glisse de 3 px au plus", async ({ page }, info) => {
  test.skip(telephone(info), "le pointeur fin n'existe pas sur un téléphone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await pret(page);
  const bouton = page.locator(".scene-outils .bouton").last();
  const boite = await bouton.boundingBox();
  if (!boite) throw new Error("pas de bouton");
  await page.mouse.move(boite.x + boite.width - 2, boite.y + boite.height - 2, { steps: 4 });
  await expect.poll(() => bouton.evaluate((e) => e.style.getPropertyValue("--ax"))).not.toBe("");
  const pente = await bouton.evaluate((e) => [parseFloat(e.style.getPropertyValue("--ax")), parseFloat(e.style.getPropertyValue("--ay"))]);
  expect(Math.abs(pente[0] ?? 99)).toBeLessThanOrEqual(3);
  expect(Math.abs(pente[1] ?? 99)).toBeLessThanOrEqual(2.5);
  const glisse = await page.locator(".atlas-globe .scene").evaluate((e) => {
    const t = getComputedStyle(e, "::before").transform;
    const m = /matrix\(([^)]+)\)/.exec(t);
    const v = m?.[1]?.split(",").map(Number) ?? [1, 0, 0, 1, 0, 0];
    return [Math.abs(v[4] ?? 0), Math.abs(v[5] ?? 0)];
  });
  expect(glisse[0]).toBeLessThanOrEqual(3.01);
  expect(glisse[1]).toBeLessThanOrEqual(3.01);
});

for (const chemin of FAMILLES) {
  test(`finition : ${chemin} ne défile pas de côté, de 360 à 1920 px`, async ({ page }, info) => {
    test.skip(telephone(info), "la largeur est celle du téléphone : les autres largeurs sont essayées sur l'ordinateur");
    await page.goto(chemin);
    for (const largeur of [360, 412, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.waitForTimeout(80);
      const [total, visible] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(total, `${chemin} à ${largeur} px`).toBeLessThanOrEqual(visible ?? 0);
    }
  });
}
