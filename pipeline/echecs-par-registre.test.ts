import { describe, expect, it } from "vitest";
import { echecsParRegistre, ligneEchecsParRegistre, registreDe } from "./echecs-par-registre";

type Zone = Parameters<typeof echecsParRegistre>[0][number][1];
const ok: Zone = { etat: "ok", echec: null };
const echec = (code: NonNullable<Zone["echec"]>): Zone => ({ etat: "echec", echec: code });

describe("the failures of a measurement by registry", () => {
  it("takes the last label of the domain, in lower case", () => {
    expect(registreDe("Mairie-Exemple.FR")).toBe("fr");
    expect(registreDe("exemple.gouv.fr")).toBe("fr");
    expect(registreDe("exemple.example")).toBe("example");
  });

  it("counts the failed domains and their codes per registry, the most failed first", () => {
    const zones: [string, Zone][] = [
      ["a.example", ok],
      ["b.example", echec("TIMEOUT")],
      ["c.example", echec("TIMEOUT")],
      ["d.example", echec("SERVFAIL")],
      ["e.test", echec("ZONE_MUETTE")],
      ["f.test", ok],
      ["g.invalid", ok],
    ];
    expect(echecsParRegistre(zones)).toEqual([
      {
        registre: "example",
        domaines: 4,
        enEchec: 3,
        codes: [
          ["TIMEOUT", 2],
          ["SERVFAIL", 1],
        ],
      },
      { registre: "test", domaines: 2, enEchec: 1, codes: [["ZONE_MUETTE", 1]] },
    ]);
  });

  it("says it when nothing failed, and keeps the line short with many registries", () => {
    expect(ligneEchecsParRegistre([["a.example", ok]])).toBe("collecte : échecs par registre : aucun domaine en échec");
    const zones: [string, Zone][] = Array.from(
      { length: 12 },
      (_, i) => [`x.r${String(i).padStart(2, "0")}`, echec("SERVFAIL")] as [string, Zone],
    );
    const ligne = ligneEchecsParRegistre(zones, 3);
    expect(ligne).toContain("12 domaines sur 12 (100.0 %)");
    expect(ligne).toContain("9 autres registres");
    expect(ligne.match(/ sur 1 \(/g)?.length).toBe(3);
  });

  it("counts a failure without a code as « ERREUR »", () => {
    expect(echecsParRegistre([["a.example", { etat: "echec", echec: null }]])[0]?.codes).toEqual([["ERREUR", 1]]);
  });
});
