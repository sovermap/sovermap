import { expect, test } from "@playwright/test";
import { PAGES } from "./pages";

// Nothing sticks out of a phone and nothing is cut: on every family of pages, in
// French and in English, at 360, 393 and 412 px, no table, no line of text, no control ends beyond the window. The shell
// hides a horizontal overflow (.coque clips it), so the test measures each element, not the page's scroll width.

const LARGEURS = [360, 393, 412] as const;

for (const largeur of LARGEURS) {
  for (const langue of ["fr", "en"] as const) {
    test(`téléphone : rien ne dépasse ni n'est coupé à ${largeur} px (${langue})`, async ({ page }) => {
      test.setTimeout(300_000);
      await page.setViewportSize({ width: largeur, height: 800 });
      const defauts: string[] = [];
      for (const [cheminFr] of PAGES) {
        const chemin = langue === "fr" ? cheminFr : cheminFr === "/" ? "/en" : `/en${cheminFr}`;
        const reponse = await page.goto(chemin);
        // An English page that does not exist (only the pages of the State are translated) is not a defect here.
        if (reponse === null || reponse.status() !== 200) continue;
        const trouves = await page.evaluate(() => {
          const fenetre = document.documentElement.clientWidth;
          const sorties: string[] = [];
          const defile = (e: Element): boolean => {
            for (let p: Element | null = e; p !== null && p !== document.body; p = p.parentElement) {
              const o = getComputedStyle(p).overflowX;
              if ((o === "auto" || o === "scroll") && p.scrollWidth > p.clientWidth) return true;
            }
            return false;
          };
          const cibles = document.querySelectorAll(
            "main table, main th, main td, main a, main p, main li, main h1, main h2, main h3, main dt, main dd, main label, main input, main select, main button, .entete a, .entete summary, .pied a, .pied p",
          );
          for (const e of cibles) {
            if (e.closest(".cache, .scene, .globe, [aria-hidden='true']") !== null) continue;
            const r = e.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (defile(e)) continue;
            const nom = `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ")[0] ?? ""}`;
            const texte = (e.textContent ?? "").trim().slice(0, 28);
            if (r.right > fenetre + 1 || r.left < -1) {
              sorties.push(`${nom} « ${texte} » : de ${Math.round(r.left)} à ${Math.round(r.right)} pour ${fenetre}`);
            } else if (
              (e.tagName === "TD" || e.tagName === "TH") &&
              (e as HTMLElement).scrollWidth > (e as HTMLElement).clientWidth + 1
            ) {
              sorties.push(`${nom} « ${texte} » : texte coupé dans sa cellule`);
            }
          }
          return sorties.slice(0, 6);
        });
        for (const t of trouves) defauts.push(`${chemin} : ${t}`);
      }
      expect(defauts, defauts.join("\n")).toEqual([]);
    });
  }
}

// A touch target is 44 px at least, high and wide (DESIGN.md § 10), on the links of the foot, of the rows and of the lists, on a phone.
test("téléphone : les liens du pied, des rangées et des listes font 44 px au moins, de haut et de large", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 393, height: 800 });
  const petits: string[] = [];
  for (const chemin of [
    "/",
    "/societes",
    "/societes/hebergeur-fr",
    "/ministeres",
    "/ministeres/ministere-de-l-exemple",
    "/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple",
    "/communes/35238-rennes",
    "/pays/etats-unis",
    "/radiographie/service.example",
    "/donnees",
  ]) {
    await page.goto(chemin);
    const trouves = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".pied-liens a, .rangee-liens a, .paires a, .liste-societes a, .couche-liste a, .fiche a",
        ),
      ]
        .map((e) => ({
          texte: (e.textContent ?? "").trim().slice(0, 24),
          // The link of a name takes its whole row.
          h: (e.closest(".fiche tbody th, .paires dt")?.parentElement ?? e).getBoundingClientRect().height,
          l: (e.closest(".fiche tbody th, .paires dt")?.parentElement ?? e).getBoundingClientRect().width,
          // The spaces between the words survive: a flex box would drop them (« UnitedStates »).
          colle:
            ((e as HTMLElement).innerText ?? "").replace(/\s+/g, " ").trim() !==
            (e.textContent ?? "").replace(/\s+/g, " ").trim(),
        }))
        .filter((e) => (e.h > 0 && Math.min(e.h, e.l) < 43.5) || e.colle),
    );
    for (const t of trouves)
      petits.push(
        `${chemin} : « ${t.texte} » ${Math.round(t.l)} × ${Math.round(t.h)} px${t.colle ? ", mots collés" : ""}`,
      );
  }
  expect(petits, petits.join("\n")).toEqual([]);
});

// The menu of a phone, open: the two languages are as high as one another, and so are the families' links.
test("menu du téléphone : les deux langues ont la même hauteur", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 800 });
  await page.goto("/");
  await page.locator(".navigation-compacte > summary").click();
  const hauteurs = await page
    .locator(".navigation-compacte .langue")
    .evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(hauteurs.length).toBe(2);
  expect(hauteurs[0]).toBe(hauteurs[1]);
});
