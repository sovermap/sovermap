import { expect, test } from "@playwright/test";

// The title of a section (owner's choice of 18/12/2026, « Chapitres »): a short rule of ink above a large title, on every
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
] as const;

const ENCRE = "rgb(32, 37, 44)";

for (const chemin of PAGES) {
  test(`sections : ${chemin} : un trait d'encre court au-dessus de chaque grand titre, ni filet dessous ni plaque`, async ({
    page,
  }) => {
    await page.goto(chemin);
    const mesures = await page.evaluate(() => {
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
          hauteur: avant.height,
          fond: avant.backgroundColor,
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
      expect(m.hauteur, `${chemin} : « ${m.titre} » : épaisseur du trait`).toBe("2px");
      expect(m.fond, `${chemin} : « ${m.titre} » : couleur du trait`).toBe(ENCRE);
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
        liste: cl.listStyleType,
        affichage: cl.display,
        fond: ca.backgroundColor,
        bord: ca.borderTopWidth,
        rayon: ca.borderTopLeftRadius,
        ombre: ca.boxShadow,
      };
    });
    expect(m, `${chemin} : le sommaire est une liste de liens`).not.toBeNull();
    expect(m?.liste, `${chemin} : liste numérotée`).toBe("decimal");
    expect(m?.affichage, `${chemin} : une colonne, pas une rangée de touches`).toBe("block");
    expect(m?.fond, `${chemin} : lien sans fond`).toBe("rgba(0, 0, 0, 0)");
    expect(m?.bord, `${chemin} : lien sans bord`).toBe("0px");
    expect(m?.rayon, `${chemin} : lien sans coin rond`).toBe("0px");
    expect(m?.ombre, `${chemin} : lien sans relief`).toBe("none");
  });
}
