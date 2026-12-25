// The opening of the pages of data (lib/donnees/ouvertures.ts): the facts of the cartouche and what the text beside it
// still says, in every case that the day's data hold, in both languages, on made-up names (RFC 2606). The first sentence
// is the answer, whole; after it a fact is written once, a cell never says more than what is known, and its figures are
// those of the page's description.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Cartouche } from "@/components/coque/Cartouche";
import type { DomaineServi, Groupe } from "@/lib/donnees/ministeres";
import {
  type Ouverture,
  ouvertureDeLaCommune,
  ouvertureDeLaQualite,
  ouvertureDeLaSociete,
  ouvertureDesDemarches,
  ouvertureDesSites,
  ouvertureDesSocietes,
  ouvertureDuPays,
  ouvertureDuTerritoire,
  type PremierDuTerritoire,
} from "@/lib/donnees/ouvertures";
import {
  descriptionDeLaSociete,
  descriptionDuMinistere,
  descriptionDuPays,
  descriptionDuTerritoire,
} from "@/lib/donnees/phrases";
import { type Categorie, type IndexSocietes, type SocieteIndex, societeVue } from "@/lib/donnees/radiographie";
import type { DomaineTerritoire, Repartition } from "@/lib/donnees/territoires";
import { LANGUES, type Langue } from "@/lib/i18n/langue";
import { dansLeTerritoire } from "@/lib/i18n/lieux";

const lisible = (texte: string) => texte.replaceAll(/[\u00a0\u202f]/g, " ");
/** An opening on one line: « word: value (words beside) », an address after @, a value in blue after *, then the text. */
const dit = ({ cases, phrases }: Ouverture): string =>
  lisible(
    [
      ...cases.map(
        ({ mot, valeur, genre, precision, horsUE }) =>
          `[${mot} = ${horsUE === true ? "*" : ""}${genre === "adresse" ? "@" : ""}${valeur}${precision === undefined ? "" : ` (${precision})`}]`,
      ),
      ...phrases,
    ].join(" "),
  );

const enIndex = (nom: string, plus: Partial<SocieteIndex> = {}): SocieteIndex => ({
  nom,
  pays: "FR",
  mere: null,
  paysMere: null,
  paysRetenu: null,
  categorie: "non déterminé",
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 0,
  ...plus,
});

const PAYS: Record<Categorie, string | null> = {
  France: "FR",
  "UE hors France": "NL",
  "Europe hors UE": "CH",
  "hors d'Europe": "US",
  "non déterminé": null,
};
type Operateurs = readonly (readonly [nom: string | null, categorie: Categorie, sites: number])[];
/** A made-up ministry: its operators and what each serves; of the sites without an operator, the first ones are mute. */
function ministere(operateurs: Operateurs, muets = 0) {
  const domaines: DomaineServi[] = [];
  const societes: Map<string, SocieteIndex> = new Map();
  const groupes = operateurs.map(([nom, categorie, sites], i): Groupe => {
    const cle = nom === null ? null : `e${i}`;
    if (cle !== null && nom !== null) societes.set(cle, enIndex(nom, { categorie, paysRetenu: PAYS[categorie] }));
    const liste = Array.from({ length: sites }, (_, k) => `site-${i}-${k}.example`);
    for (const [k, domaine] of liste.entries())
      domaines.push({
        domaine,
        societe: cle,
        categorie,
        ...(nom === null && k < muets ? { motif: "ne-repond-pas" as const } : {}),
        ...(nom !== null && categorie === "non déterminé" ? { motif: "mere-non-trouvee" as const } : {}),
      });
    return { societe: cle, nom, categorie, domaines: liste };
  });
  return { domaines, groupes, societes };
}
const desSites =
  (operateurs: Operateurs, muets = 0, nom: string | null = "Ministère de l’Exemple, des Essais et des Tests") =>
  (langue: Langue) => {
    const m = ministere(operateurs, muets);
    return ouvertureDesSites(m.domaines, m.groupes, m.societes, nom, langue);
  };

const repartition = (parts: Partial<Omit<Repartition, "total">>): Repartition => {
  const r = { horsUE: 0, france: 0, ueHorsFrance: 0, nonDetermine: 0, neRepondPas: 0, ...parts };
  return { ...r, total: Object.values(r).reduce((somme, n) => somme + n, 0) };
};
const duTerritoire =
  (parts: Partial<Omit<Repartition, "total">>, premier: PremierDuTerritoire | null = null) =>
  (langue: Langue) =>
    ouvertureDuTerritoire(langue === "fr" ? "en Bretagne" : "in Brittany", repartition(parts), langue, premier);

const deLaCommune =
  (...sites: readonly (Categorie | "ne répond pas")[]) =>
  (langue: Langue) =>
    ouvertureDeLaCommune(
      sites.map((categorie, i): DomaineTerritoire => {
        const repond = categorie !== "ne répond pas";
        return {
          domaine: `ville-${i}.example`,
          repond,
          categorie: repond ? categorie : "non déterminé",
          horsUE: categorie === "Europe hors UE" || categorie === "hors d'Europe",
        } as DomaineTerritoire;
      }),
      null,
      langue,
    );

/** One site alone, whose record was read: its category, and its operators with their own (null: a name the index misses). */
const duSiteServi =
  (
    categorie: Categorie,
    exploitants: readonly (readonly [nom: string | null, categorie: Categorie])[],
    plus: Parameters<typeof enIndex>[1] = {},
    desaccord = false,
  ) =>
  (langue: Langue) => {
    const horsUE = categorie === "Europe hors UE" || categorie === "hors d'Europe";
    const inconnu = categorie === "non déterminé" && exploitants.length > 0;
    const raison = desaccord ? ("desaccord" as const) : inconnu ? ("mere-non-trouvee" as const) : null;
    const site: DomaineTerritoire = { domaine: "ville.example", repond: true, categorie, horsUE, raison };
    const societes: IndexSocietes = new Map(
      exploitants.flatMap(([nom, c], i) =>
        nom === null
          ? []
          : [
              [
                `e${i}`,
                enIndex(nom, {
                  pays: PAYS[c] ?? "FR",
                  mere: PAYS[c] === null ? null : `e${i}`,
                  paysMere: PAYS[c],
                  paysRetenu: PAYS[c],
                  categorie: c,
                  ...plus,
                }),
              ] as const,
            ],
      ),
    );
    return ouvertureDeLaCommune(
      [site],
      {
        sites: [site],
        exploitants: new Map([["ville.example", exploitants.map((_, i) => `e${i}`)]]),
        roles: new Map([
          [
            "ville.example",
            exploitants.map((_, i) => ({ role: "hébergé par" as const, societe: societeVue(`e${i}`, societes) })),
          ],
        ]),
        societes,
      },
      langue,
    );
  };

type Demarches = Parameters<typeof ouvertureDesDemarches>[0];
const demarches = (n: number, categorie: Categorie, societes: readonly string[], etat = "ok"): Demarches =>
  Array.from({ length: n }, () => ({ mesure: { etat, categorie, societes } })) as unknown as Demarches;
const NON_MESUREE: Demarches = [{ mesure: null }];
const SANS_ADRESSE: Demarches = [{ mesure: null, hote: null }];
const desDemarches =
  (...listes: readonly Demarches[]) =>
  (langue: Langue) =>
    ouvertureDesDemarches(
      listes.flat(),
      new Map([
        ["alpha", enIndex("Alpha SAS")],
        ["beta", enIndex("Beta SAS")],
      ]),
      langue,
    );

const desSocietes =
  (...categories: readonly Categorie[]) =>
  (langue: Langue) =>
    ouvertureDesSocietes(new Map(categories.map((categorie, i) => [`s${i}`, enIndex(`S${i}`, { categorie })])), langue);

const SOCIETES: IndexSocietes = new Map([
  ["alpha", enIndex("Alpha SAS", { mere: "beta", paysMere: "NL", paysRetenu: "NL", categorie: "UE hors France" })],
  ["beta", enIndex("Beta B.V.", { pays: "NL", mere: "beta", paysMere: "NL", categorie: "UE hors France" })],
  ["fille", enIndex("Fille SAS", { mere: "loin", paysMere: "US", paysRetenu: "US", categorie: "hors d'Europe" })],
  ["loin", enIndex("Loin Inc.", { pays: "US", paysRetenu: "US", mere: "loin", categorie: "hors d'Europe" })],
  ["seule", enIndex("Seule SA")],
  ["seule-suisse", enIndex("Exemple AG", { pays: "CH" })],
  ["seule-loin", enIndex("Ailleurs Inc.", { pays: "US", categorie: "hors d'Europe" })],
  [
    "gip",
    enIndex("Exemple (groupement d’intérêt public)", {
      mere: "gip",
      paysMere: "FR",
      paysRetenu: "FR",
      categorie: "France",
      controle: "Groupement d’intérêt public.",
    }),
  ],
  [
    "asso",
    enIndex("Rete (association)", {
      pays: "IT",
      mere: "asso",
      paysMere: "IT",
      paysRetenu: "IT",
      categorie: "UE hors France",
      controle: "Association sans but lucratif.",
    }),
  ],
  ...(["cde", "controlee"] as const).map(
    (cle) =>
      [
        cle,
        enIndex(cle === "cde" ? "Caisse des exemples" : "Fille SA", {
          mere: "cde",
          paysMere: "FR",
          paysRetenu: "FR",
          categorie: "France",
          controle: "Établissement public de l’État.",
        }),
      ] as const,
  ),
]);
const deLaSociete = (cle: string, domaines: number, etat: number | null) => (langue: Langue) =>
  ouvertureDeLaSociete(cle, SOCIETES, { domaines, etat }, langue);

const NOMS = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"];
const exploitants = (nombres: readonly number[]) =>
  nombres.map((domaines, i) => [NOMS[i] ?? "", enIndex(NOMS[i] ?? "", { domaines })] as const);
const duPays =
  (nombres: readonly number[], domaines: number, domainesEtat: number, code = "US") =>
  (langue: Langue) =>
    ouvertureDuPays(code, { domaines, domainesEtat }, exploitants(nombres), langue);

const deLaQualite = (nomsMesures: number | null, pourcent: number | null, echecs: number | null) => (langue: Langue) =>
  ouvertureDeLaQualite(
    {
      date: "2026-12-22",
      couverture: { nomsMesures, pourcent },
      echecs: { pourcent: echecs },
    } as unknown as Parameters<typeof ouvertureDeLaQualite>[0],
    langue,
  );

/** The words of a sentence: a number written in groups is one word, a sign alone is none. */
const mots = (phrase: string) =>
  phrase
    .replaceAll(/(\d)[\s\u00a0\u202f](?=\d{3})/g, "$1")
    .split(/[\s\u00a0\u202f]+/)
    .filter((m) => /[\p{L}\d]/u.test(m)).length;
/** The names of a pinned copy of the Code officiel géographique, with their codes. */
const lieuxDuCog = (fichier: string, code: string) => {
  const [entete = "", ...lignes] = readFileSync(`referentiels/cog/${fichier}-2026.csv`, "utf8").trim().split("\n");
  const colonnes = entete.trim().split(",");
  return lignes.map((ligne) => {
    const champs = ligne.trim().split(",");
    return { code: champs[colonnes.indexOf(code)] ?? "", nom: champs[colonnes.indexOf("libelle")] ?? "" };
  });
};
/** The countries of the operators' headquarters. */
const PAYS_DES_SIEGES =
  "AE AT BA BG CA CH CZ DE ES FR GB HK HU IE IL IN IT JE JP KR LT LU LV MK NL NZ PL RO SA SE US VN ZA".split(" ");

const loin = "hors d'Europe";
const CAS: readonly (readonly [string, (langue: Langue) => Ouverture, string, string])[] = [
  [
    "ministère · the operator that serves the most",
    desSites([
      ["Alpha", "France", 5],
      ["Beta", "UE hors France", 2],
      ["Gamma", loin, 1],
    ]),
    "[Sites mesurés = 8] [Premier exploitant = Alpha (5 sites)] [Siège hors de l’Union européenne = *1 site (confirmé ou probable)] Alpha sert cinq des huit sites mesurés du ministère de l’Exemple. Le siège retenu est en France pour cinq sites et dans le reste de l’Union européenne pour deux.",
    "[Measured sites = 8] [Main operator = Alpha (5 sites)] [Headquarters outside the European Union = *1 site (confirmed or probable)] Alpha serves five of the eight measured sites of the Ministère de l’Exemple. The reference headquarters is in France for five sites and in the rest of the European Union for two.",
  ],
  [
    "ministère · one site, in France",
    desSites([["Alpha", "France", 1]]),
    "[Site mesuré = @site-0-0.example] [Exploitant = Alpha] [Siège retenu = France] site-0-0.example, seul site mesuré du ministère de l’Exemple, est servi par Alpha.",
    "[Measured site = @site-0-0.example] [Operator = Alpha] [Reference headquarters = France] site-0-0.example, the only measured site of the Ministère de l’Exemple, is served by Alpha.",
  ],
  [
    "ministère · one site, outside the Union",
    desSites([["Alpha", loin, 1]]),
    "[Site mesuré = @site-0-0.example] [Exploitant = Alpha] [Siège retenu = *États-Unis (hors d’Europe)] site-0-0.example, seul site mesuré du ministère de l’Exemple, est servi par Alpha.",
    "[Measured site = @site-0-0.example] [Operator = Alpha] [Reference headquarters = *United States (outside Europe)] site-0-0.example, the only measured site of the Ministère de l’Exemple, is served by Alpha.",
  ],
  [
    "ministères · all of them together: no subject, no first sentence",
    desSites([["Alpha", "France", 12]], 0, null),
    "[Sites mesurés = 12] [Seul exploitant = Alpha] [Siège hors de l’Union européenne = 0 site] Le siège retenu est en France pour tous.",
    "[Measured sites = 12] [Only operator = Alpha] [Headquarters outside the European Union = 0 sites] The reference headquarters is in France for all of them.",
  ],
  [
    "ministère · one site whose operator has no known parent",
    desSites([["Alpha", "non déterminé", 1]]),
    "[Site mesuré = @site-0-0.example] [Exploitant = Alpha] [Siège retenu = non connu] site-0-0.example, seul site mesuré du ministère de l’Exemple, est servi par Alpha. Le siège retenu n’est pas connu : la maison mère de cet exploitant n’a pas été trouvée.",
    "[Measured site = @site-0-0.example] [Operator = Alpha] [Reference headquarters = not known] site-0-0.example, the only measured site of the Ministère de l’Exemple, is served by Alpha. The reference headquarters is not known: this operator’s parent company has not been found.",
  ],
  [
    "ministère · one site whose operator is known, the sources being not enough: no other cause is given",
    (langue: Langue) => {
      const { domaines, groupes, societes } = ministere([["Alpha", "non déterminé", 1]]);
      return ouvertureDesSites(
        domaines.map((d) => ({ ...d, motif: null })),
        groupes,
        societes,
        "Ministère de l’Exemple",
        langue,
      );
    },
    "[Site mesuré = @site-0-0.example] [Exploitant = Alpha] [Siège retenu = non connu] site-0-0.example, seul site mesuré du ministère de l’Exemple, est servi par Alpha. Le siège retenu n’est pas connu : les mesures et les sources ne suffisent pas à le dire.",
    "[Measured site = @site-0-0.example] [Operator = Alpha] [Reference headquarters = not known] site-0-0.example, the only measured site of the Ministère de l’Exemple, is served by Alpha. The reference headquarters is not known: the measurements and the sources are not enough to tell.",
  ],
  [
    "ministère · one site without a known operator",
    desSites([[null, "non déterminé", 1]]),
    "[Site mesuré = @site-0-0.example] [Exploitant = non trouvé] [Siège retenu = non connu] site-0-0.example est hébergé sur un réseau dont l’exploitant n’est pas encore connu : le résultat reste non déterminé.",
    "[Measured site = @site-0-0.example] [Operator = not found] [Reference headquarters = not known] site-0-0.example is hosted on a network whose operator is not known yet, so the result stays undetermined.",
  ],
  [
    "ministère · one site that does not answer",
    desSites([[null, "non déterminé", 1]], 1),
    "[Site mesuré = @site-0-0.example] site-0-0.example ne répond pas : le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.",
    "[Measured site = @site-0-0.example] site-0-0.example did not answer: the DNS, the internet’s directory, gives no address for it.",
  ],
  [
    "ministère · two come first together",
    desSites([
      ["Alpha", "France", 2],
      ["Beta", "France", 2],
      ["Gamma", "France", 1],
    ]),
    "[Sites mesurés = 5] [Premiers exploitants à égalité = Alpha et Beta (2 sites chacun)] [Siège hors de l’Union européenne = 0 site] Alpha et Beta servent chacun deux des cinq sites mesurés du ministère de l’Exemple. Le siège retenu est en France pour tous.",
    "[Measured sites = 5] [Main operators, tied = Alpha and Beta (2 sites each)] [Headquarters outside the European Union = 0 sites] Alpha and Beta each serve two of the five measured sites of the Ministère de l’Exemple. The reference headquarters is in France for all of them.",
  ],
  [
    "ministère · two operators, one site each",
    desSites([
      ["Alpha", "France", 1],
      ["Beta", loin, 1],
    ]),
    "[Sites mesurés = 2] [Deux exploitants à égalité = Alpha et Beta (1 site chacun)] [Siège hors de l’Union européenne = *1 site (confirmé ou probable)] Alpha et Beta servent chacun un des deux sites mesurés du ministère de l’Exemple. Le siège retenu est en France pour un site.",
    "[Measured sites = 2] [Two operators, tied = Alpha and Beta (1 site each)] [Headquarters outside the European Union = *1 site (confirmed or probable)] Alpha and Beta each serve one of the two measured sites of the Ministère de l’Exemple. The reference headquarters is in France for one site.",
  ],
  [
    "ministère · three come first together",
    desSites([
      ["Alpha", "France", 1],
      ["Beta", "France", 1],
      ["Gamma", "France", 1],
    ]),
    "[Sites mesurés = 3] [Premier exploitant = Aucun (plusieurs à égalité)] [Siège hors de l’Union européenne = 0 site] Plusieurs exploitants sont à égalité en tête pour les trois sites mesurés du ministère de l’Exemple. Le siège retenu est en France pour tous.",
    "[Measured sites = 3] [Main operator = None (several are tied)] [Headquarters outside the European Union = 0 sites] Several operators are tied for first place among the three measured sites of the Ministère de l’Exemple. The reference headquarters is in France for all of them.",
  ],
  [
    "ministère · more sites without a known operator",
    desSites([
      [null, "non déterminé", 4],
      ["Alpha", "France", 2],
    ]),
    "[Sites mesurés = 6] [Siège hors de l’Union européenne = 0 site] On ne sait pas quel exploitant sert le plus grand nombre des six sites mesurés du ministère de l’Exemple. Le siège retenu est en France pour deux sites. Pour quatre autres, ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire.",
    "[Measured sites = 6] [Headquarters outside the European Union = 0 sites] It is not known which operator serves the most of the six measured sites of the Ministère de l’Exemple. The reference headquarters is in France for two sites. For four others, that headquarters is not known: the measurements and the sources are not enough to tell.",
  ],
  [
    "ministère · sites that do not answer",
    desSites(
      [
        ["Alpha", "France", 2],
        [null, "non déterminé", 3],
      ],
      3,
    ),
    "[Sites mesurés = 5] [Premier exploitant = Alpha (2 sites)] [Siège hors de l’Union européenne = 0 site] Alpha sert deux des cinq sites mesurés du ministère de l’Exemple. Le siège retenu est en France pour deux sites. Les trois autres ne répondent pas : le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.",
    "[Measured sites = 5] [Main operator = Alpha (2 sites)] [Headquarters outside the European Union = 0 sites] Alpha serves two of the five measured sites of the Ministère de l’Exemple. The reference headquarters is in France for two sites. The other three did not answer: the DNS, the internet’s directory, gives no address for them.",
  ],
  [
    "ministère · none that answers",
    desSites([[null, "non déterminé", 3]], 3),
    "[Sites mesurés = 3] Aucun des trois sites mesurés du ministère de l’Exemple ne répond : le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.",
    "[Measured sites = 3] None of the three measured sites of the Ministère de l’Exemple answered: the DNS, the internet’s directory, gives no address for them.",
  ],
  [
    "ministère · a single operator, outside the Union",
    desSites([["Alpha", loin, 2]]),
    "[Sites mesurés = 2] [Seul exploitant = Alpha] [Siège hors de l’Union européenne = *2 sites (confirmés ou probables)] Alpha sert les deux sites mesurés du ministère de l’Exemple.",
    "[Measured sites = 2] [Only operator = Alpha] [Headquarters outside the European Union = *2 sites (confirmed or probable)] Alpha serves both measured sites of the Ministère de l’Exemple.",
  ],
  [
    "ministère · all outside the Union but the unknown and the mute",
    desSites(
      [
        ["Alpha", loin, 3],
        [null, "non déterminé", 2],
      ],
      1,
    ),
    "[Sites mesurés = 5] [Premier exploitant = Alpha (3 sites)] [Siège hors de l’Union européenne = *3 sites (confirmés ou probables)] Alpha sert trois des cinq sites mesurés du ministère de l’Exemple. Pour un site, le siège retenu n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Un site ne répond pas : le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.",
    "[Measured sites = 5] [Main operator = Alpha (3 sites)] [Headquarters outside the European Union = *3 sites (confirmed or probable)] Alpha serves three of the five measured sites of the Ministère de l’Exemple. For one site, the reference headquarters is not known: the measurements and the sources are not enough to tell. One site did not answer: the DNS, the internet’s directory, gives no address for it.",
  ],
  ["ministère · no site", desSites([]), "", ""],
  [
    "ministère · one site whose two measures disagree",
    (langue) =>
      ouvertureDesSites(
        [{ domaine: "site.example", societe: "alpha", categorie: "non déterminé", motif: null, desaccord: true }],
        [],
        new Map([["alpha", enIndex("Alpha SAS", { categorie: "France", paysRetenu: "FR" })]]),
        "Ministère de l’Exemple",
        langue,
      ),
    "[Site mesuré = @site.example] [Exploitant = Alpha SAS] [Siège retenu = non connu] Pour site.example, la mesure du jour désigne Alpha SAS. Une seconde mesure, faite pour contrôler, ne donne pas la même réponse : Sovermap ne tranche pas.",
    "[Measured site = @site.example] [Operator = Alpha SAS] [Reference headquarters = not known] For site.example, the day’s measurement points to Alpha SAS. A second measurement, made as a check, does not give the same answer: Sovermap does not choose between them.",
  ],
  [
    "ministère · one site outside the Union by its operator's own seat, its parent not found",
    (langue) =>
      ouvertureDesSites(
        [{ domaine: "site.example", societe: "alpha", categorie: loin, motif: null }],
        [],
        new Map([["alpha", enIndex("Alpha Inc.", { categorie: loin, pays: "CA" })]]),
        "Ministère de l’Exemple",
        langue,
      ),
    "[Site mesuré = @site.example] [Exploitant = Alpha Inc.] [Siège de l’exploitant = *Canada (hors d’Europe, maison mère non trouvée)] site.example, seul site mesuré du ministère de l’Exemple, est servi par Alpha Inc.",
    "[Measured site = @site.example] [Operator = Alpha Inc.] [Operator’s headquarters = *Canada (outside Europe, parent company not found)] site.example, the only measured site of the Ministère de l’Exemple, is served by Alpha Inc.",
  ],

  [
    "territoire · every place, with its share",
    duTerritoire(
      { horsUE: 106, france: 1000, nonDetermine: 6, ueHorsFrance: 400, neRepondPas: 5 },
      { nom: "Alpha SAS", sites: 312 },
    ),
    "[Sites de collectivités mesurés = 1 517] [Premier exploitant = Alpha SAS (312 sites)] [Siège hors de l’Union européenne = *106 sites (7,0 % des sites mesurés, confirmés ou probables)] Alpha SAS sert 312 des 1 517 sites de collectivités mesurés en Bretagne. Le siège retenu est en France pour 1 000 sites et dans le reste de l’Union européenne pour 400. Pour six sites, le siège retenu n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Cinq sites ne répondent pas : le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.",
    "[Local authority sites measured = 1,517] [Main operator = Alpha SAS (312 sites)] [Headquarters outside the European Union = *106 sites (7.0% of the measured sites, confirmed or probable)] Alpha SAS serves 312 of the 1,517 local authority sites measured in Brittany. The reference headquarters is in France for 1,000 sites and in the rest of the European Union for 400. For six sites, the reference headquarters is not known: the measurements and the sources are not enough to tell. Five sites did not answer: the DNS, the internet’s directory, gives no address for them.",
  ],
  [
    "territoire · no first operator in the index, and no share under twenty sites",
    duTerritoire({ horsUE: 1, france: 9 }),
    "[Sites de collectivités mesurés = 10] [Siège hors de l’Union européenne = *1 site (confirmé ou probable)] Le siège retenu est en France pour 9 sites.",
    "[Local authority sites measured = 10] [Headquarters outside the European Union = *1 site (confirmed or probable)] The reference headquarters is in France for 9 sites.",
  ],
  [
    "territoire · no first operator in the index, all outside the Union",
    duTerritoire({ horsUE: 2 }),
    "[Sites de collectivités mesurés = 2] [Siège hors de l’Union européenne = *2 sites (confirmés ou probables)] Le siège retenu est hors de l’Union européenne pour les deux.",
    "[Local authority sites measured = 2] [Headquarters outside the European Union = *2 sites (confirmed or probable)] The reference headquarters is outside the European Union for both.",
  ],
  [
    "territoire · one operator for them all",
    duTerritoire({ france: 3, horsUE: 1 }, { nom: "Alpha SAS", sites: 4 }),
    "[Sites de collectivités mesurés = 4] [Seul exploitant = Alpha SAS] [Siège hors de l’Union européenne = *1 site (confirmé ou probable)] Alpha SAS sert les quatre sites de collectivités mesurés en Bretagne. Le siège retenu est en France pour trois sites.",
    "[Local authority sites measured = 4] [Only operator = Alpha SAS] [Headquarters outside the European Union = *1 site (confirmed or probable)] Alpha SAS serves all four local authority sites measured in Brittany. The reference headquarters is in France for three sites.",
  ],
  [
    "territoire · one site: its whole sentence",
    duTerritoire({ horsUE: 1 }),
    "En Bretagne, un seul site de collectivité est mesuré. Le siège retenu est hors de l’Union européenne.",
    "In Brittany, only one local authority site is measured. The reference headquarters is outside the European Union.",
  ],
  ["territoire · no site", duTerritoire({}), "", ""],
  [
    "commune · one site, in France",
    deLaCommune("France"),
    "[Site mesuré = @ville-0.example] [Siège retenu = France]",
    "[Measured site = @ville-0.example] [Reference headquarters = France]",
  ],
  [
    "commune · one site, in Europe outside the Union",
    deLaCommune("Europe hors UE"),
    "[Site mesuré = @ville-0.example] [Siège retenu = *Hors de l’Union, en Europe]",
    "[Measured site = @ville-0.example] [Reference headquarters = *Outside the EU, in Europe]",
  ],
  [
    "commune · one site not known",
    deLaCommune("non déterminé"),
    "[Site mesuré = @ville-0.example] [Siège retenu = non connu] Le siège retenu n’est pas connu : les mesures et les sources ne suffisent pas à le dire.",
    "[Measured site = @ville-0.example] [Reference headquarters = not known] The reference headquarters is not known: the measurements and the sources are not enough to tell.",
  ],
  [
    "commune · one site that does not answer",
    deLaCommune("ne répond pas"),
    "[Site mesuré = @ville-0.example] ville-0.example ne répond pas : le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.",
    "[Measured site = @ville-0.example] ville-0.example did not answer: the DNS, the internet’s directory, gives no address for it.",
  ],
  [
    "commune · two sites in one place",
    deLaCommune("France", "France"),
    "[Sites mesurés = 2] [Siège hors de l’Union européenne = 0 site] Le siège retenu est en France pour les deux.",
    "[Measured sites = 2] [Headquarters outside the European Union = 0 sites] The reference headquarters is in France for both.",
  ],
  [
    "commune · two sites in the Union, outside France",
    deLaCommune("UE hors France", "UE hors France"),
    "[Sites mesurés = 2] [Siège hors de l’Union européenne = 0 site] Le siège retenu est dans l’Union européenne, hors de France, pour les deux.",
    "[Measured sites = 2] [Headquarters outside the European Union = 0 sites] The reference headquarters is in the European Union, outside France, for both.",
  ],
  [
    "commune · all outside the Union",
    deLaCommune(loin, loin, loin),
    "[Sites mesurés = 3] [Siège hors de l’Union européenne = *3 sites (confirmés ou probables)] Le siège retenu est hors de l’Union européenne pour tous.",
    "[Measured sites = 3] [Headquarters outside the European Union = *3 sites (confirmed or probable)] The reference headquarters is outside the European Union for all of them.",
  ],
  [
    "commune · every place",
    deLaCommune("France", "France", "UE hors France", "Europe hors UE", loin, "non déterminé", "ne répond pas"),
    "[Sites mesurés = 7] [Siège hors de l’Union européenne = *2 sites (confirmés ou probables)] Le siège retenu est en France pour deux sites et dans le reste de l’Union européenne pour un. Hors de l’Union, le siège retenu est en Europe pour un site. Pour un site, le siège retenu n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Un site ne répond pas : le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.",
    "[Measured sites = 7] [Headquarters outside the European Union = *2 sites (confirmed or probable)] The reference headquarters is in France for two sites and in the rest of the European Union for one. Outside the EU, the reference headquarters is in Europe for one site. For one site, the reference headquarters is not known: the measurements and the sources are not enough to tell. One site did not answer: the DNS, the internet’s directory, gives no address for it.",
  ],
  [
    "commune · two sites in two places",
    deLaCommune("UE hors France", "Europe hors UE"),
    "[Sites mesurés = 2] [Siège hors de l’Union européenne = *1 site (confirmé ou probable)] Le siège retenu est dans l’Union européenne, hors de France, pour un site. Hors de l’Union, le siège retenu est en Europe pour un site.",
    "[Measured sites = 2] [Headquarters outside the European Union = *1 site (confirmed or probable)] The reference headquarters is in the European Union, outside France, for one site. Outside the EU, the reference headquarters is in Europe for one site.",
  ],
  ["commune · no site", deLaCommune(), "", ""],
  [
    "commune · one site, its operator and the country of its seat",
    duSiteServi("France", [["Alpha SAS", "France"]]),
    "[Site mesuré = @ville.example] [Exploitant = Alpha SAS] [Siège retenu = France] ville.example est hébergé par Alpha SAS, dont le siège est en France.",
    "[Measured site = @ville.example] [Operator = Alpha SAS] [Reference headquarters = France] ville.example is hosted by Alpha SAS, headquartered in France.",
  ],
  [
    "commune · one site, a parent company that makes its seat",
    duSiteServi("UE hors France", [["Alpha SAS", "UE hors France"]], {
      pays: "FR",
      mere: "beta",
      maillons: [{ cle: "beta", nom: "Beta B.V.", pays: "NL" }],
    }),
    "[Site mesuré = @ville.example] [Exploitant = Alpha SAS] [Siège retenu = Pays-Bas] ville.example est hébergé par Alpha SAS (France), dont la maison mère, Beta B.V., a son siège aux Pays-Bas.",
    "[Measured site = @ville.example] [Operator = Alpha SAS] [Reference headquarters = Netherlands] ville.example is hosted by Alpha SAS (France), whose parent company, Beta B.V., is headquartered in the Netherlands.",
  ],
  [
    "commune · one site, a parent company that was not found",
    duSiteServi("non déterminé", [["Alpha SAS", "non déterminé"]]),
    "[Site mesuré = @ville.example] [Exploitant = Alpha SAS] [Siège retenu = non connu] ville.example est hébergé par Alpha SAS, dont le siège est en France. Le siège retenu n’est pas connu : la maison mère de cet exploitant n’a pas été trouvée.",
    "[Measured site = @ville.example] [Operator = Alpha SAS] [Reference headquarters = not known] ville.example is hosted by Alpha SAS, headquartered in France. The reference headquarters is not known: this operator’s parent company has not been found.",
  ],
  [
    "commune · one site outside the Union by its operator's own seat, its parent not found",
    duSiteServi(loin, [["Alpha Inc.", loin]], { mere: null, paysMere: null, paysRetenu: null }),
    "[Site mesuré = @ville.example] [Exploitant = Alpha Inc.] [Siège de l’exploitant = *États-Unis (hors d’Europe, maison mère non trouvée)] ville.example est hébergé par Alpha Inc. (États-Unis), dont la maison mère, s’il y en a une, n’a pas été trouvée.",
    "[Measured site = @ville.example] [Operator = Alpha Inc.] [Operator’s headquarters = *United States (outside Europe, parent company not found)] ville.example is hosted by Alpha Inc. (United States), whose parent company, if there is one, has not been found.",
  ],
  [
    "commune · one site, two operators, the parent of the farther one not found: the zone alone",
    duSiteServi(
      loin,
      [
        ["Alpha SAS", "France"],
        ["Beta", loin],
      ],
      { mere: null, paysMere: null, paysRetenu: null },
    ),
    "[Site mesuré = @ville.example] [Exploitant = Alpha SAS et Beta] [Siège retenu = *Hors d’Europe] ville.example est hébergé par Alpha SAS, dont le siège est en France, et Beta, dont le siège est aux États-Unis.",
    "[Measured site = @ville.example] [Operator = Alpha SAS and Beta] [Reference headquarters = *Outside Europe] ville.example is hosted by Alpha SAS, headquartered in France, and Beta, headquartered in the United States.",
  ],
  [
    "commune · one site whose two measures disagree",
    duSiteServi("non déterminé", [["Alpha SAS", "France"]], {}, true),
    "[Site mesuré = @ville.example] [Exploitant = Alpha SAS] [Siège retenu = non connu] Pour ville.example, la mesure du jour désigne Alpha SAS. Une seconde mesure, faite pour contrôler, ne donne pas la même réponse : Sovermap ne tranche pas.",
    "[Measured site = @ville.example] [Operator = Alpha SAS] [Reference headquarters = not known] For ville.example, the day’s measurement points to Alpha SAS. A second measurement, made as a check, does not give the same answer: Sovermap does not choose between them.",
  ],
  [
    "commune · one site, two operators: the country of the farther one",
    duSiteServi(loin, [
      ["Alpha SAS", "France"],
      ["Beta", loin],
    ]),
    "[Site mesuré = @ville.example] [Exploitant = Alpha SAS et Beta] [Siège retenu = *États-Unis (hors d’Europe)] ville.example est hébergé par Alpha SAS, dont le siège est en France, et Beta, dont le siège est aux États-Unis.",
    "[Measured site = @ville.example] [Operator = Alpha SAS and Beta] [Reference headquarters = *United States (outside Europe)] ville.example is hosted by Alpha SAS, headquartered in France, and Beta, headquartered in the United States.",
  ],
  [
    "commune · one site, an operator that is not known",
    duSiteServi("non déterminé", []),
    "[Site mesuré = @ville.example] [Exploitant = non trouvé] [Siège retenu = non connu] ville.example est hébergé sur un réseau dont l’exploitant n’est pas encore connu : le résultat reste non déterminé.",
    "[Measured site = @ville.example] [Operator = not found] [Reference headquarters = not known] ville.example is hosted on a network whose operator is not known yet, so the result stays undetermined.",
  ],
  [
    "commune · one site, an operator that the day's index does not name: said without it",
    duSiteServi("France", [[null, "France"]]),
    "[Site mesuré = @ville.example] [Siège retenu = France]",
    "[Measured site = @ville.example] [Reference headquarters = France]",
  ],
  [
    "démarches · every case",
    desDemarches(
      demarches(23, "France", ["alpha"]),
      demarches(5, "UE hors France", ["beta"]),
      demarches(9, loin, ["beta"]),
      demarches(1, "non déterminé", []),
      demarches(2, "non déterminé", [], "echec"),
      NON_MESUREE,
    ),
    "[Démarches de la liste = 41] [Premier exploitant = Alpha SAS (23 démarches)] [Siège hors de l’Union européenne = *9 démarches (confirmées ou probables)] Le siège retenu est en France pour 23 démarches et dans le reste de l’Union européenne pour 5. Pour une autre, ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Pour deux autres, le DNS, l’annuaire d’Internet, ne donne aucune adresse. La dernière n’est pas mesurée.",
    "[Services in the list = 41] [Main operator = Alpha SAS (23 services)] [Headquarters outside the European Union = *9 services (confirmed or probable)] The reference headquarters is in France for 23 services and in the rest of the European Union for 5. For one other, that headquarters is not known: the measurements and the sources are not enough to tell. For two others, the DNS, the internet’s directory, gives no address. The last one is not measured.",
  ],
  [
    "démarches · two come first together",
    desDemarches(demarches(3, "France", ["alpha"]), demarches(3, "France", ["beta"])),
    "[Démarches de la liste = 6] [Siège hors de l’Union européenne = 0 démarche] Le siège retenu est en France pour six démarches.",
    "[Services in the list = 6] [Headquarters outside the European Union = 0 services] The reference headquarters is in France for six services.",
  ],
  ["démarches · no list", desDemarches(), "", ""],
  [
    "démarches · none that answers",
    desDemarches(demarches(3, "non déterminé", [], "echec"), NON_MESUREE),
    "[Démarches de la liste = 4] Pour trois démarches, le DNS, l’annuaire d’Internet, ne donne aucune adresse. La dernière n’est pas mesurée.",
    "[Services in the list = 4] For three services, the DNS, the internet’s directory, gives no address. The last one is not measured.",
  ],
  [
    "démarches · the list gives no address for the last ones",
    desDemarches(demarches(3, "France", ["alpha"]), SANS_ADRESSE, SANS_ADRESSE),
    "[Démarches de la liste = 5] [Premier exploitant = Alpha SAS (3 démarches)] [Siège hors de l’Union européenne = 0 démarche] Le siège retenu est en France pour trois démarches. Les deux autres ne sont pas mesurées : la liste ne donne pas d’adresse web utilisable.",
    "[Services in the list = 5] [Main operator = Alpha SAS (3 services)] [Headquarters outside the European Union = 0 services] The reference headquarters is in France for three services. The other two are not measured: the list gives no usable web address.",
  ],
  [
    "démarches · none measured",
    desDemarches(NON_MESUREE, NON_MESUREE),
    "[Démarches de la liste = 2] Aucune n’est mesurée ce jour-là.",
    "[Services in the list = 2] None of them is measured that day.",
  ],
  [
    "sociétés · every place",
    desSocietes("France", "France", "UE hors France", "Europe hors UE", loin, "non déterminé", "non déterminé"),
    "[Exploitants de la liste = 7] [Siège retenu en France = 2] [Siège hors de l’Union européenne = *2] Tous servent des domaines d’organismes publics mesurés, pour leur site, leurs serveurs de noms ou leur courriel. Le siège retenu est dans le reste de l’Union européenne pour un d’entre eux. Pour les deux autres, la maison mère, s’il y en a une, n’a pas été trouvée.",
    "[Operators in the list = 7] [Reference headquarters in France = 2] [Headquarters outside the European Union = *2] All of them serve measured French public-sector domains, for their website, name servers or email. The reference headquarters is in the rest of the European Union for one of them. For the other two, the parent company, if there is one, has not been found.",
  ],
  [
    "sociétés · all in France",
    desSocietes("France", "France"),
    "[Exploitants de la liste = 2] [Siège retenu en France = 2] [Siège hors de l’Union européenne = 0] Tous servent des domaines d’organismes publics mesurés, pour leur site, leurs serveurs de noms ou leur courriel.",
    "[Operators in the list = 2] [Reference headquarters in France = 2] [Headquarters outside the European Union = 0] All of them serve measured French public-sector domains, for their website, name servers or email.",
  ],
  [
    "sociétés · one without a parent",
    desSocietes("France", "UE hors France", loin, "non déterminé"),
    "[Exploitants de la liste = 4] [Siège retenu en France = 1] [Siège hors de l’Union européenne = *1] Tous servent des domaines d’organismes publics mesurés, pour leur site, leurs serveurs de noms ou leur courriel. Le siège retenu est dans le reste de l’Union européenne pour un d’entre eux. Pour un autre, la maison mère, s’il y en a une, n’a pas été trouvée.",
    "[Operators in the list = 4] [Reference headquarters in France = 1] [Headquarters outside the European Union = *1] All of them serve measured French public-sector domains, for their website, name servers or email. The reference headquarters is in the rest of the European Union for one of them. For one other, the parent company, if there is one, has not been found.",
  ],
  [
    "société · a parent elsewhere in the Union",
    deLaSociete("alpha", 1200, 30),
    "[Domaines d’organismes publics servis = 1 200] [Dont domaines de l’État = 30] [Siège retenu = Pays-Bas] Alpha SAS sert 1 200 domaines d’organismes publics, dont 30 de l’État. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant.",
    "[French public-sector domains served = 1,200] [Of these, government domains = 30] [Reference headquarters = Netherlands] Alpha SAS serves 1,200 French public-sector domains, including 30 government domains. A domain counts if its website, its name servers or its email use this operator.",
  ],
  [
    "société · a parent outside the Union, the State's domains not read",
    deLaSociete("fille", 2, null),
    "[Domaines d’organismes publics servis = 2] [Siège retenu = *États-Unis (hors d’Europe)] Fille SAS sert deux domaines d’organismes publics. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant.",
    "[French public-sector domains served = 2] [Reference headquarters = *United States (outside Europe)] Fille SAS serves two French public-sector domains. A domain counts if its website, its name servers or its email use this operator.",
  ],
  [
    "société · no parent found",
    deLaSociete("seule", 2, 0),
    "[Domaines d’organismes publics servis = 2] [Dont domaines de l’État = 0] [Siège de l’exploitant = France (maison mère non trouvée)] Seule SA sert deux domaines d’organismes publics. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant. La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée : son siège retenu n’est donc pas connu.",
    "[French public-sector domains served = 2] [Of these, government domains = 0] [Operator’s headquarters = France (parent company not found)] Seule SA serves two French public-sector domains. A domain counts if its website, its name servers or its email use this operator. This operator’s parent company, if there is one, has not been found, so its reference headquarters is not known.",
  ],
  [
    "société · in Europe outside the Union, no parent found",
    deLaSociete("seule-suisse", 1, 1),
    "[Domaines d’organismes publics servis = 1] [Dont domaines de l’État = 1] [Siège de l’exploitant = *Suisse (hors de l’Union, maison mère non trouvée)] Exemple AG sert un seul domaine d’organisme public, qui relève de l’État français. La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée : le pays de son siège retenu n’est donc pas connu.",
    "[French public-sector domains served = 1] [Of these, government domains = 1] [Operator’s headquarters = *Switzerland (outside the EU, parent company not found)] Exemple AG serves a single French public-sector domain, a government one. This operator’s parent company, if there is one, has not been found, so the country of its reference headquarters is not known.",
  ],
  [
    "société · outside the Union, no parent found, one domain",
    deLaSociete("seule-loin", 1, 1),
    "[Domaines d’organismes publics servis = 1] [Dont domaines de l’État = 1] [Siège de l’exploitant = *États-Unis (hors d’Europe, maison mère non trouvée)] Ailleurs Inc. sert un seul domaine d’organisme public, qui relève de l’État français. La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée : le pays de son siège retenu n’est donc pas connu.",
    "[French public-sector domains served = 1] [Of these, government domains = 1] [Operator’s headquarters = *United States (outside Europe, parent company not found)] Ailleurs Inc. serves a single French public-sector domain, a government one. This operator’s parent company, if there is one, has not been found, so the country of its reference headquarters is not known.",
  ],
  [
    "société · a public body, never called a company",
    deLaSociete("gip", 40, 40),
    "[Domaines d’organismes publics servis = 40] [Dont domaines de l’État = 40] [Siège retenu = France] Exemple sert 40 domaines d’organismes publics, tous de l’État. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant. Cet exploitant est un groupement d’intérêt public.",
    "[French public-sector domains served = 40] [Of these, government domains = 40] [Reference headquarters = France] Exemple serves 40 French public-sector domains, all of them government domains. A domain counts if its website, its name servers or its email use this operator. This operator is a French public consortium (groupement d’intérêt public, GIP).",
  ],
  [
    "société · an association",
    deLaSociete("asso", 2, 0),
    "[Domaines d’organismes publics servis = 2] [Dont domaines de l’État = 0] [Siège retenu = Italie] Rete sert deux domaines d’organismes publics. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant. Cet exploitant est une association.",
    "[French public-sector domains served = 2] [Of these, government domains = 0] [Reference headquarters = Italy] Rete serves two French public-sector domains. A domain counts if its website, its name servers or its email use this operator. This operator is a non-profit association.",
  ],
  [
    "société · a public establishment",
    deLaSociete("cde", 2, 0),
    "[Domaines d’organismes publics servis = 2] [Dont domaines de l’État = 0] [Siège retenu = France] La Caisse des exemples sert deux domaines d’organismes publics. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant. Cet exploitant est un établissement public.",
    "[French public-sector domains served = 2] [Of these, government domains = 0] [Reference headquarters = France] The Caisse des exemples serves two French public-sector domains. A domain counts if its website, its name servers or its email use this operator. This operator is a public body.",
  ],
  [
    "société · controlled by a public body, whose nature is not its own",
    deLaSociete("controlee", 2, 0),
    "[Domaines d’organismes publics servis = 2] [Dont domaines de l’État = 0] [Siège retenu = France] Fille SA sert deux domaines d’organismes publics. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant.",
    "[French public-sector domains served = 2] [Of these, government domains = 0] [Reference headquarters = France] Fille SA serves two French public-sector domains. A domain counts if its website, its name servers or its email use this operator.",
  ],
  ["société · not in the index", deLaSociete("inconnue", 1, 0), "", ""],
  [
    "pays · the three that serve the most",
    duPays([40, 1200, 7, 6], 1254, 1),
    "[Domaines d’organismes publics servis = 1 254] [Dont domaines de l’État = 1] [Premier exploitant = Beta (1 200 domaines)] Beta sert 1 200 des 1 254 domaines d’organismes publics dont un exploitant a son siège retenu aux États-Unis. Viennent ensuite Alpha (40 domaines) et Gamma (7). Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 1,254] [Of these, government domains = 1] [Main operator = Beta (1,200 domains)] Beta serves 1,200 of the 1,254 French public-sector domains with an operator whose reference headquarters is in the United States. Next come Alpha (40 domains) and Gamma (7). These counts cover websites, name servers and email.",
  ],
  [
    "pays · as many as the last one named",
    duPays([131, 8, 1, 1, 1, 1], 143, 0),
    "[Domaines d’organismes publics servis = 143] [Dont domaines de l’État = 0] [Premier exploitant = Alpha (131 domaines)] Alpha sert 131 des 143 domaines d’organismes publics dont un exploitant a son siège retenu aux États-Unis. Vient ensuite Beta (8 domaines). Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 143] [Of these, government domains = 0] [Main operator = Alpha (131 domains)] Alpha serves 131 of the 143 French public-sector domains with an operator whose reference headquarters is in the United States. Next comes Beta (8 domains). These counts cover websites, name servers and email.",
  ],
  [
    "pays · one far ahead",
    duPays([131, 1, 1, 1, 1], 135, 0),
    "[Domaines d’organismes publics servis = 135] [Dont domaines de l’État = 0] [Premier exploitant = Alpha (131 domaines)] Alpha sert 131 des 135 domaines d’organismes publics dont un exploitant a son siège retenu aux États-Unis. Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 135] [Of these, government domains = 0] [Main operator = Alpha (131 domains)] Alpha serves 131 of the 135 French public-sector domains with an operator whose reference headquarters is in the United States. These counts cover websites, name servers and email.",
  ],
  [
    "pays · four that come first together",
    duPays([2, 2, 2, 2], 8, 0),
    "[Domaines d’organismes publics servis = 8] [Dont domaines de l’État = 0] Huit domaines d’organismes publics ont un exploitant dont le siège retenu est aux États-Unis. Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 8] [Of these, government domains = 0] Eight French public-sector domains use an operator whose reference headquarters is in the United States. These counts cover websites, name servers and email.",
  ],
  [
    "pays · three that come first together",
    duPays([2, 2, 2], 6, 0),
    "[Domaines d’organismes publics servis = 6] [Dont domaines de l’État = 0] Six domaines d’organismes publics ont un exploitant dont le siège retenu est aux États-Unis. Ces exploitants sont Alpha (2 domaines), Beta (2) et Gamma (2). Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 6] [Of these, government domains = 0] Six French public-sector domains use an operator whose reference headquarters is in the United States. These operators are Alpha (2 domains), Beta (2) and Gamma (2). These counts cover websites, name servers and email.",
  ],
  [
    "pays · two, whose numbers count a domain twice",
    duPays([40, 1200], 1230, 0),
    "[Domaines d’organismes publics servis = 1 230] [Dont domaines de l’État = 0] [Premier exploitant = Beta (1 200 domaines)] Beta sert 1 200 des 1 230 domaines d’organismes publics dont un exploitant a son siège retenu aux États-Unis. L’autre est Alpha (40 domaines). Ces comptes réunissent les sites, les serveurs de noms et le courriel. Un domaine peut passer par plusieurs exploitants.",
    "[French public-sector domains served = 1,230] [Of these, government domains = 0] [Main operator = Beta (1,200 domains)] Beta serves 1,200 of the 1,230 French public-sector domains with an operator whose reference headquarters is in the United States. The other is Alpha (40 domains). These counts cover websites, name servers and email. One domain can use several operators.",
  ],
  [
    "pays · two come first together",
    duPays([4, 4, 1], 9, 0),
    "[Domaines d’organismes publics servis = 9] [Dont domaines de l’État = 0] [Premiers exploitants à égalité = Alpha et Beta (4 domaines chacun)] Alpha et Beta servent chacun quatre des neuf domaines d’organismes publics dont un exploitant a son siège retenu aux États-Unis. L’autre est Gamma (1 domaine). Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 9] [Of these, government domains = 0] [Main operators, tied = Alpha and Beta (4 domains each)] Alpha and Beta each serve four of the nine French public-sector domains with an operator whose reference headquarters is in the United States. The other is Gamma (1 domain). These counts cover websites, name servers and email.",
  ],
  [
    "pays · two alone",
    duPays([4, 4], 8, 0),
    "[Domaines d’organismes publics servis = 8] [Dont domaines de l’État = 0] [Deux exploitants à égalité = Alpha et Beta (4 domaines chacun)] Alpha et Beta servent chacun quatre des huit domaines d’organismes publics dont un exploitant a son siège retenu aux États-Unis. Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    "[French public-sector domains served = 8] [Of these, government domains = 0] [Two operators, tied = Alpha and Beta (4 domains each)] Alpha and Beta each serve four of the eight French public-sector domains with an operator whose reference headquarters is in the United States. These counts cover websites, name servers and email.",
  ],
  [
    "pays · one operator",
    duPays([40], 40, 0),
    "[Domaines d’organismes publics servis = 40] [Dont domaines de l’État = 0] [Seul exploitant = Alpha] Alpha, seul exploitant dont le siège retenu est aux États-Unis, sert 40 domaines d’organismes publics. Un domaine compte dès que son site, ses serveurs de noms ou son courriel passent par cet exploitant.",
    "[French public-sector domains served = 40] [Of these, government domains = 0] [Only operator = Alpha] Alpha, the only operator whose reference headquarters is in the United States, serves 40 French public-sector domains. A domain counts if its website, its name servers or its email use this operator.",
  ],
  [
    "pays · one domain",
    duPays([1], 1, 1),
    "[Domaines d’organismes publics servis = 1] [Dont domaines de l’État = 1] [Seul exploitant = Alpha] Alpha, seul exploitant dont le siège retenu est aux États-Unis, sert un seul domaine d’organisme public.",
    "[French public-sector domains served = 1] [Of these, government domains = 1] [Only operator = Alpha] Alpha, the only operator whose reference headquarters is in the United States, serves a single French public-sector domain.",
  ],
  [
    "pays · no domain",
    duPays([], 0, 0),
    "Aucun domaine mesuré ne passe par un exploitant dont le siège retenu est aux États-Unis.",
    "No measured domain uses an operator whose reference headquarters is in the United States.",
  ],
  ["pays · not a place we know", duPays([1], 1, 1, "ZZ"), "", ""],
  [
    "qualité · the whole list",
    deLaQualite(101986, 100, 1.69),
    "[Noms interrogés, sous-domaines compris = 101 986] [Noms en échec = 1,69 %] Le 22 décembre 2026, Sovermap a interrogé toute sa liste. Voici comment cette collecte a été contrôlée, et l’âge de chacune de ses sources.",
    "[Names queried, subdomains included = 101,986] [Failed names = 1.69%] On 22 December 2026, Sovermap queried its whole list. Here is how this collection was checked, and the age of each of its sources.",
  ],
  [
    "qualité · a part of the list, the failures not known",
    deLaQualite(101986, 99.87, null),
    "[Noms interrogés, sous-domaines compris = 101 986] Le 22 décembre 2026, Sovermap a interrogé 99,87 % de sa liste. Voici comment cette collecte a été contrôlée, et l’âge de chacune de ses sources.",
    "[Names queried, subdomains included = 101,986] On 22 December 2026, Sovermap queried 99.87% of its list. Here is how this collection was checked, and the age of each of its sources.",
  ],
  [
    "qualité · nothing in the state",
    deLaQualite(null, null, null),
    "Voici comment cette collecte a été contrôlée, et l’âge de chacune de ses sources.",
    "Here is how this collection was checked, and the age of each of its sources.",
  ],
];

describe("the opening of a page of data", () => {
  it.each(CAS)("%s", (_, ouverture, fr, en) => {
    expect(dit(ouverture("fr"))).toBe(fr);
    expect(dit(ouverture("en"))).toBe(en);
  });

  /** The figures of a text as a reader sees them: « 1 254 », « 9,5 ». */
  const chiffres = (texte: string): string[] => lisible(texte).match(/\d+(?:[ ,.]\d{3})*(?:[.,]\d+)?/g) ?? [];

  it("writes no figure of its cells again after its first sentence, unless another fact has the same", () => {
    // 1 000 domains served and 1 000 sites in France are two facts: the figures here are all different.
    const distincts: readonly ((langue: Langue) => Ouverture)[] = [
      desSites(
        [
          ["Alpha", "France", 50],
          ["Delta", "France", 11],
          ["Beta", "UE hors France", 20],
          ["Gamma", loin, 13],
          [null, "non déterminé", 31],
        ],
        14,
      ),
      duTerritoire(
        { horsUE: 106, france: 1000, nonDetermine: 16, ueHorsFrance: 400, neRepondPas: 15 },
        { nom: "A", sites: 312 },
      ),
      desDemarches(
        demarches(23, "France", ["alpha"]),
        demarches(14, "France", ["beta"]),
        demarches(19, loin, ["beta"]),
      ),
      duPays([40, 1200, 17, 16], 1254, 11),
      deLaSociete("alpha", 1200, 30),
      deLaQualite(101986, 99.87, 1.69),
    ];
    for (const ouverture of distincts)
      for (const langue of LANGUES) {
        const { cases, phrases } = ouverture(langue);
        const enCase = new Set(cases.flatMap((c) => chiffres(`${c.valeur} | ${c.precision ?? ""}`)));
        expect(enCase.size).toBeGreaterThan(1);
        // The first sentence is the answer, whole: it says the cells again on purpose, in few figures.
        const [debut = "", ...suite] = phrases;
        expect(chiffres(suite.join(" ")).filter((n) => enCase.has(n))).toEqual([]);
        expect(chiffres(debut).filter((n) => enCase.has(n)).length).toBeLessThanOrEqual(2);
      }
  });

  it("gives the figures that the page's description gives to the engines", () => {
    const m = ministere([
      ["Alpha", "France", 50],
      ["Beta", "UE hors France", 20],
      ["Gamma", loin, 13],
    ]);
    const r = repartition({ horsUE: 106, france: 1000, ueHorsFrance: 400 });
    const alpha = { nom: "Alpha SAS", sites: 312 };
    for (const langue of LANGUES) {
      const lieu = langue === "fr" ? "en Bretagne" : "in Brittany";
      const paires: readonly (readonly [Ouverture, string, number])[] = [
        [
          ouvertureDesSites(m.domaines, m.groupes, m.societes, "Ministère de l’Exemple", langue),
          descriptionDuMinistere("Ministère de l’Exemple", m.domaines, m.groupes, langue),
          2,
        ],
        [ouvertureDuTerritoire(lieu, r, langue, alpha), descriptionDuTerritoire("Bretagne", r, langue), 2],
        [
          ouvertureDeLaSociete("alpha", SOCIETES, { domaines: 1200, etat: 30 }, langue),
          descriptionDeLaSociete("alpha", SOCIETES, { domaines: 1200, etat: 30 }, langue),
          2,
        ],
        [
          duPays([40, 1200, 17], 1254, 11)(langue),
          descriptionDuPays("US", { domaines: 1254, domainesEtat: 11 }, exploitants([40, 1200, 17]), langue),
          2,
        ],
      ];
      for (const [{ cases }, description, communs] of paires) {
        const dits = new Set(chiffres(description));
        const enCase = cases.flatMap((c) => chiffres(`${c.valeur} | ${c.precision ?? ""}`));
        expect(enCase.filter((n) => dits.has(n)).length, `${description} | ${enCase}`).toBeGreaterThanOrEqual(communs);
      }
    }
  });

  it("counts a commune's sites whatever their order in the file, and loses none", () => {
    const sites = [
      "ne répond pas",
      loin,
      "France",
      "non déterminé",
      "UE hors France",
      "France",
      "Europe hors UE",
    ] as const;
    const attendu = CAS.find(([nom]) => nom === "commune · every place");
    expect(dit(deLaCommune(...sites)("fr"))).toBe(attendu?.[2]);
    expect(dit(deLaCommune(...sites.toReversed())("fr"))).toBe(attendu?.[2]);
  });

  it("is made of whole sentences of thirty words at most, well typed, in every case and every place", () => {
    const total = { horsUE: 156, france: 1000, ueHorsFrance: 40, nonDetermine: 38, neRepondPas: 5 };
    for (const langue of LANGUES) {
      const lieux = [
        ...lieuxDuCog("regions", "reg").map((x) => dansLeTerritoire("region", x, langue)),
        ...lieuxDuCog("departements", "dep").map((x) => dansLeTerritoire("departement", x, langue)),
      ];
      expect(lieux).toHaveLength(119);
      const phrases = [
        ...CAS.flatMap(([, ouverture]) => ouverture(langue).phrases),
        ...lieux.flatMap((ou) =>
          [repartition(total), repartition({ horsUE: 1 })].flatMap(
            (r) => ouvertureDuTerritoire(ou, r, langue, null).phrases,
          ),
        ),
        ...PAYS_DES_SIEGES.flatMap((pays) => [
          ...duPays([], 0, 0, pays)(langue).phrases,
          ...duPays([12_345, 1_234, 1_233], 12_345, 1_234, pays)(langue).phrases,
        ]),
      ];
      for (const phrase of phrases) {
        expect(phrase).toMatch(/[^.]\.$/);
        expect(mots(phrase), phrase).toBeLessThanOrEqual(30);
        if (langue === "fr") expect(phrase).not.toMatch(/ [:?!;]/);
      }
    }
  });

  it("puts a value in blue only with its words beside it", () => {
    for (const [nom, ouverture] of CAS)
      for (const langue of LANGUES)
        for (const { mot, valeur, precision, horsUE } of ouverture(langue).cases)
          if (horsUE === true)
            expect(`${mot} ${valeur} ${precision ?? ""}`, nom).toMatch(
              /hors de l’Union|hors UE|hors d’Europe|outside (?:the European Union|the EU|Europe)/i,
            );
  });
});

describe("the cartouche", () => {
  it("is a list of names and values, one row to each fact, in the order of reading", () => {
    const { cases } = desSites([
      ["Alpha", "France", 5],
      ["Gamma", loin, 1],
    ])("fr");
    const html = lisible(renderToStaticMarkup(createElement(Cartouche, { cases })));
    expect(html).toMatch(/^<dl class="cartouche" style="--cases:3">/);
    expect(html.match(/<div class="case"><dt>[^<]+<\/dt><dd><b class="case-[a-z]+(?: hors-ue)?">/g)).toHaveLength(3);
    expect(html.match(/ hors-ue"/g)).toHaveLength(1);
    expect(html).toContain("<dt>Premier exploitant</dt>");
  });

  it("is absent without a fact", () => {
    expect(renderToStaticMarkup(createElement(Cartouche, { cases: [] }))).toBe("");
  });
});

it("counts each operator of the list once, the ones outside the Union whose parent is not found included", () => {
  const { cases, phrases } = ouvertureDesSocietes(SOCIETES, "fr");
  const dites = cases.map(({ valeur }) => Number(valeur));
  const [toutes = 0, enFrance = 0, horsUE = 0] = dites;
  const ailleurs = [...SOCIETES.values()].filter(({ categorie }) => categorie === "UE hors France").length;
  const inconnues = [...SOCIETES.values()].filter(
    ({ categorie, pays }) => categorie === "non déterminé" && pays === "FR",
  ).length;
  expect(toutes).toBe(SOCIETES.size);
  expect(enFrance + ailleurs + horsUE + inconnues).toBe(toutes);
  expect(inconnues).toBe(1);
  expect(lisible(phrases.join(" "))).toContain("Pour un autre, la maison mère");
});
