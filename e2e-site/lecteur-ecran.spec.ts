// What a screen reader says of the main pages: the Virtual Screen Reader of Guidepup (a development
// dependency), loaded into the page, walks the whole accessibility tree, item after item, as a reader's « next » does.
// What a person hears must hold: the skip link first, the four regions (banner, main navigation, main, footer), the
// menus read as lists, one heading of level 1, and no link, button or image without a name. No real screen reader is
// replaced: a real phone checks the site at the opening.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { fr } from "../lib/i18n/fr";
import { placeDansLeMenu } from "../lib/navigation";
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
    // order is proven there; a real screen reader on Firefox and Safari stays on the list of checks made by hand.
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
    // The menu is read as a list, in the order the eye follows (DESIGN.md § 9). On a computer, the bar: three families,
    // each a group with its name and its list of links, then the search key (« 4 of 5 »), then « FR · EN » (« 5 of 5 »):
    // the page's language as the current item, the other a link. On a phone the three families are the headings of the
    // compact menu's panel, each list named by its heading, and the language switch comes last, after the list, as it
    // is drawn: the search key sits in the header, outside the panel. The family of the page being read says so.
    const { familles, ministeres, rechercher } = fr.coque.navigation;
    const mobile = telephone(testInfo);
    const lue = placeDansLeMenu(chemin).famille === "explorer" ? ", current item" : "";
    const nomDeFamille = mobile
      ? `paragraph${lue}\n${familles.explorer}\nend of paragraph${lue}\nlist, ${familles.explorer}`
      : `group\n${familles.explorer}\nlist`;
    const taille = mobile ? 3 : 5;
    const lecture = phrases.join("\n");
    expect(lecture, chemin).toContain(
      `navigation, ${fr.coque.navigation.libelle}\nlist\nlistitem, level 1, position 1, set size ${taille}\n${nomDeFamille}\n`,
    );
    expect(lecture, chemin).toContain(
      `listitem, level 1, position 1, set size ${taille}\n${nomDeFamille}\n` +
        `listitem, level 2, position 1, set size 4\nlink, ${ministeres}`,
    );
    const { fr: francais, en: anglais } = fr.coque.langues;
    const bascule =
      `current item\n${francais.code}\n${francais.nom}\nend, current item\n` +
      `link, ${anglais.code} ${anglais.nom}\n${anglais.code}\n${anglais.nom}\nend of link, ${anglais.code} ${anglais.nom}`;
    if (mobile) {
      // The search key is the header's own button, read before the menu; the switch closes the panel's list.
      expect(lecture, chemin).toContain(`button, ${rechercher}\ngroup\n${fr.coque.navigation.menu}`);
      expect(lecture, chemin).toContain(`end of list\n${bascule}`);
    } else {
      expect(lecture, chemin).toContain(
        `listitem, level 1, position 4, set size 5\nbutton, ${rechercher}, not expanded\n` +
          `end of listitem, level 1, position 4, set size 5\n`,
      );
      expect(lecture, chemin).toContain(
        `listitem, level 1, position 5, set size 5\n${bascule}\nend of listitem, level 1, position 5, set size 5`,
      );
    }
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
