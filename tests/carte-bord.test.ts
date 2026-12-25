// The territories' map, zoomed, goes to the edge of its frame at every height of window: in a low one the map is narrower
// than its frame, so the clip is on the box that is as wide as the frame, never on the map itself (app/globals.css).
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("app/globals.css", "utf8");
const regles = (selecteur: string): string[] =>
  css
    .split(`[data-zoom="oui"] ${selecteur} {`)
    .slice(1)
    .map((suite) => suite.slice(0, suite.indexOf("}")));

it("cuts the zoomed map by its frame, not by its own box", () => {
  expect(regles(".carte-terr").join()).toContain("overflow: visible;");
  expect(regles(".carte-terr").join()).not.toContain("clip-path");
  // As far as the padding of the frame: 1 rem, then half a rem on a phone; never over the medallions, under it.
  const [large = "", telephone = "", ...reste] = regles(".carte-vues");
  expect(reste).toEqual([]);
  expect(large).toContain("clip-path: inset(-1rem -1rem 0 ");
  expect(telephone).toContain("clip-path: inset(-1rem -0.5rem 0 ");
});
