// Tests of the ministries' pages' data: made-up index, documentation names (RFC 2606), no network.
import { describe, expect, it } from "vitest";
import {
  anciennesAdresses,
  estUnMinistere,
  groupesDe,
  LIGNES,
  lireMinisteres,
  nomEnMorceaux,
  parCategorie,
  PARTS,
  parPart,
  rangsDesExploitants,
  slugMinistere,
  type DomaineServi,
  type Groupe,
} from "@/lib/donnees/ministeres";
import { ecartsDesMinisteres, MINISTERES_CONNUS, MINISTERES_REMPLACES } from "@/lib/donnees/ministeres-connus";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { traductionMinistere } from "@/lib/i18n/ministeres-en";

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe("the ministries' pages", () => {
  it("calls a ministry a ministry, and the other entries of the list what they are (the real data)", () => {
    expect(estUnMinistere("Ministère de la Culture")).toBe(true);
    expect(estUnMinistere("Ministère des petites et moyennes Entreprises, du Commerce")).toBe(true);
    expect(estUnMinistere("Premier ministre")).toBe(false);
    expect(estUnMinistere("Centre national de contre-terrorisme (CNCT)")).toBe(false);
    expect(estUnMinistere("Secrétariat du Conseil de défense et de sécurité nationale")).toBe(false);
    expect(estUnMinistere("Ministères sociaux")).toBe(false);
  });

  it("gives a ministry a readable address, without accents, apostrophes or spaces", () => {
    expect(slugMinistere("Ministère de l’Agriculture et de la Souveraineté alimentaire")).toBe(
      "ministere-de-l-agriculture-et-de-la-souverainete-alimentaire",
    );
    expect(slugMinistere("Premier ministre")).toBe("premier-ministre");
    expect(slugMinistere(`Ministère ${"très ".repeat(30)}long`).length).toBeLessThanOrEqual(90);
  });

  it("cuts an official name into its first words, its usual name and what follows, and loses nothing of it", () => {
    const cas = [
      [
        "Ministère de l’Agriculture, de l’Agro-alimentaire",
        "Ministère de l’",
        "Agriculture",
        ", de l’Agro-alimentaire",
      ],
      ["Ministère de la Culture", "Ministère de la ", "Culture", ""],
      ["Ministère des Armées et des Anciens combattants", "Ministère des ", "Armées et des Anciens combattants", ""],
      ["Premier ministre", "", "Premier ministre", ""],
      ["Ministères sociaux", "", "Ministères sociaux", ""],
    ] as const;
    for (const [nom, avant, usuel, suite] of cas) {
      expect(nomEnMorceaux(nom)).toEqual({ avant, usuel, suite });
      expect(avant + usuel + suite).toBe(nom);
    }
  });

  it("splits the sites of the ministries' table as the page of each ministry does", () => {
    // One site for each line that the page of a ministry can have, then two, then three…
    const domaines = LIGNES.flatMap((ligne, i): DomaineServi[] =>
      Array.from({ length: i + 1 }, (_, k) => {
        const domaine = `s${i}-${k}.example`;
        return ligne === "ne-repond-pas"
          ? { domaine, societe: null, categorie: "non déterminé", motif: ligne }
          : ligne === "mere-non-trouvee" || ligne === "exploitant-inconnu"
            ? { domaine, societe: "x", categorie: "non déterminé", motif: ligne }
            : { domaine, societe: "x", categorie: ligne };
      }),
    );
    const page = new Map(parCategorie(domaines));
    expect([...page.keys()]).toEqual([...LIGNES]);
    const de = (...lignes: (typeof LIGNES)[number][]) => lignes.reduce((n, l) => n + (page.get(l) ?? 0), 0);
    const parts = parPart(domaines);
    expect(parts).toEqual({
      horsUE: de("Europe hors UE", "hors d'Europe"),
      france: de("France"),
      resteUE: de("UE hors France"),
      inconnu: de("mere-non-trouvee", "exploitant-inconnu", "non déterminé"),
      sansReponse: de("ne-repond-pas"),
    });
    expect(PARTS.reduce((n, p) => n + parts[p], 0)).toBe(domaines.length);
  });

  it("reads the index in alphabetical order, and keeps two homonyms apart", () => {
    const m = lireMinisteres({
      [ID(1)]: { nom: "Ministère de la Culture", domaines: ["culture.example", "<x>"] },
      [ID(2)]: { nom: "Ministère des Armées", domaines: [] },
      [ID(3)]: { nom: "Ministère de la Culture", domaines: [] },
      "pas-un-id": { nom: "x", domaines: [] },
    });
    expect(m?.map((x) => x.nom)).toEqual([
      "Ministère de la Culture",
      "Ministère de la Culture",
      "Ministère des Armées",
    ]);
    expect(m?.[0]?.domaines).toEqual(["culture.example"]);
    expect(new Set(m?.map((x) => x.slug)).size).toBe(3);
    expect(lireMinisteres([])).toBeNull();
  });

  it("keeps two long homonyms apart within the 100 characters of an address", () => {
    // An address of exactly 90 characters (the longest a name gives), the end of an id then added.
    const long = `${"x".repeat(90)} y`;
    const m = lireMinisteres({ [ID(4)]: { nom: long, domaines: [] }, [ID(5)]: { nom: long, domaines: [] } }) ?? [];
    expect(m).toHaveLength(2);
    expect(new Set(m.map((x) => x.slug)).size).toBe(2);
    for (const x of m) expect(x.slug).toMatch(/^[a-z0-9-]{1,100}$/);
  });

  it("groups the domains by the company that serves them, the unknown last, and counts each category", () => {
    const societes = lireIndexSocietes({
      zeta: { nom: "Zêta", pays: "FR", mere: "zeta", paysMere: "FR", categorie: "France" },
      alpha: { nom: "Alpha", pays: "US", mere: "alpha", paysMere: "US", categorie: "hors d'Europe" },
    });
    const domaines = [
      { domaine: "b.example", societe: "zeta", categorie: "France" as const },
      { domaine: "a.example", societe: "zeta", categorie: "France" as const },
      { domaine: "c.example", societe: "alpha", categorie: "hors d'Europe" as const },
      { domaine: "d.example", societe: null, categorie: "non déterminé" as const },
      { domaine: "e.example", societe: "inconnue", categorie: "non déterminé" as const },
    ];
    const groupes = groupesDe(domaines, societes ?? new Map());
    expect(groupes.map((g) => [g.nom, g.domaines])).toEqual([
      ["Alpha", ["c.example"]],
      ["Zêta", ["a.example", "b.example"]],
      [null, ["d.example", "e.example"]],
    ]);
    expect(parCategorie(domaines)).toEqual([
      ["France", 2],
      ["UE hors France", 0],
      ["Europe hors UE", 0],
      ["hors d'Europe", 1],
      ["non déterminé", 2],
    ]);
  });

  it("tells an operator nobody knows from sites that did not answer", () => {
    const sans = (domaine: string, motif: "ne-repond-pas" | "exploitant-inconnu") => ({
      domaine,
      societe: null,
      categorie: "non déterminé" as const,
      motif,
    });
    const muets = [sans("a.example", "ne-repond-pas"), sans("b.example", "ne-repond-pas")];
    expect(groupesDe(muets, new Map())[0]?.muets).toBe(true);
    expect(rangsDesExploitants(groupesDe(muets, new Map())).montres[0]?.muets).toBe(true);
    expect(groupesDe([...muets, sans("c.example", "exploitant-inconnu")], new Map())[0]?.muets).toBeUndefined();
  });

  it("says apart why a domain has no category, and only the reasons that hold some", () => {
    const sans = (domaine: string, motif: "mere-non-trouvee" | "ne-repond-pas" | null) => ({
      domaine,
      societe: null,
      categorie: "non déterminé" as const,
      motif,
    });
    const lignes = parCategorie([
      sans("a.example", "mere-non-trouvee"),
      sans("b.example", "ne-repond-pas"),
      sans("c.example", "ne-repond-pas"),
    ]);
    expect(lignes).toEqual([
      ["France", 0],
      ["UE hors France", 0],
      ["Europe hors UE", 0],
      ["hors d'Europe", 0],
      ["mere-non-trouvee", 1],
      ["ne-repond-pas", 2],
    ]);
  });

  describe("who serves its sites", () => {
    const groupe = (nom: string | null, n: number): Groupe => ({
      societe: nom === null ? null : nom.toLowerCase(),
      nom,
      categorie: nom === null ? "non déterminé" : "France",
      domaines: Array.from({ length: n }, (_, i) => `d${i}.${nom ?? "aucun"}.example`),
    });

    it("sorts the operators by number of sites, then by name, the unknown one after the named ones of its size", () => {
      const { montres, reste } = rangsDesExploitants([
        groupe("Beta", 2),
        groupe(null, 2),
        groupe("Alpha", 2),
        groupe("Gamma", 5),
      ]);
      expect(montres.map((r) => r.nom)).toEqual(["Gamma", "Alpha", "Beta", null]);
      expect(reste).toEqual({ exploitants: 0, sites: 0 });
    });

    it("names ten operators and adds the others up, but never hides a single one", () => {
      const onze = Array.from({ length: 11 }, (_, i) => groupe(`Op${String(i).padStart(2, "0")}`, 20 - i));
      expect(rangsDesExploitants(onze).montres).toHaveLength(11);
      expect(rangsDesExploitants(onze).reste).toEqual({ exploitants: 0, sites: 0 });
      const douze = [...onze, groupe("Op11", 3)];
      const r = rangsDesExploitants(douze);
      expect(r.montres).toHaveLength(10);
      expect(r.reste).toEqual({ exploitants: 2, sites: 10 + 3 });
    });
  });
});

describe("a ministry whose name changes", () => {
  const CULTURE = "da1d6275-6710-485d-a249-282cac69dfe7";
  const jour = (noms: Record<string, string>) =>
    lireMinisteres(Object.fromEntries(Object.entries(noms).map(([id, nom]) => [id, { nom, domaines: [] }]))) ?? [];

  it("keeps its old address, which leads to the new one, unless another ministry holds it", () => {
    expect([...anciennesAdresses(jour({ [CULTURE]: "Ministère de la Culture et du Patrimoine" }))]).toEqual([
      ["ministere-de-la-culture", "ministere-de-la-culture-et-du-patrimoine"],
    ]);
    expect(anciennesAdresses(jour({ [CULTURE]: "Ministère de la Culture" })).size).toBe(0);
    expect(
      anciennesAdresses(
        jour({ [CULTURE]: "Ministère de la Culture et du Patrimoine", [ID(1)]: "Ministère de la Culture" }),
      ).size,
    ).toBe(0);
    // A new ministry leaves no address.
    expect(anciennesAdresses(jour({ [ID(1)]: "Ministère de la Mer" })).size).toBe(0);
  });

  it("leads to the one that replaced it, once the table says which", () => {
    const remplaces = new Map([[CULTURE, ID(1)]]);
    const liste = jour({ [ID(1)]: "Ministère de la Culture et du Tourisme" });
    expect([...anciennesAdresses(liste, remplaces)]).toEqual([
      ["ministere-de-la-culture", "ministere-de-la-culture-et-du-tourisme"],
    ]);
    expect(anciennesAdresses(liste).size).toBe(0);
    expect(anciennesAdresses(liste, new Map([[CULTURE, null]])).size).toBe(0);
    // Every replacement written names a ministry of the table.
    for (const [ancien, nouveau] of MINISTERES_REMPLACES) {
      expect(MINISTERES_CONNUS.has(ancien), ancien).toBe(true);
      expect(nouveau === null || MINISTERES_CONNUS.has(nouveau), ancien).toBe(true);
    }
  });

  const tous = (changes: Record<string, { nom: unknown } | null>) =>
    Object.fromEntries(
      [...new Set([...MINISTERES_CONNUS.keys(), ...Object.keys(changes)])].flatMap((id) => {
        const v = id in changes ? changes[id] : { nom: MINISTERES_CONNUS.get(id)?.[0] };
        return v == null ? [] : [[id, v]];
      }),
    );
  const RIEN = { nouveaux: [], disparus: [], sansNom: [] };

  it("is said by the monthly check, like a new one, and never a name it knows, whatever its apostrophe", () => {
    expect(ecartsDesMinisteres(tous({}))).toEqual(RIEN);
    expect(
      ecartsDesMinisteres(tous({ "fa33b07a-3f71-46d4-b682-569c9faf211e": { nom: "Ministère de l’Intérieur" } })),
    ).toEqual(RIEN);
    expect(
      ecartsDesMinisteres(
        tous({
          [CULTURE]: { nom: "Ministère de la Culture et du Patrimoine" },
          [ID(1)]: { nom: "Ministère de la Mer" },
          [ID(2)]: { nom: "@quelqu-un <b>" },
        }),
      ),
    ).toEqual({
      ...RIEN,
      nouveaux: ["Ministère de la Culture et du Patrimoine", "Ministère de la Mer", `nom illisible (${ID(2)})`],
    });
    expect(ecartsDesMinisteres(["pas l'index"])).toBeNull();
  });

  it("is said too when it is gone, or listed without a name", () => {
    expect(ecartsDesMinisteres(tous({ [CULTURE]: null }))).toEqual({ ...RIEN, disparus: ["Ministère de la Culture"] });
    expect(ecartsDesMinisteres(tous({ [CULTURE]: null }), new Map([[CULTURE, null]]))).toEqual(RIEN);
    expect(ecartsDesMinisteres({})?.disparus).toHaveLength(MINISTERES_CONNUS.size);
    expect(ecartsDesMinisteres(tous({ [CULTURE]: { nom: null } }))).toEqual({ ...RIEN, sansNom: [CULTURE] });
  });

  it("has its English words as soon as its name is written in the table", () => {
    for (const [nom] of MINISTERES_CONNUS.values()) expect(traductionMinistere(nom), nom).not.toBeNull();
  });
});
