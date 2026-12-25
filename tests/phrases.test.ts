// The first sentences of the pages (lib/donnees/phrases.ts, lib/i18n/reponses.ts): each case that the day's data hold, in
// both languages, on made-up names (RFC 2606). They never say more than what is known: a parent that was not found, two
// measurements that disagree, a single source; and they count right, from none to all. The sites of a ministry have their
// own tests (tests/serveurs-ministere.test.ts).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Changement } from "@/lib/donnees/journal";
import type { DomaineServi } from "@/lib/donnees/ministeres";
import {
  descriptionDuTerritoire,
  phraseDuDernierChangement,
  phraseDuDernierMouvement,
  phrasesDeLaCommune,
  phrasesDeLaQualite,
  phrasesDeLaSociete,
  phrasesDesDemarches,
  phrasesDesSitesDeLEtat,
  phrasesDesSocietes,
  phrasesDuPays,
  phrasesDuSite,
  phrasesDuTerritoire,
  type PremierDuTerritoire,
  type Site,
  sommeDesRepartitions,
} from "@/lib/donnees/phrases";
import type { ExploitantVu, IndexSocietes, MereVue, SocieteIndex, SocieteVue } from "@/lib/donnees/radiographie";
import type { Repartition } from "@/lib/donnees/territoires";
import { LANGUES, type Langue } from "@/lib/i18n/langue";
import { dansLeTerritoire } from "@/lib/i18n/lieux";

const lisible = (phrases: readonly string[] | string) =>
  (typeof phrases === "string" ? phrases : phrases.join(" ")).replaceAll(/[\u00a0\u202f]/g, " ");

type Mere = Exclude<MereVue, "sommet" | null>;
const societe = (nom: string, pays = "FR", mere: MereVue = "sommet"): SocieteVue => ({
  cle: nom.toLowerCase().replaceAll(/[^a-z]/g, "-"),
  nom,
  pays,
  paysRetenu: pays,
  mere,
  nature: null,
  categorie: "France",
  maillons: [],
  mereCherchee: null,
});
const mere = (nom: string, pays: string, nature: Mere["nature"] = null): Mere => ({
  cle: "mere",
  nom,
  pays,
  page: false,
  nature,
});
type Web = NonNullable<Site["web"]>;
type Niveau = ExploitantVu["niveau"];
/** The role, the company, how well its whole chain is proven, and how well its own identity is. */
type Servant = readonly [ExploitantVu["role"], SocieteVue | null, Niveau?, Niveau?];
/** A site inside the Union and its operators: who they are has two sources, what stands above them one, unless said. */
const site = (
  exploitants: readonly Servant[],
  plus: Partial<Pick<Web, "etat" | "niveau" | "raison" | "horsUE" | "controle">> = {},
): Site =>
  ({
    domaine: "exemple.fr",
    nomWeb: "www.exemple.fr",
    web: {
      etat: "ok",
      niveau: "probable",
      raison: null,
      horsUE: false,
      controle: { resolveur: "Quad9", accord: true },
      exploitants: exploitants.map(([role, s, niveau = "probable", niveauSociete = "confirmé"]) => ({
        role,
        societe: s,
        preuve: null,
        niveau,
        niveauSociete,
      })),
      ...plus,
    },
  }) as unknown as Site;
const HEBERGE = "hébergé par" as const;
const DIFFUSE = "diffusé par" as const;
const alpha = societe("Alpha SAS");
const SANS_MERE = { raison: "mere-non-trouvee", niveau: "non déterminé", horsUE: null } as const;

describe("the first sentences of a site", () => {
  const cas: readonly [string, Site, string, string][] = [
    [
      "a parent elsewhere, that one source gives",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta B.V.", "NL"))]]),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Sa maison mère est Beta B.V., dont le siège est aux Pays-Bas. Résultat probable : une seule source donne cette maison mère ou son siège.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. Its parent company is Beta B.V., headquartered in the Netherlands. Probable: only one source gives this parent company or its headquarters.",
    ],
    [
      "a parent in the same country, which is said once, and two sources at every step",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta SA", "FR")), "confirmé"]], { niveau: "confirmé" }),
      "exemple.fr est hébergé par Alpha SAS. Cet exploitant et sa maison mère, Beta SA, ont leur siège en France. Résultat confirmé : deux sources indépendantes donnent chaque fait.",
      "exemple.fr is hosted by Alpha SAS. This operator and its parent company, Beta SA, are both headquartered in France. Confirmed: two independent sources give each fact.",
    ],
    [
      "a site confirmed by its operator's own headquarters, while the link with the parent has one source",
      site([[HEBERGE, societe("Gamma Inc.", "US", mere("Delta Inc.", "US"))]], { niveau: "confirmé", horsUE: true }),
      "exemple.fr est hébergé par Gamma Inc. Cet exploitant et sa maison mère, Delta Inc., ont leur siège aux États-Unis. Résultat confirmé : deux sources indépendantes donnent l’exploitant et son siège. Cela suffit : ce siège est déjà hors de l’Union européenne. Une seule source donne la maison mère.",
      "exemple.fr is hosted by Gamma Inc. This operator and its parent company, Delta Inc., are both headquartered in the United States. Confirmed: two independent sources give the operator and its headquarters. That is enough: this headquarters is already outside the European Union. Only one source gives the parent company.",
    ],
    [
      "nobody above the operator",
      site([[HEBERGE, alpha]]),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Cet exploitant n’a pas de maison mère. Résultat probable : une seule source le dit.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. This operator has no parent company. Probable: only one source says so.",
    ],
    [
      "an operator whose own identity has one source: that is the weakest fact",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta B.V.", "NL")), "probable", "probable"]]),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Sa maison mère est Beta B.V., dont le siège est aux Pays-Bas. Résultat probable : une seule source donne l’exploitant ou son siège.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. Its parent company is Beta B.V., headquartered in the Netherlands. Probable: only one source gives the operator or its headquarters.",
    ],
    [
      "a day without its second measurement: nothing is then better than probable",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta B.V.", "NL"))]], { controle: null }),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Sa maison mère est Beta B.V., dont le siège est aux Pays-Bas. Résultat probable : la seconde mesure, faite pour contrôler, manque ce jour-là.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. Its parent company is Beta B.V., headquartered in the Netherlands. Probable: the second measurement, made as a check, is missing that day.",
    ],
    [
      "a public body, told by its nature, whose words already say that it is French",
      site([
        [
          HEBERGE,
          { ...societe("Direction interministérielle du numérique (DINUM)"), nature: "administration" as const },
        ],
      ]),
      "exemple.fr est hébergé par la Direction interministérielle du numérique (DINUM), une administration de l’État. Résultat probable : une seule source dit ce qu’est cet organisme.",
      "exemple.fr is hosted by the Direction interministérielle du numérique (DINUM), a French government body. Probable: only one source says what this body is.",
    ],
    [
      "a foundation, told by its nature and its country",
      site([[HEBERGE, { ...societe("Alpha Foundation (fondation)", "CH"), nature: "fondation" as const }]], {
        horsUE: true,
      }),
      "exemple.fr est hébergé par Alpha Foundation, une fondation dont le siège est en Suisse. Résultat probable : une seule source dit ce qu’est cet organisme.",
      "exemple.fr is hosted by Alpha Foundation, a foundation headquartered in Switzerland. Probable: only one source says what this body is.",
    ],
    [
      "a company that a public body controls: never a « parent company »",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Caisse des exemples", "FR", "etablissement"))]]),
      "exemple.fr est hébergé par Alpha SAS. Cet exploitant est contrôlé par la Caisse des exemples, un établissement public. Tous deux ont leur siège en France. Résultat probable : une seule source dit qui contrôle cet exploitant.",
      "exemple.fr is hosted by Alpha SAS. This operator is controlled by the Caisse des exemples, a public body. Both are headquartered in France. Probable: only one source says who controls this operator.",
    ],
    [
      "a company that a foundation of another country controls",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Alpha Foundation (fondation)", "CH", "fondation"))]]),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Cet exploitant est contrôlé par Alpha Foundation, une fondation dont le siège est en Suisse. Résultat probable : une seule source dit qui contrôle cet exploitant.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. This operator is controlled by Alpha Foundation, a foundation headquartered in Switzerland. Probable: only one source says who controls this operator.",
    ],
    [
      "a parent that was not found: no level is said of a chain that is not whole",
      site([[HEBERGE, societe("Alpha SAS", "FR", null)]], SANS_MERE),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée : le résultat reste non déterminé.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. This operator’s parent company, if there is one, has not been found, so the result stays undetermined.",
    ],
    [
      "a parent that was not found, and headquarters outside the Union that are enough, on two sources",
      site([[HEBERGE, societe("Gamma Ltd", "GB", null)]], {
        raison: "mere-non-trouvee",
        niveau: "confirmé",
        horsUE: true,
      }),
      "exemple.fr est hébergé par Gamma Ltd, dont le siège est au Royaume-Uni. La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée. Cela ne change rien au résultat : son propre siège est déjà hors de l’Union européenne. Résultat confirmé : deux sources indépendantes donnent l’exploitant et son siège.",
      "exemple.fr is hosted by Gamma Ltd, headquartered in the United Kingdom. This operator’s parent company, if there is one, has not been found. That does not change the result: its own headquarters is already outside the European Union. Confirmed: two independent sources give the operator and its headquarters.",
    ],
    [
      "the same on one source",
      site([[HEBERGE, societe("Gamma Ltd", "GB", null), "non déterminé", "probable"]], {
        raison: "mere-non-trouvee",
        horsUE: true,
      }),
      "exemple.fr est hébergé par Gamma Ltd, dont le siège est au Royaume-Uni. La maison mère de cet exploitant, s’il y en a une, n’a pas été trouvée. Cela ne change rien au résultat : son propre siège est déjà hors de l’Union européenne. Résultat probable : une seule source donne l’exploitant ou son siège.",
      "exemple.fr is hosted by Gamma Ltd, headquartered in the United Kingdom. This operator’s parent company, if there is one, has not been found. That does not change the result: its own headquarters is already outside the European Union. Probable: only one source gives the operator or its headquarters.",
    ],
    [
      "a delivery network, and nothing seen behind it: the operator is then named again",
      site([[DIFFUSE, societe("Gamma Inc.", "US"), "confirmé"]], { niveau: "confirmé", horsUE: true }),
      "exemple.fr est diffusé par Gamma Inc., dont le siège est aux États-Unis. Ce réseau de diffusion (CDN) se place devant l’hébergeur d’origine, qui n’est pas visible. Gamma Inc. n’a pas de maison mère. Résultat confirmé : deux sources indépendantes donnent chaque fait.",
      "exemple.fr is delivered by Gamma Inc., headquartered in the United States. This content delivery network (CDN) stands in front of the original host, which cannot be seen. Gamma Inc. has no parent company. Confirmed: two independent sources give each fact.",
    ],
    [
      "two operators of one country, nobody above them",
      site([
        [HEBERGE, alpha],
        [HEBERGE, societe("Beta SA")],
      ]),
      "exemple.fr est hébergé par Alpha SAS et Beta SA, qui ont leur siège en France. Résultat probable : au moins un de ces faits n’a qu’une source.",
      "exemple.fr is hosted by Alpha SAS and Beta SA, both headquartered in France. Probable: at least one of these facts has only one source.",
    ],
    [
      "one that delivers, one that hosts, each with its country, one of them owned",
      site([
        [DIFFUSE, societe("Gamma Inc.", "US")],
        [HEBERGE, societe("Alpha SAS", "FR", mere("Beta B.V.", "NL"))],
      ]),
      "exemple.fr est diffusé par Gamma Inc., dont le siège est aux États-Unis, et hébergé par Alpha SAS, dont le siège est en France. La maison mère de chacun, quand il y en a une, est donnée plus bas. Résultat probable : au moins un de ces faits n’a qu’une source.",
      "exemple.fr is delivered by Gamma Inc., headquartered in the United States, and hosted by Alpha SAS, headquartered in France. The parent company of each, when there is one, is given below. Probable: at least one of these facts has only one source.",
    ],
    [
      "several operators, one of which is enough to confirm the result",
      site(
        [
          [HEBERGE, societe("Gamma Inc.", "US"), "confirmé"],
          [HEBERGE, alpha],
        ],
        { niveau: "confirmé", horsUE: true },
      ),
      "exemple.fr est hébergé par Gamma Inc., dont le siège est aux États-Unis, et Alpha SAS, dont le siège est en France. Résultat confirmé : au moins un de ces exploitants, ou sa maison mère, a son siège hors de l’Union européenne, d’après deux sources indépendantes.",
      "exemple.fr is hosted by Gamma Inc., headquartered in the United States, and Alpha SAS, headquartered in France. Confirmed: at least one of these operators, or its parent company, is headquartered outside the European Union, according to two independent sources.",
    ],
    [
      "several operators, one of them without a known parent",
      site(
        [
          [HEBERGE, alpha],
          [HEBERGE, societe("Beta SA", "FR", null)],
        ],
        SANS_MERE,
      ),
      "exemple.fr est hébergé par Alpha SAS et Beta SA, qui ont leur siège en France. Pour Beta SA, la maison mère, s’il y en a une, n’a pas été trouvée : le résultat reste non déterminé.",
      "exemple.fr is hosted by Alpha SAS and Beta SA, both headquartered in France. For Beta SA, the parent company, if there is one, has not been found, so the result stays undetermined.",
    ],
    [
      "a network of no known company",
      site([[HEBERGE, null]], { raison: "exploitant-inconnu", niveau: "non déterminé", horsUE: null }),
      "exemple.fr est hébergé sur un réseau dont l’exploitant n’est pas encore connu : le résultat reste non déterminé.",
      "exemple.fr is hosted on a network whose operator is not known yet, so the result stays undetermined.",
    ],
    [
      "a known operator and another network of no known company",
      site(
        [
          [HEBERGE, alpha],
          [HEBERGE, null],
        ],
        { raison: "exploitant-inconnu", niveau: "non déterminé", horsUE: null },
      ),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Cet exploitant n’a pas de maison mère. Le site passe aussi par un réseau dont l’exploitant n’est pas encore connu : le résultat reste non déterminé.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. This operator has no parent company. The site also uses a network whose operator is not known yet, so the result stays undetermined.",
    ],
    [
      "two measurements that disagree: nothing is said above the operator, which is not settled",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta B.V.", "NL"))]], {
        raison: "desaccord",
        niveau: "non déterminé",
        controle: { resolveur: "Quad9", accord: false },
      }),
      "Pour exemple.fr, la mesure du jour désigne Alpha SAS. Une seconde mesure, faite pour contrôler, ne donne pas la même réponse : Sovermap ne tranche pas.",
      "For exemple.fr, the day’s measurement points to Alpha SAS. A second measurement, made as a check, does not give the same answer: Sovermap does not choose between them.",
    ],
    [
      "a fact that has too few sources",
      site([[HEBERGE, alpha]], { raison: "sources-insuffisantes", niveau: "non déterminé" }),
      "exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Cet exploitant n’a pas de maison mère. L’un de ces faits n’a pas assez de sources : le résultat reste non déterminé.",
      "exemple.fr is hosted by Alpha SAS, headquartered in France. This operator has no parent company. One of these facts does not have enough sources, so the result stays undetermined.",
    ],
    [
      "addresses that did not all answer",
      site([], { raison: "adresse-incomplete", niveau: "non déterminé", horsUE: null }),
      "Une partie des adresses du site exemple.fr n’a pas répondu le jour de la mesure : Sovermap ne conclut pas.",
      "Some addresses of exemple.fr did not answer on the day of the measurement: Sovermap draws no conclusion.",
    ],
    [
      "an address that the day's tables link to no network",
      site([], { raison: "sans-adresse", niveau: "non déterminé", horsUE: null }),
      "On ne sait pas qui héberge www.exemple.fr : ce nom a une adresse, mais les listes de réseaux du jour ne disent pas à qui elle appartient.",
      "It is not known who hosts www.exemple.fr: the name has an address, but the day’s network lists do not say whose it is.",
    ],
    [
      "a name that does not exist",
      site([], { etat: "nxdomain" }),
      "Le nom www.exemple.fr n’existe pas dans le DNS, l’annuaire d’Internet : il ne mène à aucun hébergeur.",
      "The name www.exemple.fr does not exist in the DNS, the internet’s directory, so it leads to no host.",
    ],
    [
      "a name without an address",
      site([], { etat: "nodata" }),
      "Le nom www.exemple.fr existe dans le DNS, l’annuaire d’Internet, mais sans adresse : il ne mène à aucun hébergeur.",
      "The name www.exemple.fr exists in the DNS, the internet’s directory, but without an address, so it leads to no host.",
    ],
    [
      "a name that did not answer",
      site([], { etat: "echec" }),
      "Le DNS n’a pas répondu pour www.exemple.fr le jour de la mesure : on ne sait pas qui héberge ce site.",
      "The DNS did not answer for www.exemple.fr on the day of the measurement, so it is not known who hosts this site.",
    ],
    [
      "no measurement published",
      { domaine: "exemple.fr", nomWeb: "exemple.fr", web: null },
      "La mesure du site exemple.fr n’est pas publiée pour ce jour.",
      "The measurement of exemple.fr is not published for that day.",
    ],
  ];
  it.each(cas)("say %s", (_, s, francais, anglais) => {
    expect(lisible(phrasesDuSite(s, "fr"))).toBe(francais);
    expect(lisible(phrasesDuSite(s, "en"))).toBe(anglais);
  });

  it("never say that each fact has two sources when one operator's chain has one", () => {
    for (const s of [societe("Gamma Inc.", "US", mere("Delta Inc.", "US")), societe("Gamma Ltd", "GB", null)])
      for (const langue of LANGUES)
        expect(lisible(phrasesDuSite(site([[HEBERGE, s]], { niveau: "confirmé", horsUE: true }), langue))).not.toMatch(
          /chaque fait|each fact/,
        );
  });
});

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

describe("the first sentences of a company", () => {
  const CDE = "Établissement public de l’État.";
  const societes: IndexSocietes = new Map([
    ["alpha", enIndex("Alpha SAS", { mere: "beta", paysMere: "NL", categorie: "UE hors France" })],
    ["beta", enIndex("Beta B.V.", { pays: "NL", mere: "beta", paysMere: "NL", categorie: "UE hors France" })],
    ["voisine", enIndex("Voisine SA", { mere: "groupe", paysMere: "FR", categorie: "France" })],
    ["groupe", enIndex("Groupe SA", { mere: "groupe", paysMere: "FR", categorie: "France" })],
    ["seule", enIndex("Seule SA")],
    ["fille", enIndex("Fille SA", { mere: "cde", paysMere: "FR", categorie: "France", controle: CDE })],
    ["cde", enIndex("Caisse des exemples", { mere: "cde", paysMere: "FR", categorie: "France", controle: CDE })],
    [
      "asso",
      enIndex("Rete (association)", {
        pays: "IT",
        mere: "asso",
        paysMere: "IT",
        categorie: "UE hors France",
        controle: "Association sans but lucratif.",
      }),
    ],
    [
      "gip",
      enIndex("RENATER (groupement d’intérêt public)", {
        mere: "gip",
        paysMere: "FR",
        categorie: "France",
        controle: "Groupement d’intérêt public.",
      }),
    ],
  ]);
  const dit = (cle: string, domaines: number, etat: number | null, langue: Langue) =>
    lisible(phrasesDeLaSociete(cle, societes, { domaines, etat }, langue));

  const COUCHES = "Ce compte réunit les sites, les serveurs de noms et le courriel.";
  it("say what it serves, where it is, who owns it", () => {
    expect(dit("alpha", 1200, 30, "fr")).toBe(
      `Alpha SAS sert 1 200 domaines d’organismes publics, dont 30 de l’État. ${COUCHES} Le siège de cet exploitant est en France. Celui de sa maison mère, Beta B.V., est aux Pays-Bas.`,
    );
    expect(dit("alpha", 1200, 30, "en")).toBe(
      "Alpha SAS serves 1,200 French public-sector domains, including 30 government domains. This count covers websites, name servers and email. This operator is headquartered in France. Its parent company, Beta B.V., is headquartered in the Netherlands.",
    );
    expect(dit("beta", 3, 0, "fr")).toBe(
      `Beta B.V. sert trois domaines d’organismes publics. ${COUCHES} Cet exploitant, dont le siège est aux Pays-Bas, n’a pas de maison mère.`,
    );
    expect(dit("beta", 3, 0, "en")).toMatch(
      /This operator is headquartered in the Netherlands and has no parent company\.$/,
    );
  });

  it("say one country once, and a parent that was not found as such", () => {
    expect(dit("voisine", 2, 0, "fr")).toBe(
      `Voisine SA sert deux domaines d’organismes publics. ${COUCHES} Cet exploitant et sa maison mère, Groupe SA, ont leur siège en France.`,
    );
    expect(dit("voisine", 2, 0, "en")).toMatch(
      /This operator and its parent company, Groupe SA, are both headquartered in France\.$/,
    );
    expect(dit("seule", 2, 0, "fr")).toBe(
      `Seule SA sert deux domaines d’organismes publics. ${COUCHES} Le siège de cet exploitant est en France. Sa maison mère, s’il y en a une, n’a pas été trouvée : il n’est donc compté dans aucun pays.`,
    );
    expect(dit("seule", 2, 0, "en")).toMatch(
      /Its parent company, if there is one, has not been found, so this operator is counted under no country\.$/,
    );
  });

  it("say what a public body is, its nature out of its name, with its country", () => {
    expect(dit("gip", 40, 40, "fr")).toBe(
      `RENATER sert 40 domaines d’organismes publics, tous de l’État. ${COUCHES} Cet exploitant est un groupement d’intérêt public dont le siège est en France.`,
    );
    expect(dit("gip", 40, 40, "en")).toBe(
      "RENATER serves 40 French public-sector domains, all of them government domains. This count covers websites, name servers and email. This operator is a French public consortium (groupement d’intérêt public, GIP) headquartered in France.",
    );
    expect(dit("asso", 2, 0, "fr")).toMatch(
      /^Rete sert deux domaines .+ Cet exploitant est une association dont le siège est en Italie\.$/,
    );
    expect(dit("asso", 2, 0, "en")).toMatch(/This operator is a non-profit association headquartered in Italy\.$/);
  });

  it("say that a public body controls a company: it is no « parent company », and its nature is not the company's", () => {
    expect(dit("fille", 2, 0, "fr")).toMatch(
      / Cet exploitant est contrôlé par la Caisse des exemples, un établissement public\. Tous deux ont leur siège en France\.$/,
    );
    expect(dit("fille", 2, 0, "en")).toMatch(
      / This operator is controlled by the Caisse des exemples, a public body\. Both are headquartered in France\.$/,
    );
    expect(dit("cde", 2, 0, "fr")).toMatch(
      / Cet exploitant est un établissement public dont le siège est en France\.$/,
    );
  });

  it("count the State's domains right, from none to all, and leave them out when they were not read", () => {
    const debut = (domaines: number, etat: number | null, langue: Langue) =>
      phrasesDeLaSociete("seule", societes, { domaines, etat }, langue)
        .slice(0, 1)
        .map((x) => lisible(x))
        .join("");
    expect(debut(1, 1, "fr")).toBe("Seule SA sert un seul domaine d’organisme public, qui relève de l’État français.");
    expect(debut(1, 0, "fr")).toBe("Seule SA sert un seul domaine d’organisme public.");
    expect(debut(7, 1, "fr")).toBe("Seule SA sert sept domaines d’organismes publics, dont un de l’État.");
    expect(debut(2, 2, "fr")).toBe("Seule SA sert deux domaines d’organismes publics, tous deux de l’État.");
    expect(debut(7, 7, "fr")).toBe("Seule SA sert sept domaines d’organismes publics, tous de l’État.");
    expect(debut(17, 7, "fr")).toBe("Seule SA sert 17 domaines d’organismes publics, dont 7 de l’État.");
    expect(debut(7, null, "fr")).toBe("Seule SA sert sept domaines d’organismes publics.");
    expect(debut(1, 1, "en")).toBe("Seule SA serves a single French public-sector domain, a government one.");
    expect(debut(7, 1, "en")).toBe(
      "Seule SA serves seven French public-sector domains, including one government domain.",
    );
    // One domain: nothing is said of the layers of a count.
    expect(dit("seule", 1, 1, "fr")).not.toContain(COUCHES);
    expect(phrasesDeLaSociete("inconnue", societes, { domaines: 1, etat: 0 }, "fr")).toEqual([]);
  });
});

describe("the first sentences of a country", () => {
  const liste = (["Alpha", "Beta", "Gamma", "Delta"] as const).map(
    (nom, i) => [nom, enIndex(nom, { domaines: [40, 1200, 7, 6][i] ?? 0 })] as const,
  );
  const COUCHES = "Ces comptes réunissent les sites, les serveurs de noms et le courriel.";
  it("say how many domains go through its operators, and the three that serve the most", () => {
    expect(lisible(phrasesDuPays("US", { domaines: 1254, domainesEtat: 1 }, liste, "fr"))).toBe(
      `1 254 domaines d’organismes publics, dont un de l’État, ont un exploitant dont le siège retenu est aux États-Unis. Trois exploitants en servent le plus : Beta (1 200 domaines), Alpha (40) et Gamma (7). ${COUCHES}`,
    );
    expect(lisible(phrasesDuPays("US", { domaines: 1254, domainesEtat: 0 }, liste, "en"))).toBe(
      "1,254 French public-sector domains use an operator whose reference headquarters is in the United States. Three operators serve the most of them: Beta (1,200 domains), Alpha (40) and Gamma (7). These counts cover websites, name servers and email.",
    );
  });

  it("name fewer of them rather than leave out one that serves as many as the last one named", () => {
    const pays = (nombres: readonly number[], langue: Langue) =>
      lisible(
        phrasesDuPays(
          "IT",
          { domaines: nombres.reduce((a, b) => a + b, 0), domainesEtat: 0 },
          nombres.map((n, i) => {
            const nom = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"][i] ?? "";
            return [nom, enIndex(nom, { domaines: n })] as const;
          }),
          langue,
        ),
      );
    expect(pays([131, 8, 1, 1, 1, 1], "fr")).toMatch(
      / Deux exploitants en servent le plus : Alpha \(131 domaines\) et Beta \(8\)\. Ces comptes /,
    );
    expect(pays([131, 8, 1, 1, 1, 1], "en")).toMatch(
      / Two operators serve the most of them: Alpha \(131 domains\) and Beta \(8\)\. These counts /,
    );
    expect(pays([131, 1, 1, 1, 1], "fr")).toMatch(/ Alpha en sert 131, plus que tout autre exploitant\. Ces comptes /);
    expect(pays([131, 1, 1, 1, 1], "en")).toMatch(/ Alpha serves 131 of them, more than any other operator\. These /);
    // Four that come first together: none is named.
    expect(pays([2, 2, 2, 2], "fr")).toBe(
      "Huit domaines d’organismes publics ont un exploitant dont le siège retenu est en Italie. Ces comptes réunissent les sites, les serveurs de noms et le courriel.",
    );
  });

  it("name every operator when there are three at most, and say when their numbers count a domain twice", () => {
    const deux = liste.slice(0, 2);
    expect(lisible(phrasesDuPays("US", { domaines: 1240, domainesEtat: 0 }, deux, "fr"))).toMatch(
      /Ces exploitants sont Beta \(1 200 domaines\) et Alpha \(40\)\. Ces comptes [^.]+\.$/,
    );
    expect(lisible(phrasesDuPays("US", { domaines: 1230, domainesEtat: 0 }, deux, "fr"))).toMatch(
      /Ces comptes [^.]+\. Un domaine peut passer par plusieurs exploitants\.$/,
    );
    expect(lisible(phrasesDuPays("US", { domaines: 1230, domainesEtat: 0 }, deux, "en"))).toMatch(
      /These operators are Beta \(1,200 domains\) and Alpha \(40\)\. .+ One domain can use several operators\.$/,
    );
  });

  it("name a single operator, and say when a country has none", () => {
    const seul = liste.slice(0, 1);
    expect(lisible(phrasesDuPays("LU", { domaines: 40, domainesEtat: 0 }, seul, "fr"))).toBe(
      "40 domaines d’organismes publics ont un exploitant dont le siège retenu est au Luxembourg. Cet exploitant est Alpha. Ce compte réunit les sites, les serveurs de noms et le courriel.",
    );
    const un = [["alpha", enIndex("Alpha", { domaines: 1 })]] as const;
    expect(lisible(phrasesDuPays("LU", { domaines: 1, domainesEtat: 1 }, un, "fr"))).toBe(
      "Un seul domaine mesuré, qui relève de l’État français, a un exploitant dont le siège retenu est au Luxembourg. Cet exploitant est Alpha.",
    );
    expect(lisible(phrasesDuPays("LU", { domaines: 0, domainesEtat: 0 }, [], "fr"))).toBe(
      "Aucun domaine mesuré ne passe par un exploitant dont le siège retenu est au Luxembourg.",
    );
    expect(phrasesDuPays("ZZ", { domaines: 1, domainesEtat: 1 }, seul, "fr")).toEqual([]);
  });
});

describe("the State's own sites, for a question on a country", () => {
  const societes: IndexSocietes = new Map([
    ["alpha", enIndex("Alpha Inc.", { paysRetenu: "US" })],
    ["beta", enIndex("Beta Inc.", { paysRetenu: "US" })],
    ["ici", enIndex("Ici SAS", { paysRetenu: "FR" })],
    ["seule", enIndex("Seule Ltd")],
  ]);
  const sites = (de: Readonly<Record<string, number>>, muets = 0): DomaineServi[] => [
    ...Object.entries(de).flatMap(([cle, n]) =>
      Array.from({ length: n }, (_, i) => ({
        domaine: `${cle}-${i}.example`,
        societe: cle,
        categorie: "France" as const,
      })),
    ),
    ...Array.from({ length: muets }, (_, i) => ({
      domaine: `muet-${i}.example`,
      societe: null,
      categorie: "non déterminé" as const,
      motif: "ne-repond-pas" as const,
    })),
  ];
  const dit = (liste: readonly DomaineServi[], langue: Langue) =>
    lisible(phrasesDesSitesDeLEtat("US", liste, societes, langue));

  it("counts them out of those that answer, as the headline figure does, and names who serves the most", () => {
    expect(dit(sites({ alpha: 2, beta: 5, ici: 20, seule: 3 }, 4), "fr")).toBe(
      "7 des 30 sites de l’État qui répondent ont un exploitant dont le siège retenu est aux États-Unis. Ces exploitants sont Beta Inc. (5 sites) et Alpha Inc. (2).",
    );
    expect(dit(sites({ alpha: 2, beta: 5, ici: 20, seule: 3 }, 4), "en")).toBe(
      "7 of the 30 French government sites that answer use an operator whose reference headquarters is in the United States. These operators are Beta Inc. (5 sites) and Alpha Inc. (2).",
    );
  });

  it("says one alone, and none", () => {
    expect(dit(sites({ alpha: 1, ici: 11 }), "fr")).toBe(
      "Un seul des 12 sites de l’État qui répondent a un exploitant dont le siège retenu est aux États-Unis. Cet exploitant est Alpha Inc.",
    );
    expect(dit(sites({ ici: 12 }), "fr")).toBe(
      "Aucun des 12 sites de l’État qui répondent n’a un exploitant dont le siège retenu est aux États-Unis.",
    );
    expect(dit(sites({ ici: 12 }), "en")).toMatch(/^None of the 12 French government sites that answer uses /);
    expect(dit(sites({}, 3), "fr")).toBe("");
    expect(phrasesDesSitesDeLEtat("ZZ", sites({ alpha: 1 }), societes, "fr")).toEqual([]);
  });
});

describe("the first sentences of a territory", () => {
  const r = (horsUE: number, france: number, nonDetermine = 0, plus: Partial<Repartition> = {}): Repartition => {
    const parts = { horsUE, france, nonDetermine, ueHorsFrance: 0, neRepondPas: 0, ...plus };
    return { ...parts, total: Object.values(parts).reduce((somme, n) => somme + n, 0) };
  };
  const dit = (rep: Repartition, langue: Langue, premier: PremierDuTerritoire | null = null) =>
    lisible(phrasesDuTerritoire(langue === "fr" ? "en Bretagne" : "in Brittany", rep, langue, premier));

  it("give the number of its local authorities' sites, then where the headquarters are, with the map's own share", () => {
    const faute = "ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire.";
    expect(dit(r(106, 1000, 6), "fr")).toBe(
      `En Bretagne, 1 112 sites de collectivités sont mesurés. Le siège retenu est en France pour 1 000 sites et hors de l’Union européenne pour 106 (9,5 %). Pour six autres, ${faute}`,
    );
    expect(dit(r(106, 1000, 6, { ueHorsFrance: 400, neRepondPas: 5 }), "fr")).toBe(
      `En Bretagne, 1 517 sites de collectivités sont mesurés. Le siège retenu est en France pour 1 000 sites, dans le reste de l’Union européenne pour 400 et hors de l’Union pour 106 (7 %). Pour six autres, ${faute} Les cinq autres ne répondent pas : le DNS, l’annuaire d’Internet, ne leur donne aucune adresse.`,
    );
    expect(dit(r(0, 9, 2), "fr")).toBe(
      `En Bretagne, 11 sites de collectivités sont mesurés. Le siège retenu est en France pour 9 sites. Pour deux autres, ${faute}`,
    );
  });

  it("write small numbers in words, one place for them all, two sites in two places, one alone", () => {
    expect(dit(r(9, 0), "fr")).toBe(
      "En Bretagne, neuf sites de collectivités sont mesurés. Le siège retenu est hors de l’Union européenne pour tous.",
    );
    expect(dit(r(2, 0), "fr")).toMatch(/deux sites .+ Le siège retenu est hors de l’Union européenne pour les deux\.$/);
    expect(dit(r(1, 1), "fr")).toMatch(
      / Pour l’un, le siège retenu est en France\. Pour l’autre, il est hors de l’Union européenne\.$/,
    );
    expect(dit(r(1, 0), "fr")).toBe(
      "En Bretagne, un seul site de collectivité est mesuré. Le siège retenu est hors de l’Union européenne.",
    );
    expect(phrasesDuTerritoire("en Bretagne", r(0, 0), "fr")).toEqual([]);
    expect(phrasesDuTerritoire("en Bretagne", null, "fr")).toEqual([]);
  });

  it("name the operator that serves the most of them, when the day's index gives it", () => {
    const premier = { nom: "Alpha SAS", sites: 312 };
    expect(dit(r(106, 1000, 6), "fr", premier)).toMatch(
      /^En Bretagne, Alpha SAS sert 312 des 1 112 sites de collectivités mesurés, plus que tout autre exploitant\. Le siège/,
    );
    expect(dit(r(106, 1000, 6), "en", premier)).toMatch(
      /^In Brittany, Alpha SAS serves 312 of the 1,112 local authority sites measured, more than any other operator\. The/,
    );
    const tous = (sites: number) => ({ nom: "Alpha SAS", sites });
    expect(dit(r(1, 3), "fr", tous(4))).toMatch(
      /^En Bretagne, Alpha SAS sert les quatre sites de collectivités mesurés\. Le/,
    );
    expect(dit(r(1, 3), "en", tous(4))).toMatch(
      /^In Brittany, Alpha SAS serves all four local authority sites measured\. The/,
    );
    expect(dit(r(0, 2), "en", tous(2))).toMatch(
      /^In Brittany, Alpha SAS serves both local authority sites measured\. The/,
    );
  });

  it("say the same in English", () => {
    expect(dit(r(106, 1000, 6), "en")).toBe(
      "In Brittany, 1,112 local authority sites are measured. The reference headquarters is in France for 1,000 sites and outside the European Union for 106 (9.5%). For six others, that headquarters is not known: the measurements and the sources are not enough to tell.",
    );
    expect(dit(r(2, 0), "en")).toBe(
      "In Brittany, two local authority sites are measured. The reference headquarters is outside the European Union for both.",
    );
  });

  it("add up the régions for the whole country, whose sentence names it", () => {
    const somme = sommeDesRepartitions([r(1, 9, 2), r(3, 5)]);
    expect(somme).toEqual(r(4, 14, 2));
    expect(lisible(phrasesDuTerritoire(null, somme, "fr"))).toMatch(
      /^En France, 20 sites de collectivités sont mesurés\./,
    );
    expect(sommeDesRepartitions([]).total).toBe(0);
  });

  it("describe its page by its name, as its title says it, and never pass the length that the engines show", () => {
    const grande = r(2889, 12918, 1792, { ueHorsFrance: 4074, neRepondPas: 243 });
    // Its share from twenty sites only, as on the map.
    expect(lisible(descriptionDuTerritoire("Doubs (25)", r(1, 9), "fr"))).toBe(
      "Doubs (25) : 10 sites de collectivités mesurés. Le siège retenu est en France pour 9 sites et hors de l’Union européenne pour 1.",
    );
    expect(lisible(descriptionDuTerritoire("Doubs (25)", r(2, 18), "fr"))).toBe(
      "Doubs (25) : 20 sites de collectivités mesurés. Le siège retenu est en France pour 18 sites et hors de l’Union européenne pour 2 (10 %).",
    );
    for (const langue of LANGUES)
      for (const nom of [
        "Doubs (25)",
        "Provence-Alpes-Côte d’Azur",
        "Terres australes et antarctiques françaises (984)",
      ])
        for (const rep of [r(1, 9), grande, r(0, 1), r(2, 0), r(0, 0, 0, { neRepondPas: 3 }), null]) {
          const texte = descriptionDuTerritoire(nom, rep, langue);
          expect(texte.length, texte).toBeLessThanOrEqual(180);
          expect(texte.length, texte).toBeGreaterThanOrEqual(50);
          expect(texte).toContain(nom);
        }
  });
});

describe("the first sentences of a commune", () => {
  type Parts = Parameters<typeof phrasesDeLaCommune>[0];
  const dit = (parts: Parts, langue: Langue) => lisible(phrasesDeLaCommune(parts, langue));

  it("say one site alone: where the headquarters is, that it is not known, or that the site does not answer", () => {
    expect(dit([["France", 1]], "fr")).toBe(
      "La commune a un seul site mesuré. Le siège retenu de son exploitant est en France.",
    );
    expect(dit([["hors d'Europe", 1]], "en")).toBe(
      "The commune has a single measured site. The reference headquarters of its operator is outside Europe.",
    );
    expect(dit([["non déterminé", 1]], "fr")).toMatch(/ Le siège retenu n’est pas connu : les mesures et les sources ne suffisent pas /);
    expect(dit([["ne répond pas", 1]], "fr")).toMatch(/ Il ne répond pas : .+ ne lui donne aucune adresse\.$/);
  });

  it("say several of them as whole sentences, each of the five places by its name", () => {
    expect(dit([["France", 2]], "fr")).toBe(
      "La commune a deux sites mesurés. Le siège retenu est en France pour les deux.",
    );
    expect(
      dit(
        [
          ["UE hors France", 1],
          ["Europe hors UE", 1],
        ],
        "fr",
      ),
    ).toMatch(
      / Pour l’un, le siège retenu est dans l’Union européenne hors de France\. Pour l’autre, il est en Europe hors de l’Union européenne\.$/,
    );
    const parts: Parts = [
      ["France", 9],
      ["UE hors France", 2],
      ["Europe hors UE", 1],
      ["hors d'Europe", 3],
      ["non déterminé", 2],
      ["ne répond pas", 1],
    ];
    expect(dit(parts, "fr")).toBe(
      "La commune a 18 sites mesurés. Le siège retenu est en France pour 9 sites, dans l’Union européenne hors de France pour 2, en Europe hors de l’Union européenne pour 1 et hors d’Europe pour 3. Pour deux autres, ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Le dernier ne répond pas : le DNS, l’annuaire d’Internet, ne lui donne aucune adresse.",
    );
    expect(dit(parts, "en")).toBe(
      "The commune has 18 measured sites. The reference headquarters is in France for 9 sites, in the European Union outside France for 2, in Europe outside the European Union for 1 and outside Europe for 3. For two others, that headquarters is not known: the measurements and the sources are not enough to tell. The last one did not answer: the DNS, the internet’s directory, gives no address for it.",
    );
    expect(phrasesDeLaCommune([], "fr")).toEqual([]);
  });
});

describe("the first sentences of the lists", () => {
  const categories = ["France", "France", "UE hors France", "Europe hors UE", "hors d'Europe"] as const;

  it("tell the online services by the operator that serves the most, by headquarters, then those that say nothing", () => {
    type Mesure = NonNullable<Parameters<typeof phrasesDesDemarches>[0][number]["mesure"]>;
    const de = (n: number, categorie: Mesure["categorie"], societes: string[], etat: Mesure["etat"] = "ok") =>
      Array.from({ length: n }, () => ({
        mesure: {
          etat,
          categorie,
          horsUE: null,
          niveau: "probable",
          raison: null,
          societes,
          cdn: null,
          partiel: false,
        },
      })) as unknown as Parameters<typeof phrasesDesDemarches>[0];
    const societes: IndexSocietes = new Map([
      ["alpha", enIndex("Alpha SAS")],
      ["beta", enIndex("Beta SAS")],
    ]);
    const liste = [
      ...de(20, "France", ["alpha"]),
      ...de(3, "France", ["alpha", "beta"]),
      ...de(5, "UE hors France", ["beta"]),
      ...de(9, "hors d'Europe", ["beta"]),
      ...de(1, "non déterminé", []),
      ...de(2, "non déterminé", [], "echec"),
      { mesure: null },
    ];
    expect(lisible(phrasesDesDemarches(liste, societes, "fr"))).toBe(
      "Cette liste compte 41 démarches en ligne. Alpha SAS en sert 23, plus que tout autre exploitant. Le siège retenu est en France pour 23 démarches, dans le reste de l’Union européenne pour 5 et hors de l’Union pour 9. Pour une autre, ce siège n’est pas connu : les mesures et les sources ne suffisent pas à le dire. Pour deux autres, le DNS, l’annuaire d’Internet, ne donne aucune adresse. La dernière n’est pas mesurée.",
    );
    expect(lisible(phrasesDesDemarches(liste, societes, "en"))).toBe(
      "This list holds 41 online services. Alpha SAS serves 23 of them, more than any other operator. The reference headquarters is in France for 23 services, in the rest of the European Union for 5 and outside the EU for 9. For one other, that headquarters is not known: the measurements and the sources are not enough to tell. For two others, the DNS, the internet’s directory, gives no address. The last one is not measured.",
    );
    // Two that come first together, or as many services without a known operator: nobody is said to serve the most.
    expect(
      lisible(phrasesDesDemarches([...de(3, "France", ["alpha"]), ...de(3, "France", ["beta"])], societes, "fr")),
    ).toBe("Cette liste compte six démarches en ligne. Le siège retenu est en France pour six démarches.");
    expect(phrasesDesDemarches([], societes, "fr")).toEqual([]);
  });

  it("count the companies and public bodies by headquarters, those without a parent apart", () => {
    const index = (sansMere: number): IndexSocietes =>
      new Map(
        [...categories, ...Array.from({ length: sansMere }, () => "non déterminé" as const)].map((categorie, i) => [
          `s${i}`,
          enIndex(`S${i}`, { categorie }),
        ]),
      );
    expect(lisible(phrasesDesSocietes(index(2), "fr"))).toBe(
      "Sept sociétés et organismes servent les domaines d’organismes publics mesurés, pour leur site, leurs serveurs de noms ou leur courriel. Le siège retenu est en France pour deux d’entre eux, dans le reste de l’Union européenne pour un et hors de l’Union pour deux. Pour les deux autres, la maison mère, s’il y en a une, n’a pas été trouvée.",
    );
    expect(lisible(phrasesDesSocietes(index(1), "en"))).toBe(
      "Six companies and public bodies serve the French public-sector domains measured, for their website, name servers or email. The reference headquarters is in France for two of them, in the rest of the European Union for one and outside the EU for two. For one other, the parent company, if there is one, has not been found.",
    );
    expect(phrasesDesSocietes(index(0), "fr")).toHaveLength(2);
  });

  it("say what the day's collection measured, only when its state gives it", () => {
    const qualite = (nomsMesures: number | null, pourcent: number | null, echecs: number | null) =>
      ({
        date: "2026-12-22",
        couverture: { nomsMesures, pourcent },
        echecs: { pourcent: echecs },
      }) as unknown as Parameters<typeof phrasesDeLaQualite>[0];
    expect(lisible(phrasesDeLaQualite(qualite(101986, 100, 1.69), "fr"))).toBe(
      "Le 22 décembre 2026, Sovermap a interrogé les 101 986 noms de domaine de sa liste. Parmi eux, 1,69 % n’ont pas répondu. Voici comment cette collecte a été contrôlée, et l’âge de chacune de ses sources.",
    );
    expect(lisible(phrasesDeLaQualite(qualite(101986, 99.87, null), "en"))).toBe(
      "On 22 December 2026, Sovermap queried 101,986 domain names, 99.87% of its list. Here is how this collection was checked, and the age of each of its sources.",
    );
    expect(phrasesDeLaQualite(qualite(null, null, null), "fr")).toHaveLength(1);
  });
});

describe("the line of what changed last", () => {
  type Change = Pick<Changement, "domaine" | "couche" | "avant" | "apres">;
  /** From operators to operators, the delivery network last. */
  const change = (
    domaine: string,
    avant: string,
    apres: string,
    couche: Changement["couche"] = "adresses",
    [cdnAvant, cdnApres]: readonly [string, string] = ["", ""],
  ): Change => ({
    domaine,
    couche,
    avant: `France|false|${avant}|${cdnAvant}`,
    apres: `France|false|${apres}|${cdnApres}`,
  });
  const NOMS: Readonly<Record<string, string>> = {
    alpha: "Alpha SAS",
    beta: "Beta Inc.",
    dinum: "Direction du numérique",
  };
  const dit = (changements: readonly Change[], seul: boolean, langue: Langue) =>
    lisible(
      phraseDuDernierChangement(
        { date: "2026-12-04", changements: [...changements] },
        seul,
        (cle) => NOMS[cle] ?? null,
        langue,
      ),
    );
  it("says who served and who serves since, and never the page's own domain", () => {
    const un = [change("exemple.fr", "alpha", "beta")];
    expect(dit(un, true, "fr")).toBe(
      "Dernier changement d’exploitant, noté le 4 décembre 2026 : le site était hébergé par Alpha SAS. Il l’est désormais par Beta Inc.",
    );
    expect(dit(un, false, "fr")).toBe(
      "Dernier changement d’exploitant, noté le 4 décembre 2026 : pour exemple.fr, le site était hébergé par Alpha SAS. Il l’est désormais par Beta Inc.",
    );
    expect(dit(un, false, "en")).toBe(
      "Latest change of operator, recorded on 4 December 2026: for exemple.fr, the site was hosted by Alpha SAS. It is now hosted by Beta Inc.",
    );
  });

  it("says a delivery network that comes, the name servers and the email in their own words", () => {
    expect(dit([change("exemple.fr", "alpha", "beta", "adresses", ["", "cdn"])], true, "fr")).toMatch(
      /le site était hébergé par Alpha SAS\. Il est désormais diffusé par Beta Inc\.$/,
    );
    expect(dit([change("exemple.fr", "beta", "dinum,alpha", "serveursDeNoms")], true, "fr")).toMatch(
      /les serveurs de noms étaient tenus par Beta Inc\. Ils le sont désormais par la Direction du numérique et Alpha SAS\.$/,
    );
    expect(dit([change("exemple.fr", "alpha", "beta", "messagerie")], true, "en")).toMatch(
      /email was received by Alpha SAS\. It is now received by Beta Inc\.$/,
    );
  });

  it("says a network of no known company once, and never its number", () => {
    const phrase = dit([change("exemple.fr", "AS64500,AS64501", "alpha")], true, "fr");
    expect(phrase).toContain("était hébergé par un réseau dont l’exploitant n’est pas connu. Il l’est");
    expect(phrase).not.toMatch(/AS\d/);
  });

  it("names up to three domains of the same day, counts more of them, and names the layers on a domain's own page", () => {
    const les = (...domaines: string[]) => domaines.map((d) => change(d, "alpha", "beta"));
    const DEBUT = "Derniers changements d’exploitant, notés le 4 décembre 2026 :";
    expect(dit(les("exemple.fr", "autre.fr", "autre.fr"), false, "fr")).toBe(`${DEBUT} exemple.fr et autre.fr.`);
    expect(dit(les("autre.fr", "autre.fr"), false, "fr")).toBe(`${DEBUT} autre.fr.`);
    expect(dit(les("a.fr", "b.fr", "c.fr", "d.fr"), false, "fr")).toBe(`${DEBUT} 4 domaines.`);
    const couches = [change("exemple.fr", "alpha", "beta"), change("exemple.fr", "alpha", "beta", "messagerie")];
    expect(dit(couches, true, "fr")).toBe(`${DEBUT} le site et le courriel.`);
    expect(dit(couches, true, "en")).toBe(
      "Latest changes of operator, recorded on 4 December 2026: the site and email.",
    );
  });

  it("says the domains that came to an operator, or to those of a country, and the domains that left", () => {
    const dit = (arrives: number, partis: number, seul: boolean, langue: Langue) =>
      lisible(phraseDuDernierMouvement({ date: "2026-12-04", arrives, partis }, seul, langue));
    const UN = "Dernier changement, noté le 4 décembre 2026 :";
    const PLUSIEURS = "Derniers changements, notés le 4 décembre 2026 :";
    expect(dit(1, 0, true, "fr")).toBe(`${UN} un domaine a rejoint cet exploitant.`);
    expect(dit(0, 1, false, "fr")).toBe(`${UN} un domaine a quitté ces exploitants.`);
    expect(dit(0, 2, true, "fr")).toBe(`${PLUSIEURS} deux domaines ont quitté cet exploitant.`);
    expect(dit(3, 1, true, "fr")).toBe(`${PLUSIEURS} trois domaines ont rejoint cet exploitant, un autre l’a quitté.`);
    expect(dit(1, 12, true, "fr")).toBe(`${PLUSIEURS} 1 domaine a rejoint cet exploitant, 12 autres l’ont quitté.`);
    expect(dit(1, 1, false, "fr")).toBe(`${PLUSIEURS} un domaine a rejoint ces exploitants, un autre les a quittés.`);
    expect(dit(1, 0, true, "en")).toBe(
      "Latest change, recorded on 4 December 2026: one domain moved to this operator.",
    );
    expect(dit(0, 2, false, "en")).toBe(
      "Latest changes, recorded on 4 December 2026: two domains left these operators.",
    );
    expect(dit(3, 1, true, "en")).toBe(
      "Latest changes, recorded on 4 December 2026: three domains moved to this operator, another left it.",
    );
    expect(dit(1, 12, false, "en")).toBe(
      "Latest changes, recorded on 4 December 2026: 1 domain moved to these operators, 12 others left them.",
    );
  });
});

/** The words of a sentence: a number written in groups is one word, a sign alone is none. */
const mots = (phrase: string) =>
  phrase
    .replaceAll(/(\d)[\s\u00a0\u202f](?=\d{3})/g, "$1")
    .split(/[\s\u00a0\u202f]+/)
    .filter((m) => /[\p{L}\d]/u.test(m)).length;
/** The names of a pinned copy of the Code officiel géographique, with their codes. */
const territoires = (fichier: string, code: string) => {
  const [entete = "", ...lignes] = readFileSync(`referentiels/cog/${fichier}-2026.csv`, "utf8").trim().split("\n");
  const colonnes = entete.trim().split(",");
  return lignes.map((ligne) => {
    const champs = ligne.trim().split(",");
    return { code: champs[colonnes.indexOf(code)] ?? "", nom: champs[colonnes.indexOf("libelle")] ?? "" };
  });
};

describe("every sentence", () => {
  it("is whole and well typed: one final stop, a no-break space before « : » in French", () => {
    for (const langue of LANGUES) {
      const phrases = [
        ...phrasesDuSite(site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta Inc.", "US"))]]), langue),
        ...phrasesDuSite(site([[DIFFUSE, societe("Gamma Inc.", "US")]], { horsUE: true }), langue),
        ...phrasesDuPays("US", { domaines: 9, domainesEtat: 2 }, [["g", enIndex("Gamma Inc.")]], langue),
      ];
      for (const phrase of phrases) {
        expect(phrase).toMatch(/[^.]\.$/);
        expect(mots(phrase), phrase).toBeLessThanOrEqual(30);
        if (langue === "fr") expect(phrase).not.toMatch(/ [:?!;]/);
      }
    }
  });

  it("has thirty words at most, wherever it is said: each région, each département, the countries of the operators", () => {
    const repartition = { total: 1239, horsUE: 156, france: 1000, ueHorsFrance: 40, nonDetermine: 38, neRepondPas: 5 };
    const operateurs = ["AE", "AT", "BA", "BG", "CA", "CH", "CZ", "DE", "ES", "FR", "GB", "HK", "HU", "IE", "IL", "IN"];
    operateurs.push(
      "IT",
      "JE",
      "JP",
      "KR",
      "LT",
      "LU",
      "LV",
      "MK",
      "NL",
      "NZ",
      "PL",
      "RO",
      "SA",
      "SE",
      "US",
      "VN",
      "ZA",
    );
    const premier = { nom: "Direction interministérielle du numérique (DINUM)", sites: 312 };
    for (const langue of LANGUES) {
      const lieux = [
        ...territoires("regions", "reg").map((x) => dansLeTerritoire("region", x, langue)),
        ...territoires("departements", "dep").map((x) => dansLeTerritoire("departement", x, langue)),
      ];
      expect(lieux).toHaveLength(119);
      const deLEtat = (pays: string, n: number) =>
        phrasesDesSitesDeLEtat(
          pays,
          Array.from({ length: 1531 }, (_, i) => ({
            domaine: `s${i}.example`,
            societe: i < n ? "la" : "ailleurs",
            categorie: "France" as const,
          })),
          new Map([
            ["la", enIndex("Alpha SAS", { paysRetenu: pays })],
            ["ailleurs", enIndex("Beta SAS")],
          ]),
          langue,
        );
      for (const phrase of [
        ...lieux.flatMap((ou) => [
          ...phrasesDuTerritoire(ou, repartition, langue),
          ...phrasesDuTerritoire(ou, repartition, langue, premier),
        ]),
        ...operateurs.flatMap((pays) => [
          ...[
            { domaines: 1, domainesEtat: 1 },
            { domaines: 12_345, domainesEtat: 1 },
            { domaines: 12_345, domainesEtat: 1_234 },
          ].flatMap((n) => phrasesDuPays(pays, n, [], langue)),
          ...[0, 1, 1234].flatMap((n) => deLEtat(pays, n)),
        ]),
      ])
        expect(mots(phrase), phrase).toBeLessThanOrEqual(30);
    }
  });
});
