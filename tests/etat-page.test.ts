// What a page keeps for the next one without writing anything in the browser (lib/etat-page.ts): the fragment of the
// language switch's link, written and read back; anything else in a fragment is nothing.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coderFragment, decoderFragment } from "../lib/etat-page";

describe("the state in a fragment", () => {
  it("is written and read back as it was", () => {
    const etat = { jour: 4, globe: { lat: 34.2, lon: -51.3, zoom: 1.8 } };
    const fragment = coderFragment(etat);
    expect(fragment.startsWith("#e=")).toBe(true);
    expect(decoderFragment(fragment)).toEqual(etat);
  });

  it("stays a fragment: nothing in it can end the address or open a query", () => {
    const fragment = coderFragment({ nom: "a#b?c&d=e", sens: ["x y"] });
    expect(fragment.slice(3)).not.toMatch(/[#?&=\s]/);
  });

  it("reads nothing from a fragment that is too long: what the language switch writes is short", () => {
    const long = coderFragment({ globe: { image: `data:image/png;base64,${"A".repeat(5000)}` } });
    expect(long.length).toBeGreaterThan(2000);
    expect(decoderFragment(long)).toBeNull();
  });

  it("reads nothing from a fragment that is not its own, or is damaged", () => {
    expect(decoderFragment("")).toBeNull();
    expect(decoderFragment("#section")).toBeNull();
    expect(decoderFragment("#e=%7Bpas-du-json")).toBeNull();
    expect(decoderFragment("#e=%5B1%2C2%5D")).toBeNull();
    expect(decoderFragment("#e=%22texte%22")).toBeNull();
  });
});

describe("the promise of the Confidentiality page", () => {
  it("the module writes no cookie and no storage: only the history and the fragment", () => {
    const source = readFileSync("lib/etat-page.ts", "utf8").replace(/\/\/.*$/gm, "");
    expect(source).not.toMatch(/document\.cookie|localStorage|sessionStorage|indexedDB/);
  });
});
