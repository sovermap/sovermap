// Every table holds on a narrow phone (chantier 7, F.3): at 360 px no page scrolls sideways, no table is wider than its
// place, and the short words of the home table's last column (« outside the EU ») stay on one line.
import { expect, test } from "@playwright/test";
import { telephone } from "./appareil";

const PAGES = [
  "/",
  "/en",
  "/societes",
  "/en/societes",
  "/societes/hebergeur-fr",
  "/ministeres",
  "/en/ministeres",
  "/ministeres/ministere-de-l-exemple",
  "/ministeres/comparer",
  "/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple",
  "/territoires",
  "/en/territoires",
  "/regions/53-bretagne",
  "/departements/35-ille-et-vilaine",
  "/demarches",
  "/qualite",
  "/en/qualite",
] as const;

test.use({ viewport: { width: 360, height: 740 } });

// On a phone only: a computer's scrollbar takes its own width out of the 360 px.
test.beforeEach(({}, info) => {
  test.skip(!telephone(info), "un écran étroit est un téléphone");
});

for (const chemin of PAGES) {
  test(`tableaux : ${chemin} tient à 360 px`, async ({ page }) => {
    expect((await page.goto(chemin))?.status()).toBe(200);
    const mesure = await page.evaluate(() => {
      const debordent: string[] = [];
      for (const table of document.querySelectorAll("table")) {
        if (table.getClientRects().length === 0) continue;
        const parent = table.parentElement!;
        const exces = table.getBoundingClientRect().right - parent.getBoundingClientRect().right;
        if (exces > 1 && !["auto", "scroll"].includes(getComputedStyle(parent).overflowX))
          debordent.push(
            `${table.getAttribute("aria-labelledby") ?? table.getAttribute("aria-label")} +${Math.round(exces)}`,
          );
      }
      const coupes = [...document.querySelectorAll(".atlas-haut ~ .releve tbody td:last-child")].filter((cellule) => {
        const r = document.createRange();
        r.selectNodeContents(cellule);
        return new Set([...r.getClientRects()].map((c) => Math.round(c.top / 8))).size > 1;
      }).length;
      return { defile: document.documentElement.scrollWidth - document.documentElement.clientWidth, debordent, coupes };
    });
    expect(mesure).toEqual({ defile: 0, debordent: [], coupes: 0 });
  });
}
