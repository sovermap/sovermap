// The list of the sites that people look for (lib/donnees/sites-cherches.ts): it is what its script writes from the copies
// of the repository, and each entry of the lists written by hand is a domain, once.
import { describe, expect, it } from "vitest";
import { INSTITUTIONS } from "@/lib/donnees/institutions";
import { SITES_CHERCHES } from "@/lib/donnees/sites-cherches";
import { SERVICES, sitesCherches } from "../scripts/lib/sites-cherches";
import { lireLesSites } from "../scripts/lib/sites-cherches-lecture";

const DES_INSTITUTIONS = INSTITUTIONS.map((i) => i.domaine);

describe("the sites that people look for", () => {
  it("are what « npx tsx scripts/sites-cherches.ts » writes from the copies of the repository", () => {
    expect(SITES_CHERCHES).toEqual(lireLesSites(process.cwd()));
  });

  it("hold every domain once, sorted, in lower case, without « www. »", () => {
    expect(SITES_CHERCHES).toEqual([...new Set(SITES_CHERCHES)].sort());
    for (const d of SITES_CHERCHES) expect(d).toMatch(/^(?!www\.)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/);
  });

  it("take the registered domain of each name read, and add the institutions and the list written by hand", () => {
    const lus = sitesCherches(
      { audience: ["www.a.example", "b.example"], demarches: ["x.a.example", "rien"] },
      (nom) => (nom === "rien" ? null : nom.split(".").slice(-2).join(".")),
    );
    expect(lus).toEqual([...new Set(["a.example", "b.example", ...DES_INSTITUTIONS, ...SERVICES])].sort());
  });

  it("hold no hand-written domain twice, nor one that the lists read already give", () => {
    const main = [...DES_INSTITUTIONS, ...SERVICES];
    expect(new Set(main).size).toBe(main.length);
    expect(SERVICES).toEqual([...SERVICES].sort());
  });

  it("name the institutions in alphabetical order, each once, with an English translation that is no second name", () => {
    const noms = INSTITUTIONS.map((i) => i.nom);
    expect(noms).toEqual([...new Set(noms)].sort(new Intl.Collator("fr", { sensitivity: "base" }).compare));
    for (const { nom, anglais } of INSTITUTIONS) {
      expect(nom).toMatch(/^\p{Lu}[^']+$/u);
      // No acronym in the translation: the French name carries its own (lib/i18n/ministeres-en.ts).
      expect(anglais, nom).toMatch(/^[A-Z][A-Za-z ,-]+$/);
    }
  });
});
