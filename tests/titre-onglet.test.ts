import { describe, expect, it } from "vitest";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { LONGUEUR_MAX_ONGLET, titreOnglet } from "@/lib/titre-onglet";

// The titles of the tabs (chantier 6, F.2): the name first, never cut, short enough for the engines when the name allows it,
// and different for a région and a département of the same name.
const LANGUES: readonly Langue[] = ["fr", "en"];
const gabarit = (langue: Langue, titre: string) => dictionnaire(langue).meta.titre(titre);

/** Names of every length, from a short city to a ministry of 120 characters. */
const NOMS = [
  "Ain",
  "Guadeloupe",
  "Auvergne-Rhône-Alpes",
  "Provence-Alpes-Côte d’Azur",
  "Ministère de l’Europe et des Affaires étrangères",
  "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature",
];

describe("the title of a tab", () => {
  for (const langue of LANGUES) {
    const t = dictionnaire(langue);
    const familles: ReadonlyArray<[string, (nom: string) => readonly [string, ...string[]]]> = [
      ["région", t.territoires.ongletRegion],
      ["département", t.territoires.ongletDepartement],
      ["commune", t.territoires.ongletCommune],
      ["groupement", t.territoires.ongletGroupement],
      ["ministère", t.ministeres.ongletPage],
      ["société", t.societes.ongletPage],
      ["pays", t.pays.ongletPage],
      ["domaine", t.radiographie.ongletPage],
    ];
    for (const [famille, souhaits] of familles) {
      it(`${langue}, ${famille} : le nom d'abord, jamais coupé, et 70 caractères au plus quand le nom le permet`, () => {
        for (const nom of NOMS) {
          const titre = titreOnglet(souhaits(nom), langue);
          expect(titre.startsWith(nom), nom).toBe(true);
          const complet = gabarit(langue, titre);
          const nomSeul = gabarit(langue, souhaits(nom).at(-1) ?? "");
          // The shortest wording is the name alone (or the name with its kind): it is what a long name falls back on.
          if (nomSeul.length <= LONGUEUR_MAX_ONGLET)
            expect(complet.length, complet).toBeLessThanOrEqual(LONGUEUR_MAX_ONGLET);
          // And the longest wording that fits is the one taken: no shorter title when a longer one fits.
          const plusLongTient = souhaits(nom).find((s) => gabarit(langue, s).length <= LONGUEUR_MAX_ONGLET);
          if (plusLongTient !== undefined) expect(titre).toBe(plusLongTient);
        }
      });
    }
    it(`${langue} : une région et un département du même nom n'ont pas le même titre`, () => {
      for (const nom of ["Guadeloupe", "Guyane", "Martinique", "La Réunion", "Mayotte"]) {
        expect(titreOnglet(t.territoires.ongletRegion(nom), langue)).not.toBe(
          titreOnglet(t.territoires.ongletDepartement(nom), langue),
        );
      }
    });
  }

  it("un nom plus long que la place est rendu tel quel, sans être coupé", () => {
    const nom = "x".repeat(120);
    expect(titreOnglet([`${nom} : un titre`, nom], "fr")).toBe(nom);
  });

  it("le plus long des souhaits qui tient est celui qui est pris", () => {
    // 11 characters follow a title in French (« · Sovermap »).
    const cinquante = "a".repeat(50);
    expect(titreOnglet([`${cinquante} : suite longue`, `${cinquante} : suite`, cinquante], "fr")).toBe(
      `${cinquante} : suite`,
    );
  });
});
