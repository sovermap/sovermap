import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PAGES_ECRITURE } from "./ecritures";

// The same pages, image by image, against references made from main in the same run, on the same machine (CI, pull
// requests only): an update of Next.js or of any dependency that changes how a word is drawn turns the run red, and no
// reference in the repository goes stale with a new version of a browser. A change of writing that is wanted lists its
// pages in e2e-site/ecriture-voulue.txt: in the branch that creates or edits it, those pages only are left out.

const REFERENCES = process.env["PW_REFERENCES"];
const TAILLES = [
  { width: 1280, height: 800 },
  { width: 360, height: 780 },
];

test.skip(!REFERENCES, "comparées seulement aux références faites depuis main (CI, PR)");

/** The pages of the file the CI gives, one path per line (the other lines say why). */
const FICHIER = process.env["PW_ECRITURE_VOULUE"];
const VOULUES = FICHIER
  ? readFileSync(FICHIER, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.startsWith("/"))
  : [];

for (const taille of TAILLES)
  for (const chemin of PAGES_ECRITURE)
    test(`image : ${chemin} à ${taille.width} px comme sur main`, async ({ page }) => {
      test.skip(VOULUES.includes(chemin), "changement d’écriture voulu sur cette page, dans cette branche");
      await page.setViewportSize(taille);
      await page.goto(chemin);
      await page.evaluate(() => document.fonts.ready);
      // The globe has decided, live or still: its buttons or its sentence change the height of the page, and a machine
      // without a graphics card takes a moment to say it. Never a picture taken in between.
      const scene = page.locator(".scene");
      if ((await scene.count()) > 0)
        await expect(scene).toHaveAttribute("data-etat", /^(pret|repli)$/, { timeout: 30_000 });
      // A scrollbar that fades in and out (Firefox, under a command line) is not writing: none is drawn.
      await page.addStyleTag({ content: "* { scrollbar-width: none !important; }" });
      // The age of the made-up collection, in hours and minutes, moves between the two builds: the same value on both sides
      // (three digits of hours at least, which no other time of a page has). Its place and its writing stay compared.
      await page.evaluate(() => {
        const textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let t = textes.nextNode(); t !== null; t = textes.nextNode())
          t.nodeValue = (t.nodeValue ?? "").replace(/\d[\d\s]*\d{2}(\s)h\s\d{1,2}(?!\d)/g, "999$1h$155");
      });
      const nom = chemin === "/" ? "accueil" : chemin.slice(1).replace(/[/.]/g, "-");
      // The globe is left out: its picture depends on the machine's graphics, not on the writing.
      await expect(page).toHaveScreenshot(`${nom}-${taille.width}.png`, {
        animations: "disabled",
        // The whole page (the country table of the home is under the globe), and a handful of pixels at most.
        fullPage: true,
        mask: [page.locator(".scene")],
        maxDiffPixels: 60,
      });
    });
