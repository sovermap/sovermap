import { describe, expect, it } from "vitest";
import { nomUsuel } from "@/lib/donnees/ministeres";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { TITRE_MAX } from "@/lib/i18n/navigateur-entete";
import { titreOnglet } from "@/lib/titre-onglet";

// The titles of the tabs: the name first, never cut, short enough for the engines when the name allows it,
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
      ["région", t.territoires.ongletTerritoire],
      ["commune", t.territoires.ongletCommune],
      ["groupement", t.territoires.ongletGroupement],
      ["ministère", (nom) => t.ministeres.ongletPage(nom, nom)],
      ["société", t.societes.ongletPage],
      ["pays", t.pays.ongletPage],
      ["domaine", t.radiographie.ongletPage],
    ];
    for (const [famille, souhaits] of familles) {
      it(`${langue}, ${famille} : le nom d'abord, jamais coupé, et 70 caractères au plus quand le nom le permet`, () => {
        for (const nom of NOMS) {
          const titre = titreOnglet(souhaits(nom));
          expect(titre.startsWith(nom), nom).toBe(true);
          const complet = gabarit(langue, titre);
          const nomSeul = souhaits(nom).at(-1) ?? "";
          // The shortest wording is the name alone (or the name with its kind): it is what a long name falls back on.
          if (nomSeul.length <= TITRE_MAX) expect(complet.length, complet).toBeLessThanOrEqual(TITRE_MAX);
          // The name is alone only when nothing more fits, even without the site's name after it.
          if (titre === nomSeul)
            for (const plus of souhaits(nom).slice(0, -1)) expect(plus.length, plus).toBeGreaterThan(TITRE_MAX);
        }
      });
    }
    it(`${langue} : une région et un département du même nom n'ont pas le même titre`, () => {
      for (const nom of ["Guadeloupe", "Guyane", "Martinique", "La Réunion", "Mayotte"]) {
        expect(titreOnglet(t.territoires.ongletTerritoire(nom))).not.toBe(
          titreOnglet(t.territoires.ongletTerritoire(t.territoires.departement(nom, "974"))),
        );
      }
    });
  }

  it("un ministère dont le nom officiel est trop long prend son nom d'usage, jamais une coupe", () => {
    const nom =
      "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature";
    for (const langue of LANGUES) {
      const titre = titreOnglet(dictionnaire(langue).ministeres.ongletPage(nom, nomUsuel(nom)));
      expect(titre.startsWith("Ministère de la Transition écologique"), titre).toBe(true);
      expect(titre).not.toContain("Biodiversité");
      expect(gabarit(langue, titre).length, titre).toBeLessThanOrEqual(TITRE_MAX);
    }
  });

  it("un nom plus long que la place est rendu tel quel, sans être coupé", () => {
    const nom = "x".repeat(120);
    expect(titreOnglet([`${nom} : un titre`, nom])).toBe(nom);
    // Without the name of the site, which would only lengthen it.
    for (const langue of LANGUES) expect(gabarit(langue, nom)).toBe(nom);
  });

  it("le plus long des souhaits qui tient est celui qui est pris", () => {
    // 11 characters follow a title (« · Sovermap »).
    const cinquante = "a".repeat(50);
    expect(titreOnglet([`${cinquante} : suite longue`, `${cinquante} : suite`, cinquante])).toBe(
      `${cinquante} : suite`,
    );
  });

  it("ce que la page contient passe avant le nom du site, quand il n'y a pas la place pour les deux", () => {
    const soixante = "a".repeat(60);
    const titre = titreOnglet([`${soixante} : une suite bien trop longue`, `${soixante} : suite`, soixante]);
    expect(titre).toBe(`${soixante} : suite`);
    for (const langue of LANGUES) expect(gabarit(langue, titre)).toBe(titre);
  });
});
