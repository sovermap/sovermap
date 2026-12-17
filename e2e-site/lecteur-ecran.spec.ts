// What a screen reader says of the main pages (MEGA C3, G.3): the Virtual Screen Reader of Guidepup (a development
// dependency), loaded into the page, walks the whole accessibility tree, item after item, as a reader's « next » does.
// What a person hears must hold: the skip link first, the four regions (banner, main navigation, main, footer), the
// menus read as lists, one heading of level 1, and no link, button or image without a name. No real screen reader is
// replaced: the owner's own phone checks the site at the opening (I.2).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { fr } from "../lib/i18n/fr";
import { telephone } from "./appareil";

const require = createRequire(import.meta.url);
const LECTEUR = readFileSync(require.resolve("@guidepup/virtual-screen-reader/browser.js"), "utf8");
const PAGES = ["/", "/radiographie/service.example", "/ministeres/ministere-de-l-exemple", "/methode"];

// The reader is loaded from a blob address, which the site's own CSP refuses, rightly: only in this test.
test.use({ bypassCSP: true });

for (const chemin of PAGES) {
  test(`lecteur d'écran : ${chemin} se lit en entier, dans l'ordre et sans élément muet`, async ({
    page,
    browserName,
  }, testInfo) => {
    // The virtual reader is loaded as a module from a blob address, which only Chromium's protocol runs: the reading
    // order is proven there; a real screen reader on Firefox and Safari stays on the owner's list.
    test.skip(browserName !== "chromium", "le lecteur virtuel ne tourne que sous Chromium");
    await page.goto(chemin, { waitUntil: "load" });
    const phrases = await page.evaluate(async (code) => {
      const adresse = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      const { virtual } = (await import(adresse)) as {
        virtual: {
          start(o: { container: Node }): Promise<void>;
          next(): Promise<void>;
          lastSpokenPhrase(): Promise<string>;
          spokenPhraseLog(): Promise<string[]>;
          stop(): Promise<void>;
        };
      };
      await virtual.start({ container: document.body });
      for (let i = 0; i < 4000 && (await virtual.lastSpokenPhrase()) !== "end of document"; i += 1)
        await virtual.next();
      const log = [...(await virtual.spokenPhraseLog())];
      await virtual.stop();
      return log;
    }, LECTEUR);

    expect(phrases.at(-1), chemin).toBe("end of document");
    // The skip link is the first thing read.
    expect(phrases[1], chemin).toBe(`link, ${fr.coque.evitement}`);
    for (const region of ["banner", `navigation, ${fr.coque.navigation.libelle}`, "main", "contentinfo"]) {
      expect(phrases, `${chemin} : ${region}`).toContain(region);
    }
    // The menu is read as a list (plan K; chantier 5, F): three families, each a group with its name and its list of
    // links, then « FR · EN » (« 1 of 4 » to « 4 of 4 »): the page's language as the current item, the other a link.
    // On a phone the three families are the headings of the compact menu's panel, not disclosures: each list is named
    // by its heading.
    const { familles, ministeres } = fr.coque.navigation;
    const nomDeFamille = telephone(testInfo)
      ? `paragraph\n${familles.explorer}\nend of paragraph\nlist, ${familles.explorer}`
      : `group\n${familles.explorer}\nlist`;
    // On a phone the language switch opens the menu (« 1 of 4 »); on a computer it ends the bar (« 4 of 4 »).
    const premiere = telephone(testInfo) ? 2 : 1;
    expect(phrases.join("\n"), chemin).toContain(
      `navigation, ${fr.coque.navigation.libelle}\nlist\n` +
        (telephone(testInfo) ? "" : `listitem, level 1, position 1, set size 4\n${nomDeFamille}\n`),
    );
    expect(phrases.join("\n"), chemin).toContain(
      `listitem, level 1, position ${premiere}, set size 4\n${nomDeFamille}\n` +
        `listitem, level 2, position 1, set size 4\nlink, ${ministeres}`,
    );
    const { fr: francais, en: anglais } = fr.coque.langues;
    const position = telephone(testInfo) ? 1 : 4;
    expect(phrases.join("\n"), chemin).toContain(
      `listitem, level 1, position ${position}, set size 4\ncurrent item\n${francais.code}\n${francais.nom}\nend, current item\n` +
        `link, ${anglais.code} ${anglais.nom}\n${anglais.code}\n${anglais.nom}\nend of link, ${anglais.code} ${anglais.nom}\n` +
        `end of listitem, level 1, position ${position}, set size 4`,
    );
    expect(
      phrases.filter((p) => /^heading, .*, level 1$/.test(p)),
      chemin,
    ).toHaveLength(1);
    // Nothing that a person can reach is mute.
    expect(
      phrases.filter((p) => /^(link|button|img|image|graphic|combobox|textbox)$/.test(p)),
      chemin,
    ).toEqual([]);
  });
}
