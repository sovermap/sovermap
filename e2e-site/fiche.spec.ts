// The data tables (components/texte/Fiche.tsx), on every family of pages that has one: a grid on the screen that stays a
// table for a screen reader; no cell wider than its place, no text over another; a number on the first line of its name; and
// the columns that keep their width when the rows are sorted or searched.
import { expect, type Page, test } from "@playwright/test";
import { en } from "../lib/i18n/en";
import { fr } from "../lib/i18n/fr";
import { saisir, telephone } from "./appareil";

const PAGES = [
  "/",
  "/ministeres",
  "/en/ministeres",
  "/ministeres/ministere-de-l-exemple",
  "/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple",
  "/demarches",
  "/en/demarches",
  "/societes",
  "/en/societes",
  "/pays/etats-unis",
  "/regions/53-bretagne",
  "/departements/35-ille-et-vilaine",
  "/communes/35238-rennes",
  "/qualite",
  "/en/qualite",
  "/donnees",
  "/en/donnees",
] as const;

for (const chemin of PAGES) {
  test(`fiches : ${chemin}, chaque tableau garde ses rôles, son titre et l'ordre de ses cellules`, async ({ page }) => {
    await page.goto(chemin);
    const tableaux = await page.locator("table").evaluateAll((ts) =>
      ts.map((t) => {
        const roles = (e: Element) => e.getAttribute("role");
        const enfants = (e: Element) => [...e.children];
        return {
          titre: document.getElementById(t.getAttribute("aria-labelledby") ?? "")?.textContent?.trim() ?? "",
          role: roles(t),
          groupes: enfants(t).map(roles),
          entetes: [...(t.querySelector("thead tr")?.children ?? [])].map(roles),
          // One line for each kind of row: its roles, its kinds of cells.
          rangs: [
            ...new Set(
              [...t.querySelectorAll(":is(tbody, tfoot) > tr")].map((tr) =>
                [roles(tr), ...enfants(tr).map((c) => `${roles(c)}${/\b[nsdt]\b/.exec(c.className)?.[0] ?? ""}`)].join(
                  " ",
                ),
              ),
            ),
          ],
        };
      }),
    );
    expect(tableaux.length, chemin).toBeGreaterThan(0);
    for (const t of tableaux) {
      const ou = `${chemin} « ${t.titre} »`;
      expect(t.titre, ou).not.toBe("");
      expect(t.role, ou).toBe("table");
      expect(new Set(t.groupes), ou).toEqual(new Set(["rowgroup"]));
      expect(new Set(t.entetes), ou).toEqual(new Set(["columnheader"]));
      for (const rang of t.rangs) {
        // The name, its numbers, who serves it and from where, then the rest; or the keys of its files.
        expect(rang, ou).toMatch(/^row rowheader(( celln)*( cells)?( celld)?| cellt)$/);
        expect(rang.split(" ").length - 1, `${ou} : une cellule par colonne`).toBe(t.entetes.length);
      }
    }
  });
}

/** What does not hold in the tables of a page, in words. */
const mesurer = (page: Page) =>
  page.evaluate(() => {
    const fautes: string[] = [];
    const boites = (e: Element) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return [...r.getClientRects()].filter((x) => x.width > 1);
    };
    const place = (x: DOMRect) => `${x.left} ${x.top} ${x.width}`;
    const textes = (e: Element) => {
      // The words kept for a screen reader are cut to a pixel: nobody sees the room that they would take.
      const caches = new Set([...e.querySelectorAll(".cache")].flatMap(boites).map(place));
      return boites(e).filter((x) => !caches.has(place(x)));
    };
    const base = (e: Element) => {
      const repere = document.createElement("span");
      repere.style.cssText = "display:inline-block;width:0;height:0";
      const texte = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode();
      if (texte?.parentNode == null) return null;
      texte.parentNode.insertBefore(repere, texte);
      const y = repere.getBoundingClientRect().bottom;
      repere.remove();
      return y;
    };
    const racine = document.documentElement;
    if (racine.scrollWidth > racine.clientWidth) fautes.push(`la page défile de côté (${racine.scrollWidth} px)`);
    for (const table of document.querySelectorAll(".fiche")) {
      const bord = table.getBoundingClientRect().right;
      for (const tr of table.querySelectorAll("tr")) {
        const cellules = [...tr.children].filter((c) => getComputedStyle(c).display !== "none");
        const nom = (tr.textContent ?? "").slice(0, 40);
        const vues = cellules.map(textes);
        if (vues.flat().some((b) => b.right > bord - 8)) fautes.push(`« ${nom} » sort du cadre`);
        for (const [i, a] of vues.entries())
          for (const b of vues.slice(i + 1))
            if (
              a.some((p) =>
                b.some(
                  (q) => p.right > q.left + 1 && q.right > p.left + 1 && p.bottom > q.top + 5 && q.bottom > p.top + 5,
                ),
              )
            )
              fautes.push(`« ${nom} » : deux textes l'un sur l'autre`);
        const [titre, nombre] = cellules;
        if (tr.closest("tbody") === null || titre === undefined || !nombre?.classList.contains("n")) continue;
        const [y1, y2] = [base(titre), base(nombre)];
        if (y1 !== null && y2 !== null && Math.abs(y1 - y2) > 1)
          fautes.push(`« ${nom} » : son nombre est à ${Math.round(y2 - y1)} px de sa ligne`);
      }
    }
    return fautes;
  });

for (const chemin of PAGES) {
  test(`fiches : ${chemin} tient à chaque largeur, le nombre sur la ligne du nom`, async ({ page }, info) => {
    await page.goto(chemin);
    for (const largeur of telephone(info) ? [360, 432] : [768, 1366, 1707]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      expect(await mesurer(page), `${chemin} à ${largeur} px`).toEqual([]);
    }
  });
}

test("fiches : les touches des fichiers du jour tiennent dès 305 px, chaque mot entier, 44 px sous le doigt", async ({
  page,
}, info) => {
  for (const chemin of ["/donnees", "/en/donnees"]) {
    await page.goto(chemin);
    for (const largeur of telephone(info) ? [305, 320, 360, 390, 432] : [768, 1366, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      const ou = `${chemin} à ${largeur} px`;
      expect(await mesurer(page), ou).toEqual([]);
      const fautes = await page.locator('table[aria-labelledby="donnees-fichiers"]').evaluate((table) => {
        const trouvees: string[] = [];
        // A word is cut when its letters stand on two lines.
        const marche = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
        for (let n = marche.nextNode(); n !== null; n = marche.nextNode()) {
          if (n.parentElement?.closest(".cache") !== null) continue;
          for (const m of (n.textContent ?? "").matchAll(/[\p{L}\d.’-]+/gu)) {
            const r = document.createRange();
            r.setStart(n, m.index);
            r.setEnd(n, m.index + m[0].length);
            if (new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1)
              trouvees.push(`« ${m[0]} » est coupé`);
          }
        }
        for (const tr of table.querySelectorAll("tbody tr")) {
          const nom = tr.querySelector("th")!.getBoundingClientRect();
          const touches = [...tr.querySelectorAll(".bouton")].map((t) => t.getBoundingClientRect());
          if (touches.length === 0) trouvees.push(`« ${tr.textContent} » n'a pas de touche`);
          for (const [i, t] of touches.entries()) {
            if (t.height < 43.5 || t.width < 43.5)
              trouvees.push(`une touche de ${Math.round(t.width)} × ${Math.round(t.height)} px`);
            const avant = touches[i - 1];
            // Beside the key before it, or under it on the narrowest screens; never on it, nor on the name.
            if (t.left < nom.right || (avant && t.left < avant.right && t.top < avant.bottom + 4))
              trouvees.push("une touche sur sa voisine");
          }
        }
        return trouvees;
      });
      expect(fautes, ou).toEqual([]);
    }
  }
});

test("fiches : ni le tri ni la recherche ne changent la largeur ou la place d'une colonne", async ({ page }) => {
  for (const [chemin, corps, t] of [
    ["/demarches", "demarches-lignes", fr],
    ["/societes", "societes-lignes", fr],
    ["/en/societes", "societes-lignes", en],
  ] as const) {
    await page.goto(chemin);
    const releve = () =>
      page.evaluate((id) => {
        const table = document.getElementById(id)?.parentElement;
        const cellule = (e: Element) => {
          const b = e.getBoundingClientRect();
          return `${Math.round(b.left * 2) / 2}+${Math.round(b.width * 2) / 2}`;
        };
        const outils = document.querySelector(".outils-tableau")?.getBoundingClientRect();
        return {
          table: table ? cellule(table) : "",
          haut: Math.round((table?.getBoundingClientRect().top ?? 0) + window.scrollY),
          entetes: [...(table?.querySelectorAll("thead th") ?? [])].map(cellule),
          noms: [...new Set([...(table?.querySelectorAll("tbody tr:not([hidden]) > th") ?? [])].map(cellule))],
          touches: [...document.querySelectorAll(".tris button")].map(cellule),
          outils: Math.round(outils?.height ?? 0),
        };
      }, corps);
    const champ = page.getByLabel(t.outilsTableau.libelle);
    await expect(champ).toBeEnabled();
    const avant = await releve();
    await page.locator(".tris button").last().click();
    await expect(page.locator(".tris button").last()).toHaveAttribute("aria-pressed", "true");
    expect(await releve(), `${chemin}, tri`).toEqual(avant);
    await saisir(champ, "exemple");
    await expect(page.locator(`#${corps} > tr:not([hidden])`).first()).toBeVisible();
    expect(await releve(), `${chemin}, recherche`).toEqual(avant);
  }
});

test("fiches : au téléphone chaque valeur garde son mot, et une clé choisie n'est jamais en bleu", async ({
  page,
}, info) => {
  await page.goto("/societes");
  const { mot, cle, accent } = await page.evaluate(() => {
    const lire = (e: Element | null) => (e === null ? "" : getComputedStyle(e, "::before").content);
    const choisie = document.querySelector('.tris [aria-pressed="true"]');
    const temoin = document.createElement("i");
    temoin.className = "hors-ue";
    document.body.append(temoin);
    const s = choisie === null ? null : getComputedStyle(choisie);
    return {
      mot: lire(document.querySelector("#societes-lignes .s > p")),
      cle: [s?.color, s?.borderTopColor, s?.boxShadow].join(" "),
      accent: getComputedStyle(temoin).color,
    };
  });
  expect(mot).toBe(telephone(info) ? `"${fr.societes.colonnes.siege}"` : "none");
  expect(cle).not.toContain(accent);
  await page.goto("/ministeres");
  const rang = page.locator(".fiche-m tbody tr").first();
  const mots = await rang
    .locator("td")
    .evaluateAll((tds) =>
      tds
        .filter((td) => getComputedStyle(td).display !== "none")
        .map((td) => [td.getAttribute("data-l"), getComputedStyle(td, "::after").content, td.textContent]),
    );
  for (const [attendu, ecrit, nombre] of mots) {
    if (!telephone(info)) expect(ecrit).toBe("none");
    else {
      expect(ecrit).toContain(attendu ?? "?");
      expect(nombre).not.toBe("0");
    }
  }
});

test("ministères : le partage de chaque ligne est celui de la page du ministère", async ({ page }) => {
  const t = fr;
  await page.goto("/ministeres");
  const lignes = await page.locator(".fiche-m tbody tr").evaluateAll((trs) =>
    trs.map((tr) => ({
      href: tr.querySelector("th a")?.getAttribute("href") ?? "",
      nombres: [...tr.querySelectorAll("td")].map((td) => Number((td.textContent ?? "").replace(/\s/g, ""))),
    })),
  );
  expect(lignes.length).toBeGreaterThan(1);
  for (const { href, nombres } of lignes) {
    await page.goto(href);
    const paires = await page
      .locator("#titre-repartition ~ .paires > div")
      .evaluateAll((divs) =>
        divs.map((d) => [
          (d.querySelector("dt")?.textContent ?? "").toLowerCase(),
          Number((d.querySelector("dd")?.textContent ?? "").replace(/\s/g, "")),
        ]),
      );
    const { zones } = t.fiche;
    const de = (choix: (mot: string) => boolean) =>
      paires.reduce((n, [mot, v]) => (choix(String(mot)) ? n + Number(v) : n), 0);
    const egal = (...mots: string[]) => de((mot) => mots.some((m) => m.toLowerCase() === mot));
    const horsUE = egal(zones["Europe hors UE"], zones["hors d'Europe"]);
    const [france, resteUE] = [egal(zones.France), egal(zones["UE hors France"])];
    const sansReponse = egal(t.territoires.neRepondPas);
    const total = de(() => true);
    expect(nombres, href).toEqual([
      total,
      horsUE,
      france,
      resteUE,
      total - horsUE - france - resteUE - sansReponse,
      sansReponse,
    ]);
  }
});
