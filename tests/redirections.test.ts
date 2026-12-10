import { describe, expect, it } from "vitest";
import { ecartPageFusionnee, ecartRedirection, type Saut } from "../scripts/lib/redirections";

/** A fake site: each address answers what the map says, and every request is counted. */
function site(reponses: Record<string, Saut>) {
  const lues: string[] = [];
  const lire = async (adresse: string) => {
    lues.push(adresse);
    return reponses[adresse] ?? { status: 404, location: null };
  };
  return { lire, lues };
}

const ORIGINE = "https://sovermap.example";

describe("the site's other addresses (MEGA C3, C.6)", () => {
  it("reach the same page of the origin in one or two permanent hops, the path kept", async () => {
    const s = site({
      "https://www.sovermap.example/methode": { status: 308, location: `${ORIGINE}/methode` },
      "http://www.sovermap.example/methode": { status: 308, location: "https://www.sovermap.example/methode" },
      "https://sovermap.example/methode/": { status: 308, location: "/methode" },
    });
    expect(await ecartRedirection("https://www.sovermap.example/methode", `${ORIGINE}/methode`, s.lire)).toBeNull();
    expect(await ecartRedirection("http://www.sovermap.example/methode", `${ORIGINE}/methode`, s.lire)).toBeNull();
    // A relative Location is read against the address that gave it.
    expect(await ecartRedirection("https://sovermap.example/methode/", `${ORIGINE}/methode`, s.lire)).toBeNull();
    expect(s.lues).toHaveLength(4);
  });

  it("refuse a temporary redirect, a page served instead, a lost path or a third hop", async () => {
    const s = site({
      "https://temporaire.example/": { status: 307, location: `${ORIGINE}/` },
      "https://servie.example/": { status: 200, location: null },
      "https://perdu.example/methode": { status: 308, location: `${ORIGINE}/` },
      "http://a.example/": { status: 308, location: "https://a.example/" },
      "https://a.example/": { status: 308, location: "https://b.example/" },
      "https://b.example/": { status: 308, location: `${ORIGINE}/` },
    });
    expect(await ecartRedirection("https://temporaire.example/", `${ORIGINE}/`, s.lire)).toContain("307");
    expect(await ecartRedirection("https://servie.example/", `${ORIGINE}/`, s.lire)).toContain("200");
    expect(await ecartRedirection("https://perdu.example/methode", `${ORIGINE}/methode`, s.lire)).toContain(
      "le chemin perdu",
    );
    expect(await ecartRedirection("http://a.example/", `${ORIGINE}/`, s.lire)).toContain("3 sauts");
  });

  it("stops after three hops, even on a loop", async () => {
    const s = site({ "https://boucle.example/": { status: 308, location: "https://boucle.example/" } });
    expect(await ecartRedirection("https://boucle.example/", `${ORIGINE}/`, s.lire)).toContain("trois sauts");
    expect(s.lues).toHaveLength(3);
  });
});

describe("the old addresses of the merged pages (chantier 5, F)", () => {
  const attendu = "/questions-frequentes#glossaire";
  it("are a 301 to the section that took their place", () => {
    expect(ecartPageFusionnee("/glossaire", attendu, { status: 301, location: attendu }, ORIGINE)).toBeNull();
    expect(
      ecartPageFusionnee("/glossaire", attendu, { status: 301, location: `${ORIGINE}${attendu}` }, ORIGINE),
    ).toBeNull();
  });

  it("are caught when they answer another status, go elsewhere, or lose the section", () => {
    expect(ecartPageFusionnee("/glossaire", attendu, { status: 308, location: attendu }, ORIGINE)).toMatch(/301/);
    expect(ecartPageFusionnee("/glossaire", attendu, { status: 200, location: null }, ORIGINE)).toMatch(/200/);
    expect(
      ecartPageFusionnee("/glossaire", attendu, { status: 301, location: "/questions-frequentes" }, ORIGINE),
    ).toContain("est renvoyée vers /questions-frequentes,");
    expect(
      ecartPageFusionnee("/glossaire", attendu, { status: 301, location: "https://autre.example/x" }, ORIGINE),
    ).toContain("https://autre.example/x");
  });
});
