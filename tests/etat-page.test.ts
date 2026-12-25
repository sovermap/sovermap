// What a page keeps for the next one without writing anything in the browser (lib/etat-page.ts): the fragment of the
// language switch's link, written and read back; anything else in a fragment is nothing.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { coderFragment, decoderFragment, fragmentDuLien } from "../lib/etat-page";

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

describe("the language switch's link", () => {
  it("is a fragment only when there is a state to carry, and none at all otherwise", () => {
    expect(fragmentDuLien({})).toBe("");
    const etat = { globe: { lat: 1, lon: 2, zoom: 3 } };
    expect(fragmentDuLien(etat)).toBe(coderFragment(etat));
    expect(decoderFragment(fragmentDuLien(etat))).toEqual(etat);
  });

  describe("its listeners", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.resetModules();
    });

    /** A page without a browser: what is added to the document and to the window, and what is taken away. */
    async function pageSansNavigateur() {
      vi.resetModules();
      const journal = {
        ajoutes: [] as string[],
        retires: [] as string[],
        pourLien: null as ((e: Event) => void) | null,
      };
      vi.stubGlobal("document", {
        addEventListener: (type: string, f: (e: Event) => void) => {
          journal.ajoutes.push(type);
          journal.pourLien = f;
        },
        removeEventListener: (type: string) => journal.retires.push(type),
      });
      vi.stubGlobal("window", {
        addEventListener: (type: string) => journal.ajoutes.push(`window:${type}`),
        removeEventListener: (type: string) => journal.retires.push(`window:${type}`),
      });
      vi.stubGlobal("Element", class {});
      return { journal, module: await import("../lib/etat-page") };
    }

    /** What the link's fragment becomes when it is used (a press on it) while a page keeps what its components say. */
    function usage(pourLien: ((e: Event) => void) | null, hash: string): { hash: string; aTouche: string[] } {
      // The link is only given a fragment: its address is not something the handler reads or writes.
      const touches: string[] = [];
      const lien = {
        hash,
        getAttribute: () => {
          touches.push("getAttribute");
          return "/en";
        },
        setAttribute: () => touches.push("setAttribute"),
      };
      const cible = Object.assign(new (globalThis.Element as unknown as new () => object)(), { closest: () => lien });
      pourLien?.({ target: cible } as unknown as Event);
      return { hash: lien.hash, aTouche: touches };
    }

    it("are installed once, and taken away when the last component stops keeping anything", async () => {
      const { journal, module } = await pageSansNavigateur();
      const arreter1 = module.enregistrer("a", () => ({ x: 1 }));
      const arreter2 = module.enregistrer("b", () => null);
      expect(journal.ajoutes).toEqual(["pointerdown", "keydown", "click", "focusin", "window:pagehide"]);
      arreter1();
      expect(journal.retires).toEqual([]);
      arreter2();
      expect(journal.retires).toEqual(["pointerdown", "keydown", "click", "focusin", "window:pagehide"]);
      // A page that keeps something again gets them back.
      module.enregistrer("c", () => ({ y: 2 }));
      expect(journal.ajoutes).toHaveLength(10);
    });

    it("leave the link as the page gave it when no component gives a state (any other page of the same document)", async () => {
      const { journal, module } = await pageSansNavigateur();
      module.enregistrer("a", () => null);
      expect(usage(journal.pourLien, "").hash).toBe("");
      expect(usage(journal.pourLien, "#e=%7B%7D").hash).toBe("");
    });

    it("put the view in the link while a component gives it, and nothing else (no image, no write in the history)", async () => {
      const { journal, module } = await pageSansNavigateur();
      const vue = { lat: 40, lon: -50, zoom: 2 };
      const demandes: boolean[] = [];
      module.enregistrer("globe", (plein) => {
        demandes.push(plein);
        return vue;
      });
      const resultat = usage(journal.pourLien, "");
      expect(decoderFragment(resultat.hash)).toEqual({ globe: vue });
      // Never the link's address: only its fragment is set.
      expect(resultat.aTouche).toEqual([]);
      // Only the view was asked for, never the full state with its image: that is for the page that goes.
      expect(demandes).toEqual([false]);
    });
  });
});
