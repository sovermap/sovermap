import { expect, type Page, test } from "@playwright/test";
import { PAGES } from "./pages";

// A page reached by a click is the page that the server serves: the same title, the same tags in its head, the same
// structured data, the same header, page and footer, element by element. The server writes a page's HTML once; after a
// click, the browser draws it itself from a shorter description (components/pli/registre.ts, components/design/Clics.tsx):
// this test is what says that the two never part.

const enAnglais = (adresse: string): string => (adresse === "/" ? "/en" : `/en${adresse}`);

/** What the document shows, written the same way whoever built it: attributes in order, styles as the browser reads them. */
const lire = (page: Page) =>
  page.evaluate(() => {
    // The identifiers that React gives (useId) are numbered anew by the browser: only their order counts.
    const numeros = new Map<string, number>();
    const sansNumeros = (texte: string) =>
      texte.replaceAll(/_[Rr]_[0-9a-z]+_/g, (id) => {
        if (!numeros.has(id)) numeros.set(id, numeros.size + 1);
        return `id-${numeros.get(id)}`;
      });
    const ecrire = (noeud: Node, retrait: string): string => {
      if (noeud.nodeType === Node.TEXT_NODE) return noeud.textContent ?? "";
      // A canvas is drawn by its script; the words of a <noscript> are for a browser that runs none.
      if (!(noeud instanceof Element) || ["SCRIPT", "CANVAS", "TEMPLATE", "NOSCRIPT"].includes(noeud.tagName))
        return "";
      const style = (noeud as HTMLElement).style?.cssText ?? "";
      const attributs = [...noeud.attributes]
        .map((a) => `${a.name}=${JSON.stringify(a.name === "style" ? style : sansNumeros(a.value))}`)
        .sort()
        .join(" ");
      const dedans = [...noeud.childNodes].map((n) => ecrire(n, `${retrait} `)).join("");
      return `\n${retrait}<${noeud.tagName.toLowerCase()} ${attributs}>${dedans}`;
    };
    const tous = (selecteur: string) => [...document.querySelectorAll(selecteur)];
    return {
      langue: document.documentElement.lang,
      titre: document.title,
      titres: tous("title").filter((t) => t.closest("svg") === null).length,
      // Next.js writes one tag of its fonts in the HTML only.
      tete: tous("meta[name]:not([name=next-size-adjust]), meta[property], link[rel=canonical], link[rel=alternate]")
        .map((e) => ecrire(e, ""))
        .sort(),
      donnees: tous('script[type="application/ld+json"]')
        .map((e) => e.textContent ?? "")
        .sort(),
      corps: ["header", "main", "footer"].map((nom) =>
        tous(`body ${nom}`)
          .map((e) => ecrire(e, ""))
          .join(""),
      ),
    };
  });

/** The page once its code has run: the header's menu says so (components/coque/MenuTelephone.tsx), and the home's globe
 * is drawn (components/globe/Globe.tsx), which a browser without a graphics card does later. */
async function installee(page: Page): Promise<void> {
  await expect(page.locator("details.navigation-compacte")).toHaveAttribute("data-pret", "oui");
  const globe = page.locator(".scene");
  if ((await globe.count()) === 0) return;
  await expect(globe).toHaveAttribute("data-etat", "pret", { timeout: 30_000 });
  await expect(globe).toHaveAttribute("data-dessin", "oui");
}

for (const [langue, adresses, depart] of [
  ["fr", PAGES.map(([a]) => a), "/a-propos"],
  ["en", PAGES.map(([a]) => enAnglais(a)), "/en/a-propos"],
] as const) {
  for (const adresse of adresses) {
    // The page the click starts from is one of the list too: it is reached from another one.
    const origine = adresse === depart ? `${langue === "en" ? "/en" : ""}/methode` : depart;
    test(`un clic mène à la page que le serveur écrit : ${adresse}`, async ({ page }) => {
      await page.goto(adresse, { waitUntil: "networkidle" });
      await installee(page);
      const servie = await lire(page);

      await page.goto(origine, { waitUntil: "networkidle" });
      await page.evaluate((href) => {
        (window as unknown as { __marque: number }).__marque = 42;
        const lien = Object.assign(document.createElement("a"), { href, id: "lien-d-essai", textContent: "ici" });
        document.body.append(lien);
      }, adresse);
      await page.locator("#lien-d-essai").click();
      await page.waitForURL((u) => `${u.pathname}${u.search}` === adresse);
      await page.evaluate(() => document.querySelector("#lien-d-essai")?.remove());
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveTitle(servie.titre);
      await installee(page);
      const atteinte = await lire(page);

      expect(await page.evaluate(() => (window as unknown as { __marque?: number }).__marque), "sans recharger").toBe(
        42,
      );
      expect(atteinte.titres, "un seul titre").toBe(1);
      expect(atteinte).toEqual(servie);
    });
  }
}
