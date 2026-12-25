// The first sentence under the cartouche, or under the drawing of a site's chain: on each family of pages it answers the
// page's question alone, its subject and the operator named, or says what is missing. Made-up names (RFC 2606).
import { describe, expect, it } from "vitest";
import {
  ouvertureDeLaCommune,
  ouvertureDeLaSociete,
  ouvertureDesSites,
  ouvertureDuPays,
  ouvertureDuTerritoire,
} from "@/lib/donnees/ouvertures";
import { phrasesSousLaChaine } from "@/lib/donnees/phrases";
import { type IndexSocietes, type SocieteIndex, societeVue } from "@/lib/donnees/radiographie";
import type { Langue } from "@/lib/i18n/langue";
import { dansLeTerritoire } from "@/lib/i18n/lieux";
import { duMinistere } from "@/lib/i18n/noms";

const alpha: SocieteIndex = {
  nom: "Alpha SAS",
  pays: "FR",
  mere: "alpha",
  paysMere: "FR",
  paysRetenu: "FR",
  categorie: "France",
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 40,
};
const SOCIETES: IndexSocietes = new Map([["alpha", alpha]]);
const exploitants = [{ role: "hébergé par" as const, societe: societeVue("alpha", SOCIETES) }];
const sites = ["a.example", "b.example"].map((domaine) => ({
  domaine,
  societe: "alpha",
  categorie: "France" as const,
  motif: null,
}));
const groupes = [
  { societe: "alpha", nom: "Alpha SAS", categorie: "France" as const, domaines: ["a.example", "b.example"] },
];
const REPARTITION = { total: 40, horsUE: 4, france: 36, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0 };
const premier = { nom: "Alpha SAS", sites: 12 };
const ville = { domaine: "ville.example", categorie: "France" as const, horsUE: false, raison: null };
const commune = (repond: boolean, langue: Langue) =>
  ouvertureDeLaCommune(
    [{ ...ville, repond }],
    {
      sites: [],
      exploitants: new Map([["ville.example", ["alpha"]]]),
      roles: new Map([["ville.example", exploitants]]),
      societes: SOCIETES,
    },
    langue,
  ).phrases;
const territoire = (genre: "region" | "departement", code: string, nom: string, langue: Langue) =>
  dansLeTerritoire(genre, { code, nom }, langue);

type Famille = readonly [nom: string, phrases: (langue: Langue) => readonly string[], fr: string, en: string];
const FAMILLES: readonly Famille[] = [
  [
    "radiographie",
    (langue) =>
      phrasesSousLaChaine(
        {
          domaine: "ville.example",
          nomWeb: "www.ville.example",
          web: { etat: "ok", niveau: "probable", exploitants: exploitants.map((e) => ({ ...e, niveau: "probable" })) },
        } as unknown as Parameters<typeof phrasesSousLaChaine>[0],
        langue,
      ),
    "ville.example est hébergé par Alpha SAS, dont le siège est en France.",
    "ville.example is hosted by Alpha SAS, headquartered in France.",
  ],
  [
    "société",
    (langue) => ouvertureDeLaSociete("alpha", SOCIETES, { domaines: 40, etat: 12 }, langue).phrases,
    "Alpha SAS sert 40 domaines d’organismes publics, dont 12 de l’État.",
    "Alpha SAS serves 40 French public-sector domains, including 12 government domains.",
  ],
  [
    "pays",
    (langue) =>
      ouvertureDuPays(
        "FR",
        { domaines: 50, domainesEtat: 12 },
        [
          ["alpha", alpha],
          ["beta", { nom: "Beta SAS", domaines: 10 }],
        ],
        langue,
      ).phrases,
    "Alpha SAS sert 40 des 50 domaines d’organismes publics dont un exploitant a son siège retenu en France.",
    "Alpha SAS serves 40 of the 50 French public-sector domains with an operator whose reference headquarters is in France.",
  ],
  [
    "ministère",
    (langue) => ouvertureDesSites(sites, groupes, SOCIETES, "Ministère de la Justice", langue).phrases,
    "Alpha SAS sert les deux sites mesurés du ministère de la Justice.",
    "Alpha SAS serves both measured sites of the Ministry of Justice.",
  ],
  [
    "région",
    (langue) =>
      ouvertureDuTerritoire(territoire("region", "53", "Bretagne", langue), REPARTITION, langue, premier).phrases,
    "Alpha SAS sert 12 des 40 sites de collectivités mesurés en Bretagne.",
    "Alpha SAS serves 12 of the 40 local authority sites measured in Bretagne.",
  ],
  [
    "département",
    (langue) =>
      ouvertureDuTerritoire(territoire("departement", "60", "Oise", langue), REPARTITION, langue, premier).phrases,
    "Alpha SAS sert 12 des 40 sites de collectivités mesurés dans l’Oise.",
    "Alpha SAS serves 12 of the 40 local authority sites measured in the département of Oise.",
  ],
  [
    "commune",
    (langue) => commune(true, langue),
    "ville.example est hébergé par Alpha SAS, dont le siège est en France.",
    "ville.example is hosted by Alpha SAS, headquartered in France.",
  ],
  [
    "commune dont le site ne répond pas",
    (langue) => commune(false, langue),
    "ville.example ne répond pas : le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.",
    "ville.example did not answer: the DNS, the internet’s directory, gives no address for it.",
  ],
];

describe("the first sentence of a page of data", () => {
  it.each(FAMILLES)("%s", (_, phrases, fr, en) => {
    const debut = (langue: Langue) => (phrases(langue)[0] ?? "").replaceAll(/[\u00a0\u202f]/g, " ");
    expect(debut("fr")).toBe(fr);
    expect(debut("en")).toBe(en);
  });

  it("names a ministry with its article, by its name in use, and guesses none", () => {
    expect(duMinistere("Ministère de la Santé, des Familles et des Tests", "fr")).toBe("du ministère de la Santé");
    expect(duMinistere("Premier ministre", "fr")).toBe("du Premier ministre");
    expect(duMinistere("Médiation du crédit aux entreprises", "fr")).toBe("de la Médiation du crédit aux entreprises");
    expect(duMinistere("Mission des exemples", "fr")).toBeNull();
  });
});
