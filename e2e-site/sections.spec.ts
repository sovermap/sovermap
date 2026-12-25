import { expect, test } from "@playwright/test";
import { telephone } from "./appareil";

// The title of a section: a short rule of ink above a large title, on every
// family of pages, in both languages, on a computer and on a phone. No rule under the title, no plate around the section.
// The contents list of a long page stays the plain numbered list of the other pages (no keys, no boxes).
const PAGES = [
  "/pourquoi-ca-compte",
  "/methode",
  "/questions-frequentes",
  "/ministeres/ministere-de-l-exemple",
  "/donnees",
  "/societes/hebergeur-fr",
  "/departements/35-ille-et-vilaine",
  "/qualite",
  "/en/methode",
  "/en/questions-frequentes",
  "/en/ministeres/ministere-de-l-exemple",
  "/en/donnees",
  "/en/qualite",
  "/",
  "/en",
  "/radiographie/service.example",
  "/pays/etats-unis",
  "/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple",
] as const;

for (const chemin of PAGES) {
  test(`sections : ${chemin} : un trait d'encre court au-dessus de chaque grand titre, ni filet dessous ni plaque`, async ({
    page,
  }) => {
    await page.goto(chemin);
    const mesures = await page.evaluate(() => {
      // The colour of the ink, read from the token itself.
      const sonde = document.createElement("span");
      sonde.style.color = "var(--color-encre)";
      document.body.append(sonde);
      const encre = getComputedStyle(sonde).color;
      sonde.remove();
      const titres = [...document.querySelectorAll<HTMLElement>(".texte-section h2, .releve h2, .texte-sources h2")];
      return titres.map((h) => {
        const avant = getComputedStyle(h, "::before");
        const cs = getComputedStyle(h);
        const bloc = h.closest<HTMLElement>(".texte-section, .releve, .texte-sources");
        const cb = bloc === null ? null : getComputedStyle(bloc);
        return {
          titre: h.textContent?.trim().slice(0, 40) ?? "",
          contenu: avant.content,
          affichage: avant.display,
          largeur: avant.width,
          trait: avant.borderTopWidth,
          couleur: avant.borderTopColor,
          encre,
          remplissage: avant.backgroundColor,
          police: cs.fontSize,
          bordBas: cs.borderBottomWidth,
          ombre: cs.boxShadow,
          plaque: cb === null ? "" : `${cb.backgroundColor}|${cb.boxShadow}|${cb.borderTopLeftRadius}`,
        };
      });
    });
    expect(mesures.length, `${chemin} : au moins un titre de section`).toBeGreaterThan(0);
    for (const m of mesures) {
      expect(m.contenu, `${chemin} : « ${m.titre} » a son trait`).not.toBe("none");
      expect(m.affichage, `${chemin} : « ${m.titre} » : le trait est au-dessus`).toBe("block");
      expect(m.largeur, `${chemin} : « ${m.titre} » : largeur du trait`).toBe("40px");
      // A border, not a fill: forced colours keep a border, and so does the paper.
      expect(m.trait, `${chemin} : « ${m.titre} » : épaisseur du trait`).toBe("2px");
      expect(m.couleur, `${chemin} : « ${m.titre} » : couleur du trait`).toBe(m.encre);
      expect(m.remplissage, `${chemin} : « ${m.titre} » : le trait n'est pas un fond`).toBe("rgba(0, 0, 0, 0)");
      expect(m.police, `${chemin} : « ${m.titre} » : taille du titre`).toBe("24px");
      expect(m.bordBas, `${chemin} : « ${m.titre} » : rien sous le titre`).toBe("0px");
      expect(m.ombre, `${chemin} : « ${m.titre} » : pas de seconde ligne gravée`).toBe("none");
      // The section is not a plate: no fill, no shadow, no round corner.
      expect(m.plaque, `${chemin} : « ${m.titre} » : pas de plaque`).toBe("rgba(0, 0, 0, 0)|none|0px");
    }
  });
}

for (const chemin of ["/methode", "/pourquoi-ca-compte", "/questions-frequentes", "/en/methode"] as const) {
  test(`sections : ${chemin} : le sommaire reste la liste numérotée simple, sans touches ni cases`, async ({
    page,
  }) => {
    await page.goto(chemin);
    const sommaire = page.locator(".texte-sommaire");
    await expect(sommaire).toHaveCount(1);
    const m = await sommaire.evaluate((e) => {
      const ol = e.querySelector("ol");
      const a = e.querySelector("li a");
      if (ol === null || a === null) return null;
      const cl = getComputedStyle(ol);
      const ca = getComputedStyle(a);
      return {
        numero: [...ol.children].map((li) => getComputedStyle(li, "::before").content),
        parties: document.querySelectorAll("main .texte-section > h2").length,
        affichage: cl.display,
        fond: ca.backgroundColor,
        bord: ca.borderTopWidth,
        rayon: ca.borderTopLeftRadius,
        ombre: ca.boxShadow,
      };
    });
    expect(m, `${chemin} : le sommaire est une liste de liens`).not.toBeNull();
    expect(m?.numero.length, `${chemin} : chaque partie`).toBe(m?.parties);
    for (const n of m?.numero ?? []) expect(n, `${chemin} : liste numérotée`).toBe("counter(partie)");
    expect(m?.affichage, `${chemin} : une colonne, pas une rangée de touches`).toBe("block");
    expect(m?.fond, `${chemin} : lien sans fond`).toBe("rgba(0, 0, 0, 0)");
    expect(m?.bord, `${chemin} : lien sans bord`).toBe("0px");
    expect(m?.rayon, `${chemin} : lien sans coin rond`).toBe("0px");
    expect(m?.ombre, `${chemin} : lien sans relief`).toBe("none");
  });
}

// Two titled sections that follow each other are 4 rem apart on a computer and 3 rem on a phone, on every page.
for (const chemin of ["/methode", "/radiographie/service.example", "/en/radiographie/service.example"] as const) {
  test(`sections : ${chemin} : deux sections titrées qui se suivent ont le même écart partout`, async ({
    page,
  }, info) => {
    await page.goto(chemin);
    const ecarts = await page.evaluate(() => {
      const titre = (e: Element | null): e is HTMLElement =>
        e instanceof HTMLElement &&
        e.matches(".texte-section, .releve, .texte-sources") &&
        e.querySelector(":scope > h2") !== null;
      const blocs = [...document.querySelectorAll<HTMLElement>("main .texte-section, main .releve")];
      return blocs
        .filter((e) => titre(e) && titre(e.previousElementSibling))
        .map((e) =>
          Math.round(e.getBoundingClientRect().top - (e.previousElementSibling?.getBoundingClientRect().bottom ?? 0)),
        );
    });
    expect(ecarts.length, `${chemin} : au moins deux sections titrées qui se suivent`).toBeGreaterThan(0);
    for (const e of ecarts) expect(e).toBe(telephone(info) ? 48 : 64);
  });
}

for (const chemin of ["/methode", "/ministeres/comparer", "/en/methode"] as const) {
  test(`sections : ${chemin} : un bloc sans titre n'a ni la grande marge ni le trait`, async ({ page }) => {
    await page.goto(chemin);
    const mesures = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main .texte-section, main .releve")]
        .filter((e) => e.querySelector(":scope > h2") === null)
        .map((e) => ({
          classe: e.className,
          marge: getComputedStyle(e).marginTop,
        })),
    );
    for (const m of mesures) {
      expect(["0px", "32px"], `${chemin} : ${m.classe}, marge haute`).toContain(m.marge);
    }
  });
}
