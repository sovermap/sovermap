// Tests of the descriptions that name something of the data (a ministry, a company, a domain, a country, a territory): each
// begins with the page's own answer of the day, and stays within the engines' length whatever the length of the name, in
// both languages (the end-to-end tests try a short name only). A ministry's name past 45 characters is shortened in a
// description, never in its page.
import { describe, expect, it } from "vitest";
import {
  descriptionDeLaSociete,
  descriptionDuMinistere,
  descriptionDuPays,
  descriptionDuSite,
  descriptionDuTerritoire,
  type Site,
} from "@/lib/donnees/phrases";
import type { Groupe } from "@/lib/donnees/ministeres";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";
import { abrege } from "@/lib/i18n/format";
import { LANGUES } from "@/lib/i18n/langue";

/** Names as long as the longest the Référentiel and the registers give. */
const NOMS = [
  "Ministère de l’Enseignement supérieur, de la Recherche et de l’Espace et ses services déconcentrés",
  "Société nationale des chemins de fer français, filiale de services numériques de la région",
  "Cour",
];
/** The longest domain names the lists hold. */
const DOMAINES = ["impots.gouv.fr", "service-public-de-la-formation-professionnelle.gouv.fr"];
/** A site served by a company of that name, whose parent has a name as long. */
const site = (domaine: string, nom: string): Site =>
  ({
    domaine,
    nomWeb: `www.${domaine}`,
    web: {
      etat: "ok",
      exploitants: [
        {
          role: "hébergé par",
          niveau: "probable",
          niveauSociete: "confirmé",
          societe: {
            cle: "a",
            nom,
            pays: "FR",
            nature: null,
            mere: { cle: "b", nom: `${nom} Holding`, pays: "NL", nature: null },
          },
        },
      ],
      niveau: "probable",
      raison: null,
      horsUE: false,
      controle: { resolveur: "Quad9", accord: true },
    },
  }) as unknown as Site;
/** The day's index with one company of that name, alone or with a parent of a name as long. */
const societes = (nom: string, mere: "aucune" | "ailleurs" | "non trouvée"): IndexSocietes => {
  const fiche = (n: string, pays: string, de: string | null, paysMere: string | null) =>
    ({
      nom: n,
      pays,
      mere: de,
      paysMere,
      categorie: "UE hors France",
      maillons: [],
      controle: null,
    }) as unknown as SocieteIndex;
  return new Map([
    [
      "a",
      fiche(
        nom,
        "FR",
        { aucune: "a", ailleurs: "b", "non trouvée": null }[mere],
        { aucune: "FR", ailleurs: "NL", "non trouvée": null }[mere],
      ),
    ],
    ["b", fiche(`${nom} Holding`, "NL", "b", "NL")],
  ]);
};
const tient = (description: string, dit: string) => {
  expect(description.length, dit).toBeGreaterThanOrEqual(50);
  expect(description.length, dit).toBeLessThanOrEqual(180);
  // A description is made of whole sentences.
  expect(description, dit).toMatch(/[.?]$/);
};

describe("the description of a name", () => {
  it("keeps a name that fits, and cuts a long one at a space with an ellipsis, never in the middle of a word", () => {
    expect(abrege("Ministère de la Culture", 45)).toBe("Ministère de la Culture");
    const court = abrege(NOMS[0] ?? "", 45);
    expect(court.length).toBeLessThanOrEqual(45);
    expect(court.endsWith("…")).toBe(true);
    expect(NOMS[0]?.startsWith(court.slice(0, -1))).toBe(true);
    expect(NOMS[0]?.charAt(court.length - 1)).toBe(" ");
    expect(abrege("Averylongwordwithoutanyspaceinitatall-and-more-and-more", 20)).toBe("Averylongwordwithou…");
  });

  it("stays between 50 and 180 characters for a ministry, a company and a Radiographie, in French and in English", () => {
    for (const langue of LANGUES) {
      for (const nom of NOMS) {
        const groupes: Groupe[] = [{ societe: "a", nom, categorie: "France", domaines: ["a", "b"] }];
        const servis = ["a", "b", "c"].map((domaine) => ({
          domaine,
          societe: domaine === "c" ? null : "a",
          categorie: domaine === "c" ? ("non déterminé" as const) : ("France" as const),
        }));
        for (const [quoi, n] of [
          ["plusieurs sites", servis],
          ["un seul site", servis.slice(0, 1)],
        ] as const)
          tient(descriptionDuMinistere(nom, n, groupes, langue), `${langue} : ${nom}, ${quoi}`);
        for (const domaines of [1, 2, 20984])
          for (const etat of [null, 0, 1])
            for (const mere of ["aucune", "ailleurs", "non trouvée"] as const)
              tient(
                descriptionDeLaSociete("a", societes(nom, mere), { domaines, etat }, langue),
                `${langue} : ${nom}, ${domaines}, ${etat}, mère ${mere}`,
              );
        for (const domaine of DOMAINES) {
          const description = descriptionDuSite(site(domaine, nom), langue);
          tient(description, `${langue} : ${domaine}, ${nom}`);
          // The domain itself is never shortened: it is what is searched.
          expect(description).toContain(domaine);
        }
      }
      for (const domaine of DOMAINES) {
        const sansMesure = descriptionDuSite({ domaine, nomWeb: domaine, web: null }, langue);
        tient(sansMesure, `${langue} : ${domaine}`);
        expect(sansMesure).toContain(domaine);
      }
    }
  });

  it("begins with the page's own answer: who serves, how much, from where", () => {
    const lisible = (texte: string) => texte.replaceAll(/[\u00a0\u202f]/g, " ");
    const exemple = societes("Exemple SA", "aucune");
    expect(lisible(descriptionDeLaSociete("a", exemple, { domaines: 1200, etat: 30 }, "en"))).toBe(
      "Exemple SA serves 1,200 French public-sector domains, including 30 government domains. This operator is headquartered in France and has no parent company.",
    );
    expect(lisible(descriptionDeLaSociete("a", exemple, { domaines: 1200, etat: 30 }, "fr"))).toBe(
      "Exemple SA sert 1 200 domaines d’organismes publics, dont 30 de l’État. Cet exploitant, dont le siège est en France, n’a pas de maison mère.",
    );
    expect(descriptionDuSite(site("impots.gouv.fr", "Alpha"), "fr")).toMatch(
      /^impots\.gouv\.fr est hébergé par Alpha, dont le siège est en France\. Cet exploitant a pour maison mère Alpha Holding, dont le siège est aux Pays-Bas\./,
    );
    // « Hosted » is said of a site; a company « serves »: its count holds the operators of the name servers and of the mail too.
    for (const langue of LANGUES)
      expect(descriptionDeLaSociete("a", exemple, { domaines: 2, etat: 0 }, langue)).not.toMatch(
        /héberg|diffus|host|deliver/,
      );
  });

  it("never gives the headquarters of a company alone when its parent company says something else, or is not known", () => {
    const lisible = (texte: string) => texte.replaceAll(/[\u00a0\u202f]/g, " ");
    const decrit = (nom: string, mere: "ailleurs" | "non trouvée", langue: "fr" | "en") =>
      lisible(descriptionDeLaSociete("a", societes(nom, mere), { domaines: 3879, etat: 261 }, langue));
    const longue = "Société des exemples de la région";
    expect(decrit("Exemple", "ailleurs", "fr")).toBe(
      "Exemple sert 3 879 domaines d’organismes publics, dont 261 de l’État. Le siège de cet exploitant est en France. Celui de sa maison mère, Exemple Holding, est aux Pays-Bas.",
    );
    expect(decrit(longue, "ailleurs", "fr")).toMatch(
      / Son siège est en France, celui de sa maison mère aux Pays-Bas\.$/,
    );
    expect(decrit(longue, "ailleurs", "en")).toMatch(
      / It is headquartered in France, its parent company in the Netherlands\.$/,
    );
    expect(decrit(longue, "non trouvée", "fr")).toMatch(
      / Son siège est en France, et sa maison mère n’est pas connue\.$/,
    );
    expect(decrit(longue, "non trouvée", "en")).toMatch(
      / It is headquartered in France, and its parent company is not known\.$/,
    );
    for (const langue of LANGUES)
      for (const nom of [...NOMS, "Exemple", longue])
        for (const mere of ["ailleurs", "non trouvée"] as const) {
          const dite = decrit(nom, mere, langue);
          if (/siège|headquarter/.test(dite)) expect(dite, dite).toMatch(/maison mère|parent company/);
        }
  });

  it("keeps the capitals of an operator's name after the ministry's name and its colon, and no other", () => {
    const decrit = (nom: string | null, langue: "fr" | "en") => {
      const domaines = ["a", "b", "c", "d"].map((domaine) => ({
        domaine,
        societe: nom === null ? null : "a",
        categorie: "France" as const,
      }));
      return descriptionDuMinistere(
        "Ministère de l’Exemple",
        domaines.map((x, i) => (i === 3 ? { ...x, societe: "b" } : x)),
        nom === null
          ? []
          : [
              { societe: "a", nom, categorie: "France", domaines: ["a", "b", "c"] },
              { societe: "b", nom: "Autre SA", categorie: "France", domaines: ["d"] },
            ],
        langue,
      ).replaceAll(/[\u00a0\u202f]/g, " ");
    };
    for (const nom of ["OVH SAS", "Incapsula Inc", "La Poste", "RENATER (groupement d'intérêt public)"]) {
      const court = nom.replace(/ \(.*/, "");
      expect(decrit(nom, "fr")).toContain(`Ministère de l’Exemple : ${court} sert `);
      expect(decrit(nom, "en")).toContain(`Ministère de l’Exemple: ${court} serves `);
    }
    const dinum = "Direction interministérielle du numérique (DINUM)";
    expect(decrit(dinum, "fr")).toContain(`Ministère de l’Exemple : la ${dinum} sert `);
    expect(decrit(dinum, "en")).toContain(`Ministère de l’Exemple: the ${dinum} serves `);
    expect(decrit(null, "fr")).toMatch(/^Ministère de l’Exemple : ses quatre sites sont mesurés chaque jour\./);
    expect(decrit(null, "en")).toMatch(/^Ministère de l’Exemple: its four sites are measured every day\./);
  });

  it("speaks of one operator in the description of a country that has one", () => {
    const seul: [string, SocieteIndex][] = [
      ["a", { nom: NOMS[1] ?? "", domaines: 1, pays: "VN", paysRetenu: "VN" } as unknown as SocieteIndex],
    ];
    for (const langue of LANGUES)
      for (const domaines of [1, 12]) {
        const dite = descriptionDuPays("VN", { domaines, domainesEtat: 1 }, seul, langue);
        tient(dite, langue);
        expect(dite, dite).not.toMatch(/ces exploitants|these operators/);
      }
  });

  it("fits a country with one operator of a long name, with several, and with none", () => {
    const societe = (nom: string, domaines: number): [string, SocieteIndex] => [
      nom,
      { nom, domaines, pays: "US", paysRetenu: "US" } as unknown as SocieteIndex,
    ];
    for (const langue of LANGUES) {
      for (const nom of NOMS)
        tient(
          descriptionDuPays("US", { domaines: 1234, domainesEtat: 56 }, [societe(nom, 1234)], langue),
          `${langue} : ${nom}`,
        );
      const plusieurs = NOMS.map((nom, i) => societe(nom, 10 + i));
      tient(descriptionDuPays("US", { domaines: 33, domainesEtat: 1 }, plusieurs, langue), langue);
      tient(descriptionDuPays("US", { domaines: 0, domainesEtat: 0 }, [], langue), langue);
    }
  });

  it("gives a region and a department of one name (the overseas ones) two descriptions, as they have two titles, within the engines' length", () => {
    const r = { total: 1112, horsUE: 106, france: 900, ueHorsFrance: 60, nonDetermine: 40, neRepondPas: 6 };
    for (const langue of LANGUES) {
      for (const nom of ["La Réunion", "Guadeloupe", "Provence-Alpes-Côte d’Azur"]) {
        for (const repartition of [r, null]) {
          const region = descriptionDuTerritoire(nom, repartition, langue);
          const departement = descriptionDuTerritoire(
            (langue === "fr" ? fr : en).territoires.departement(nom, "974"),
            repartition,
            langue,
          );
          expect(region, `${langue} : ${nom}`).not.toBe(departement);
          expect(departement).toContain("(974)");
          tient(region, `${langue} : ${nom}`);
          tient(departement, `${langue} : ${nom}`);
        }
      }
    }
  });

  it("takes the words searched in the tabs of the lists, whose headings keep the page's one name", () => {
    for (const adresse of ["/ministeres", "/territoires", "/demarches"]) {
      expect(fr.meta.titresDePages[adresse], adresse).toContain("qui héberge");
      expect(en.meta.titresDePages[adresse], adresse).toContain("who hosts");
    }
    expect(fr.ministeres.titre).toBe("Ministères");
    expect(fr.societes.titre).toBe("Sociétés et organismes");
    for (const d of [fr, en]) {
      expect(d.societes.titrePage("Exemple")).toMatch(/servis|served/);
      expect(d.meta.titresDePages["/societes"]).toMatch(/qui sert|who serves/);
    }
  });
});
