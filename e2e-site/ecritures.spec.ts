import { expect, test, type Page } from "@playwright/test";
import { PAGES_ECRITURE } from "./ecritures";

// The writing of the site (DESIGN.md §6): every font expected is loaded and really drawn, whatever the time it takes to
// arrive. On 16/12/2026 « font-display: optional » kept the fallback for good as soon as a font came a moment
// after the first paint: Arial everywhere, the values and numbers enlarged to the width of a monospace. Nothing was red,
// because every test read words, never how they are drawn. The fonts are therefore late on purpose here.

const RETARD = 800;

type Famille = "texte" | "titre" | "mono";
type Ecriture = { famille: Famille; taille: string; graisse: string };
type Controle = { quoi: string; selecteur: string } & Ecriture;

/** What each part is written with at 1280 px: the body text, a title, the numbers of the tables, the file names. */
const CONTROLES: Record<string, Controle[]> = {
  "/": [
    { quoi: "le chiffre-titre", selecteur: ".chiffre-titre", famille: "titre", taille: "52px", graisse: "600" },
    {
      quoi: "un nombre du tableau des pays",
      selecteur: ".fiche td.n",
      famille: "texte",
      taille: "16px",
      graisse: "500",
    },
    {
      quoi: "un pays du tableau",
      selecteur: ".fiche tbody th",
      famille: "texte",
      taille: "16px",
      graisse: "600",
    },
  ],
  "/donnees": [
    { quoi: "le titre", selecteur: "main h1", famille: "titre", taille: "52px", graisse: "600" },
    // The name of a content, what is in it, and the key of a file; the command that checks one.
    { quoi: "un contenu", selecteur: ".fiche tbody th", famille: "texte", taille: "16px", graisse: "600" },
    { quoi: "ce qu’il contient", selecteur: ".fiche tbody .d", famille: "texte", taille: "14px", graisse: "400" },
    { quoi: "la touche d’un fichier", selecteur: ".fiche .bouton", famille: "texte", taille: "14px", graisse: "500" },
    { quoi: "une commande", selecteur: "main pre.valeur", famille: "mono", taille: "14px", graisse: "400" },
  ],
  "/ministeres": [
    { quoi: "le titre", selecteur: "main h1", famille: "titre", taille: "52px", graisse: "600" },
    {
      quoi: "un nombre de la première colonne",
      selecteur: ".fiche td.n:not(.z)",
      famille: "texte",
      taille: "16px",
      graisse: "500",
    },
    {
      quoi: "un nom de ministère",
      selecteur: ".fiche tbody th u",
      famille: "texte",
      taille: "16px",
      graisse: "600",
    },
  ],
  "/radiographie/service.example": [
    {
      quoi: "une valeur brute",
      selecteur: ".couches .valeur",
      famille: "mono",
      taille: "16px",
      graisse: "400",
    },
    { quoi: "le numéro d’une couche", selecteur: ".couche-numero", famille: "texte", taille: "14px", graisse: "600" },
  ],
  "/qualite": [{ quoi: "le titre", selecteur: "main h1", famille: "titre", taille: "52px", graisse: "600" }],
  "/societes": [
    { quoi: "le titre", selecteur: "main h1", famille: "titre", taille: "52px", graisse: "600" },
    {
      quoi: "un nombre de la première colonne",
      selecteur: ".fiche td.n:not(.z)",
      famille: "texte",
      taille: "16px",
      graisse: "500",
    },
  ],
};

// The original file of the text's font has no narrow no-break space: a browser then draws one of half its width, and
// « 428 000 000 » reads as one word. Ours gives it the width of the font's own space (app/fonts.ts).
test("l'espace fine des nombres a la largeur d'une espace dans la police du texte", async ({ page }) => {
  await page.goto("/");
  const largeurs = await page.evaluate(async () => {
    await document.fonts.ready;
    const temoin = document.createElement("span");
    temoin.style.cssText = "position: absolute; white-space: pre; font-size: 100px";
    document.body.append(temoin);
    const de = (texte: string) => {
      temoin.textContent = texte;
      return temoin.getBoundingClientRect().width;
    };
    const lues = { espace: de("8 0") - de("80"), fine: de("8\u202f0") - de("80") };
    temoin.remove();
    return lues;
  });
  expect(largeurs.espace, "l'espace").toBeGreaterThan(15);
  expect(Math.abs(largeurs.fine - largeurs.espace), "l'espace fine").toBeLessThan(1);
});

/** For each element asked: its computed writing, and whether it is drawn like a witness of the same font file. */
const lire = (page: Page, selecteurs: string[]) =>
  page.evaluate(async (liste) => {
    const faces: { famille: string; url: string; poids: string }[] = [];
    const affichages = new Set<string>();
    for (const feuille of document.styleSheets)
      for (const regle of feuille.cssRules) {
        if (!regle.cssText.startsWith("@font-face")) continue;
        const style = (regle as CSSFontFaceRule).style;
        const url = /url\(["']?([^"')]+)/.exec(style.getPropertyValue("src"))?.[1];
        if (url === undefined) continue;
        affichages.add(style.getPropertyValue("font-display"));
        // The latin half: the latin-ext one begins at U+0100.
        if (/^U\+0?100/i.test(style.getPropertyValue("unicode-range"))) continue;
        faces.push({
          famille: style.getPropertyValue("font-family").replace(/["']/g, ""),
          url: new URL(url, feuille.href ?? location.href).href,
          poids: style.getPropertyValue("font-weight") || "400",
        });
      }
    const MOT = /[\p{L}\p{N}]/u; // a letter or a digit: a table of the made-up state may count « 4 »
    let numero = 0;
    const lus = [];
    for (const selecteur of liste) {
      const element = [...document.querySelectorAll(selecteur)].find(
        (e) => e.getClientRects().length > 0 && MOT.test(e.textContent ?? ""),
      );
      // Its own words first (the text beside a file name), otherwise those of what it holds (a link in a cell).
      const marcheur = element && document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const noeuds: Text[] = [];
      for (let n = marcheur?.nextNode(); n; n = marcheur?.nextNode())
        if (MOT.test((n as Text).data)) noeuds.push(n as Text);
      const noeud = noeuds.find((n) => n.parentElement === element) ?? noeuds[0];
      const parent = noeud?.parentElement;
      if (!noeud || !parent) {
        lus.push(null);
        continue;
      }
      const s = getComputedStyle(parent);
      const [famille = "", ...secours] = s.fontFamily.split(",").map((f) => f.trim());
      const nom = famille.replace(/["']/g, "");
      const debut = noeud.data.search(/\S/);
      let fin = Math.min(noeud.data.length, debut + 14);
      const plage = document.createRange();
      plage.setStart(noeud, debut);
      plage.setEnd(noeud, fin);
      while (plage.getClientRects().length > 1 && fin > debut + 1) plage.setEnd(noeud, (fin -= 1));
      // A space left at the end of a line has no width there, and has one in the witness: it is left out.
      while (fin > debut + 1 && /\s/.test(noeud.data[fin - 1] ?? "")) plage.setEnd(noeud, (fin -= 1));
      const largeur = plage.getBoundingClientRect().width;
      const graisse = Number(s.fontWeight);
      // The face a browser takes: the one that covers the weight, otherwise the closest one of the family.
      const ecart = (poids: string) => {
        const [a = 0, b = a] = poids.split(" ").map(Number);
        return graisse < a ? a - graisse : graisse > b ? graisse - b : 0;
      };
      const face = faces.filter((f) => f.famille === nom).sort((x, y) => ecart(x.poids) - ecart(y.poids))[0];
      let duSite = false;
      if (face) {
        // A witness of the same file under another name, beside the text, inheriting all the rest of its writing.
        const temoin = new FontFace(`temoin${numero}`, `url("${face.url}")`, { weight: face.poids });
        await temoin.load();
        document.fonts.add(temoin);
        const copie = document.createElement("span");
        copie.textContent = noeud.data;
        copie.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font-family:${[`temoin${numero}`, ...secours].join(",")}`;
        numero += 1;
        parent.append(copie);
        await document.fonts.ready;
        const meme = document.createRange();
        meme.setStart(copie.firstChild!, debut);
        meme.setEnd(copie.firstChild!, fin);
        duSite = Math.abs(meme.getBoundingClientRect().width - largeur) < 0.6;
        copie.remove();
        document.fonts.delete(temoin);
      }
      lus.push({ famille: nom, taille: s.fontSize, graisse: s.fontWeight, duSite, texte: plage.toString() });
    }
    // Every word of the page starts its list of fonts with one of the site's three.
    const autres = new Set<string>();
    for (const e of document.querySelectorAll("header *, main *, footer *")) {
      if (![...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && /\S/.test(n.textContent ?? ""))) continue;
      const premiere = (getComputedStyle(e).fontFamily.split(",")[0] ?? "").replace(/["']/g, "").trim();
      if (!["texte", "titre", "mono"].includes(premiere)) autres.add(`${e.tagName.toLowerCase()} : ${premiere}`);
      // A bold value needs the bold file of the monospace: without it the browser thickens the regular one itself.
      const gras = premiere === "mono" && Number(getComputedStyle(e).fontWeight) >= 500;
      if (gras && !faces.some((f) => f.famille === "mono" && f.poids === "500"))
        autres.add(`${e.tagName.toLowerCase()} : gras sans sa police`);
    }
    const chargees = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, ""));
    return { lus, autres: [...autres], chargees, affichages: [...affichages] };
  }, selecteurs);

test.describe("les écritures du site", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1000, "les tailles attendues sont celles de l’ordinateur");

  test("écriture : la page ne se montre qu’avec ses polices", async ({ page }) => {
    // The fonts wait for the first reading, not for a delay: on a busy machine a delay ends before the page is read.
    let laisserPasser = () => {};
    const passage = new Promise<void>((fini) => {
      laisserPasser = fini;
    });
    await page.route("**/*.woff2", async (route) => {
      await passage;
      await route.continue();
    });
    await page.goto("/donnees", { waitUntil: "domcontentloaded" });
    const lue = () =>
      page.evaluate(() => ({
        visible: getComputedStyle(document.body).opacity === "1",
        polices: ["600 1em titre", "400 1em texte", "400 1em mono"].every((f) => document.fonts.check(f)),
      }));
    expect(await lue(), "avant les polices").toEqual({ visible: false, polices: false });
    laisserPasser();
    await expect.poll(async () => (await lue()).visible).toBe(true);
    expect(await lue(), "quand la page se montre").toEqual({ visible: true, polices: true });
  });

  for (const chemin of PAGES_ECRITURE) {
    test(`écriture : ${chemin}, polices arrivées en retard, chaque mot dans la sienne`, async ({ page }) => {
      await page.route("**/*.woff2", async (route) => {
        await new Promise((fini) => setTimeout(fini, RETARD));
        await route.continue();
      });
      await page.goto(chemin);
      await page.evaluate(() => document.fonts.ready);
      const attendus = CONTROLES[chemin.replace(/^\/en(?=\/|$)/, "") || "/"] ?? [];
      const { lus, autres, chargees, affichages } = await lire(page, [
        "main h1",
        "main p",
        ...attendus.map((c) => c.selecteur),
      ]);
      expect(autres, "mots écrits dans une autre police que celles du site").toEqual([]);
      expect(chargees, "les polices du titre et du texte sont chargées").toEqual(
        expect.arrayContaining(["titre", "texte"]),
      );
      const [titre, texte, ...autresLus] = lus;
      expect(titre, "un titre à lire").not.toBeNull();
      expect(titre).toMatchObject({ duSite: true });
      expect(texte, "un paragraphe à lire").not.toBeNull();
      expect(texte).toMatchObject({ duSite: true });
      attendus.forEach((c, i) => {
        const lu = autresLus[i];
        expect(lu, `${c.quoi} : présent`).not.toBeNull();
        expect(lu, `${c.quoi} : écrit comme prévu`).toMatchObject({
          famille: c.famille,
          taille: c.taille,
          graisse: c.graisse,
          duSite: true,
        });
      });
      // Last, what the site declares (read after what it draws, which is what a visitor sees).
      expect(affichages, "font-display de chaque police du site").toEqual(["block"]);
    });
  }
});
