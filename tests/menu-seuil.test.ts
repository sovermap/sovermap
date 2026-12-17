import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The menu of a narrow screen is chosen twice: by the stylesheet (which draws the panel or the bar) and by the component (which
// locks the page's scroll and keeps the focus in the panel). The two must name the same width, or between them the script
// handles a panel that is not there.
describe("the width below which the menu is a panel", () => {
  it("is the same in the component and in the stylesheet", () => {
    const composant = readFileSync("components/coque/MenuTelephone.tsx", "utf8");
    const feuille = readFileSync("app/globals.css", "utf8");
    const largeur = /const ETROIT = "\(max-width: ([0-9.]+rem)\)"/.exec(composant)?.[1];
    expect(largeur, "la largeur du composant").toBeDefined();
    expect(feuille, "la même largeur dans la feuille de style").toContain(
      `@media (max-width: ${largeur}) {\n    .navigation-barre`,
    );
  });
});
