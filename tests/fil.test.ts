// The thread of a record page (lib/donnees/fil.ts): the steps from a site, or a company, to the retained seat. Made-up
// companies, one case for each shape that the published data takes; every step is read as one short line.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Chaine } from "@/components/radiographie/Chaine";
import { VueRadiographie } from "@/components/radiographie/Radiographie";
import { type EtapeDuFil, type Fil, filDeLaSociete, filDuSite } from "@/lib/donnees/fil";
import { phrasesSousLaChaine } from "@/lib/donnees/phrases";
import type { ExploitantVu, IndexSocietes, MereVue, Radiographie, SocieteVue } from "@/lib/donnees/radiographie";
import type { Langue } from "@/lib/i18n/langue";

type Web = NonNullable<Radiographie["web"]>;
type Niveau = ExploitantVu["niveau"];
type Mere = Exclude<MereVue, "sommet" | null>;

const mere = (nom: string | null, pays: string | null, plus: Partial<Mere> = {}): Mere => ({
  cle: "la-mere",
  nom,
  pays,
  page: false,
  nature: null,
  ...plus,
});
/** A company; its retained seat is its own unless said. */
const societe = (nom: string, pays: string, au: MereVue, plus: Partial<SocieteVue> = {}): SocieteVue => ({
  cle: nom.toLowerCase().replaceAll(/[^a-z]+/g, "-"),
  nom,
  pays,
  paysRetenu: au === null ? null : pays,
  mere: au,
  nature: null,
  categorie: "France",
  maillons: [],
  mereCherchee: null,
  ...plus,
});
/** The role, the company, how well its whole chain is proven, then its own identity. */
type Servant = readonly [ExploitantVu["role"], SocieteVue | null, Niveau?, Niveau?];
type Site = Parameters<typeof filDuSite>[0] & Parameters<typeof phrasesSousLaChaine>[0];
const site = (servants: readonly Servant[], plus: Partial<Web> = {}, serveurs: readonly string[] = []): Site =>
  ({
    domaine: "exemple.fr",
    nomWeb: "www.exemple.fr",
    serveurs: {
      hotes: serveurs.map((nom) => ({ exploitants: [{ societe: societe(nom, "FR", "sommet") }] })),
    },
    web: {
      etat: "ok",
      niveau: "probable",
      raison: null,
      horsUE: false,
      controle: { resolveur: "Quad9", accord: true },
      reseaux: [],
      exploitants: servants.map(([role, s, niveau = "probable", niveauSociete = "confirmé"]) => ({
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
const US = { categorie: "hors d'Europe" } as const;

const lisible = (texte: string) => texte.replaceAll(/[\u00a0\u202f]/g, " ");
const TRAITS = { arrive: "", passe: "(passe) ", arrete: "(arrêt) ", absent: "(rien) " } as const;
/** One step on one line: the gate, how the thread comes, « word: name [details], level »; a star: outside the Union. */
const ligne = (e: EtapeDuFil) =>
  lisible(
    `${e.porte ? "| " : ""}${TRAITS[e.trait]}${e.mot} : ${e.nom}${e.dehors ? "*" : ""}` +
      `${e.details.length === 0 ? "" : ` [${e.details.join(", ")}]`}${e.niveau === null ? "" : `, ${e.niveau.dit}`}`,
  );
const lignes = (fil: Fil) => fil.branches.map((b) => b.map(ligne));
const du = (s: Site, langue: Langue = "fr") => lignes(filDuSite(s, langue));

describe("le fil d'un site, du nom au siège retenu", () => {
  const cas: readonly [string, Site, string[]][] = [
    [
      "une maison mère dans l'Union, qu'une seule source donne",
      site([
        [
          HEBERGE,
          societe("Alpha SAS", "FR", mere("Beta B.V.", "NL"), { paysRetenu: "NL", categorie: "UE hors France" }),
        ],
      ]),
      [
        "Hébergé par : Alpha SAS [France], confirmé",
        "Maison mère : Beta B.V. [Pays-Bas], probable",
        "Siège retenu : Pays-Bas [reste de l’Union], résultat probable",
      ],
    ],
    [
      "personne au-dessus de l'exploitant : le fil passe, sans point",
      site([[HEBERGE, societe("Alpha SAS", "FR", "sommet")]]),
      [
        "Hébergé par : Alpha SAS [France], confirmé",
        "(passe) Maison mère : aucune, probable",
        "Siège retenu : France, résultat probable",
      ],
    ],
    [
      "un organisme public : sa nature une fois, et rien au-dessus de lui",
      site([[HEBERGE, societe("Office Exemple (établissement public)", "FR", "sommet", { nature: "etablissement" })]], {
        niveau: "confirmé",
      }),
      [
        "Hébergé par : Office Exemple [un établissement public, France], confirmé",
        "Siège retenu : France, résultat confirmé",
      ],
    ],
    [
      "le propre siège de l'exploitant est hors de l'Union : la porte est devant lui, le résultat est mieux prouvé que la mère",
      site([[DIFFUSE, societe("Gamma, Inc.", "US", mere("Delta, Inc.", "US"), US)]], {
        niveau: "confirmé",
        horsUE: true,
      }),
      [
        "| Diffusé par : Gamma, Inc.* [États-Unis], confirmé",
        "Maison mère : Delta, Inc.* [États-Unis], probable",
        "Siège retenu : États-Unis* [hors d’Europe], résultat confirmé",
      ],
    ],
    [
      "la mère seule est hors de l'Union : la porte est devant elle, une seule fois",
      site([[DIFFUSE, societe("Gamma B.V.", "NL", mere("Delta, Inc.", "US"), { ...US, paysRetenu: "US" })]], {
        horsUE: true,
      }),
      [
        "Diffusé par : Gamma B.V. [Pays-Bas], confirmé",
        "| Maison mère : Delta, Inc.* [États-Unis], probable",
        "Siège retenu : États-Unis* [hors d’Europe], résultat probable",
      ],
    ],
    [
      "la filiale américaine d'un groupe français : le siège retenu est le sien, un mot le dit",
      site([[DIFFUSE, societe("Relais, Inc.", "US", mere("Groupe Exemple", "FR"), US)]], {
        niveau: "confirmé",
        horsUE: true,
      }),
      [
        "| Diffusé par : Relais, Inc.* [États-Unis], confirmé",
        "Maison mère : Groupe Exemple [France], probable",
        "Siège retenu : États-Unis* [hors d’Europe, celui de l’exploitant], résultat confirmé",
      ],
    ],
    [
      "une mère non trouvée : le fil s'arrête, et rien n'est dessiné après",
      site([[HEBERGE, societe("Alpha SAS", "FR", null)]], {
        niveau: "non déterminé",
        raison: "mere-non-trouvee",
        horsUE: null,
      }),
      [
        "Hébergé par : Alpha SAS [France], confirmé",
        "(arrêt) Maison mère : non trouvée",
        "(rien) Le pays du siège : non déterminé",
      ],
    ],
    [
      "une mère non trouvée, mais un exploitant déjà hors de l'Union : le fil va au bout, sans pays retenu",
      site([[HEBERGE, societe("Gamma Ltd", "CA", null, US)]], { niveau: "confirmé", horsUE: true }),
      [
        "| Hébergé par : Gamma Ltd* [Canada], confirmé",
        "(passe) Maison mère : non trouvée",
        "Le pays du siège : Hors d’Europe*, résultat confirmé",
      ],
    ],
    [
      "des sources insuffisantes : rien en bleu, la raison est au bout",
      site([[HEBERGE, societe("Gamma Ltd", "HK", mere("Delta Ltd", "HK"), US), "non déterminé", "non déterminé"]], {
        niveau: "non déterminé",
        raison: "sources-insuffisantes",
        horsUE: null,
      }),
      [
        "Hébergé par : Gamma Ltd [Hong Kong], non déterminé",
        "Maison mère : Delta Ltd [Hong Kong], non déterminé",
        "(arrêt) Le pays du siège : non déterminé [sources insuffisantes]",
      ],
    ],
    [
      "deux mesures qui diffèrent : rien n'est dessiné au-dessus de l'exploitant",
      site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta SA", "FR"))]], {
        niveau: "non déterminé",
        raison: "desaccord",
        horsUE: null,
      }),
      [
        "Hébergé par : Alpha SAS [France], confirmé",
        "(arrêt) Le pays du siège : non déterminé [deux mesures qui diffèrent]",
      ],
    ],
    [
      "un réseau dont l'exploitant n'est pas connu",
      site([[HEBERGE, null]], { niveau: "non déterminé", raison: "exploitant-inconnu", horsUE: null }),
      ["(arrêt) Hébergé par : un réseau dont l’exploitant n’est pas connu", "(rien) Le pays du siège : non déterminé"],
    ],
    [
      "aucun exploitant : la raison du jour",
      site([], { niveau: "non déterminé", raison: "sans-adresse", horsUE: null }),
      ["(arrêt) L’exploitant : non déterminé [adresse sans réseau connu]", "(rien) Le pays du siège : non déterminé"],
    ],
  ];
  it.each(cas)("%s", (_, s, attendu) => {
    expect(du(s)).toEqual([attendu]);
  });

  it("commence par le nom mesuré, ses serveurs de noms et son réseau, chacun une fois", () => {
    const s = site(
      [[HEBERGE, societe("Alpha SAS", "FR", "sommet")]],
      {
        reseaux: [{ as: 64496 }, { as: 64496 }, { as: 64497 }] as unknown as Web["reseaux"],
      },
      ["Alpha SAS", "Nommage SAS", "Alpha SAS"],
    );
    expect(ligne(filDuSite(s, "fr").depart)).toBe(
      "Le site : www.exemple.fr [Serveurs de noms : Alpha SAS, Nommage SAS, Réseau : AS64496, AS64497]",
    );
    expect(filDuSite(s, "fr").depart.brut).toBe(true);
  });

  it("s'arrête aux adresses d'un nom qui ne mène nulle part, avec sa raison", () => {
    for (const etat of ["nxdomain", "nodata", "echec"] as const) {
      const [branche, ...autres] = filDuSite(site([], { etat, niveau: "non déterminé" }), "fr").branches;
      expect(autres).toEqual([]);
      expect(branche).toHaveLength(1);
      expect(branche?.[0]).toMatchObject({ trait: "arrete", couche: 3, dehors: false, fin: false, niveau: null });
      expect(branche?.[0]?.nom).toMatch(/\S/);
    }
  });

  it("sans mesure ce jour-là : rien n'est dit de l'exploitant ni du siège", () => {
    expect(du({ ...site([]), web: null })).toEqual([
      ["(arrêt) L’exploitant : non déterminé", "(rien) Le pays du siège : non déterminé"],
    ]);
  });

  it("une branche ne dit confirmé que le siège qui l'est : celui de l'exploitant, pas celui de sa maison mère", () => {
    const gamma = societe("Gamma Ltd", "GB", mere("Delta, Inc.", "US"), { ...US, paysRetenu: "US" });
    const alpha = societe("Alpha SAS", "FR", "sommet");
    const [branche] = du(
      site(
        [
          [HEBERGE, gamma],
          [HEBERGE, alpha, "confirmé"],
        ],
        { niveau: "confirmé", horsUE: true },
      ),
    );
    expect(branche).toEqual([
      "| Hébergé par : Gamma Ltd* [Royaume-Uni], confirmé",
      "Maison mère : Delta, Inc.* [États-Unis], probable",
      "Siège retenu : États-Unis* [hors d’Europe], probable",
    ]);
  });

  it("se divise quand le site a plusieurs exploitants : un siège et un niveau par branche, chacun une fois", () => {
    const alpha = societe("Alpha SAS", "FR", mere("Beta SA", "FR"));
    const gamma = societe("Gamma, Inc.", "US", "sommet", US);
    const s = site(
      [
        [HEBERGE, alpha],
        [HEBERGE, gamma],
        // The same operator on another network, less well proven: one branch, with the weaker level.
        [HEBERGE, alpha, "probable", "probable"],
      ],
      { niveau: "confirmé", horsUE: true },
    );
    expect(du(s)).toEqual([
      [
        "Hébergé par : Alpha SAS [France], probable",
        "Maison mère : Beta SA [France], probable",
        "Siège retenu : France, probable",
      ],
      [
        "| Hébergé par : Gamma, Inc.* [États-Unis], confirmé",
        "(passe) Maison mère : aucune, probable",
        "Siège retenu : États-Unis* [hors d’Europe], confirmé",
      ],
    ]);
  });

  it("dit les mêmes étapes en anglais, avec les liens de l'anglais", () => {
    const s = site(
      [[DIFFUSE, societe("Gamma B.V.", "NL", mere("Delta, Inc.", "US", { page: true }), { ...US, paysRetenu: "US" })]],
      {
        horsUE: true,
      },
    );
    const [branche] = filDuSite(s, "en").branches;
    expect(branche?.map((e) => e.lien)).toEqual([
      "/en/societes/gamma-b-v-",
      "/en/societes/la-mere",
      "/en/pays/etats-unis",
    ]);
    expect(branche?.map((e) => lisible(`${e.nom} ${e.details.join(", ")}`))).toEqual([
      "Gamma B.V. Netherlands",
      "Delta, Inc. United States",
      "United States outside Europe",
    ]);
  });
});

describe("le fil d'une société, jusqu'à son siège retenu", () => {
  type EnIndex = IndexSocietes extends ReadonlyMap<string, infer T> ? T : never;
  const enIndex = (nom: string, pays: string, plus: Partial<EnIndex>): EnIndex =>
    ({
      nom,
      pays,
      mere: null,
      paysMere: null,
      paysRetenu: null,
      categorie: "France",
      maillons: [],
      controle: null,
      mereCherchee: null,
      domaines: 1,
      ...plus,
    }) as unknown as EnIndex;
  const societes: IndexSocietes = new Map([
    ["seule", enIndex("Seule SAS", "FR", { mere: "seule", paysMere: "FR", paysRetenu: "FR" })],
    ["orpheline", enIndex("Orpheline SAS", "FR", { categorie: "non déterminé" })],
    ["lointaine", enIndex("Lointaine Ltd", "CA", { categorie: "hors d'Europe" })],
    [
      "filiale",
      enIndex("Filiale SAS", "FR", {
        mere: "tete",
        paysMere: "US",
        paysRetenu: "US",
        categorie: "hors d'Europe",
        maillons: [
          { cle: "milieu", nom: "Milieu B.V.", pays: "NL" },
          { cle: "tete", nom: "Tête, Inc.", pays: "US" },
        ],
      }),
    ],
  ]);
  const de = (cle: string) => {
    const fil = filDeLaSociete(cle, societes, "fr");
    return fil === null ? null : [ligne(fil.depart), ...lignes(fil).flat()];
  };
  it("passe par chaque propriétaire, et par la porte une seule fois", () => {
    expect(de("filiale")).toEqual([
      "Cet exploitant : Filiale SAS [France]",
      "Possédé par : Milieu B.V. [Pays-Bas]",
      "| Maison mère : Tête, Inc.* [États-Unis]",
      "Siège retenu : États-Unis* [hors d’Europe]",
    ]);
  });
  it("dit qu'elle n'a pas de mère, qu'on ne l'a pas trouvée, ou que son propre siège suffit", () => {
    expect(de("seule")).toEqual([
      "Cet exploitant : Seule SAS [France]",
      "(passe) Maison mère : aucune",
      "Siège retenu : France",
    ]);
    expect(de("orpheline")).toEqual([
      "Cet exploitant : Orpheline SAS [France]",
      "(arrêt) Maison mère : non trouvée",
      "(rien) Le pays du siège : non déterminé",
    ]);
    expect(de("lointaine")).toEqual([
      "Cet exploitant : Lointaine Ltd* [Canada]",
      "(passe) Maison mère : non trouvée",
      "Le pays du siège : Hors d’Europe*",
    ]);
    expect(de("inconnue")).toBeNull();
  });
});

describe("ce que le dessin dit sans la couleur, et au lecteur d'écran", () => {
  const rendu = (s: Site, langue: Langue = "fr") =>
    lisible(
      renderToStaticMarkup(
        createElement(Chaine, { fil: filDuSite(s, langue), nom: "Du site au siège retenu", langue }),
      ),
    );
  const dehors = site(
    [[DIFFUSE, societe("Gamma B.V.", "NL", mere("Delta, Inc.", "US"), { ...US, paysRetenu: "US" })]],
    {
      horsUE: true,
    },
  );
  it("est une liste ordonnée et nommée, dont les traits et les points ne se lisent pas", () => {
    const html = rendu(dehors);
    expect(html).toMatch(/^<ol class="chaine chaine-ligne" aria-label="Du site au siège retenu"/);
    expect(html.match(/<li /g)).toHaveLength(4);
    for (const dessin of html.match(/<i [^>]*>/g) ?? []) expect(dessin).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/<svg|<img|<script/);
  });
  it("ne change pas de trait en passant une étape où il n'y a personne", () => {
    const traits = (s: Site) => [...rendu(s).matchAll(/<li [^>]*data-suite="(\w+)"/g)].map((m) => m[1]);
    // Only probable from end to end, then confirmed from end to end, whatever is known of the parent.
    const seule = societe("Gamma, Inc.", "US", null, US);
    expect(traits(site([[HEBERGE, seule, "probable", "probable"]], { niveau: "probable", horsUE: true }))).toEqual([
      "tirets",
      "tirets",
      "tirets",
      "fin",
    ]);
    const sommet = societe("Gamma, Inc.", "US", "sommet", US);
    expect(traits(site([[HEBERGE, sommet]], { niveau: "confirmé", horsUE: true }))).toEqual(["fin"]);
  });
  it("écrit la porte et le niveau en toutes lettres : jamais le bleu ni les tirets seuls", () => {
    const html = rendu(dehors);
    expect(html.match(/hors de l’Union</g)).toHaveLength(1);
    expect(html.match(/<span class="cache">Niveau : <\/span>/g)).toHaveLength(3);
    const dedans = rendu(site([[HEBERGE, societe("Alpha SAS", "FR", "sommet")]]));
    expect(dedans).not.toMatch(/data-dehors|data-porte|hors de l’Union/);
  });
});

describe("le texte sous le dessin répond d'une phrase entière, puis ne garde que ce que le dessin ne dit pas", () => {
  const dit = (s: Site) => lisible(phrasesSousLaChaine(s, "fr").join(" "));
  it("dit la maison mère quand elle change le siège retenu, et seulement alors", () => {
    const niveau = "Résultat probable : une seule source donne la maison mère ou son siège.";
    expect(dit(site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta B.V.", "NL"), { paysRetenu: "NL" })]]))).toBe(
      `exemple.fr est hébergé par Alpha SAS, dont le siège est en France. Sa maison mère est Beta B.V., dont le siège est aux Pays-Bas. ${niveau}`,
    );
    expect(dit(site([[HEBERGE, societe("Alpha SAS", "FR", mere("Beta SA", "FR"), { paysRetenu: "FR" })]]))).toBe(
      `exemple.fr est hébergé par Alpha SAS, dont le siège est en France. ${niveau}`,
    );
  });
  it("garde le réseau de diffusion qui cache l'hébergeur, et ce que change une mère non trouvée", () => {
    const texte = dit(site([[DIFFUSE, societe("Gamma Ltd", "CA", null, US)]], { niveau: "confirmé", horsUE: true }));
    expect(texte).toContain("n’est pas visible");
    expect(texte).toContain("n’a pas été trouvée");
    expect(texte).toContain("Résultat confirmé");
  });
  it("dit pourquoi un nom ne mène nulle part", () => {
    expect(dit(site([], { etat: "nxdomain", niveau: "non déterminé" }))).toContain("n’existe pas");
  });
});

describe("la couche du siège dit ce que dit le fil", () => {
  const page = (servants: readonly Servant[], plus: Partial<Web>, ris: string | null = null, iptoasn = ris) => {
    const r = site(servants, { adresses: [], reseaux: [], cnames: [], partiel: false, ...plus } as Partial<Web>);
    return renderToStaticMarkup(
      createElement(VueRadiographie, {
        r: {
          ...r,
          perimetre: "État",
          raisons: [],
          ministeres: [],
          autresNoms: 0,
          serveurs: {
            ns: [],
            hotes: [],
            categorie: "non déterminé",
            niveau: "non déterminé",
            raison: null,
            dnssec: null,
          },
          messagerie: {
            etat: "absent",
            mx: [],
            hotes: [],
            categorie: "non déterminé",
            niveau: "non déterminé",
            raison: null,
          },
        } as unknown as Parameters<typeof VueRadiographie>[0]["r"],
        s: {
          collecte: "2026-12-24",
          listes: [],
          dila: null,
          iptoasn,
          ris,
          referentiels: { as: null, societes: null, cdn: null },
        },
        dates: { domaine: "2026-12-24", nom: "2026-12-24" },
        slugs: new Map(),
        mode: "simple",
        langue: "fr",
      }),
    );
  };
  const couche7 = (servants: readonly Servant[], plus: Partial<Web>) => {
    const html = page(servants, plus);
    const debut = html.lastIndexOf("<li", html.indexOf("Le pays du siège"));
    return lisible(html.slice(debut, html.indexOf("Le CDN", debut)).replaceAll(/<[^>]+>/g, " "));
  };
  const lointaine = societe("Gamma Ltd", "FR", mere("Delta, Inc.", "US"), { ...US, paysRetenu: "US" });
  const proche = societe("Omega Ltd", "GB", "sommet", { categorie: "Europe hors UE" });

  it("ne met jamais « confirmé » à côté d'un siège qui n'est que probable", () => {
    const texte = couche7(
      [
        [HEBERGE, proche, "confirmé"],
        [HEBERGE, lointaine, "probable"],
      ],
      { niveau: "confirmé", horsUE: true },
    );
    expect(texte.match(/Niveau : confirmé/g)).toHaveLength(1);
    expect(texte).toMatch(/Royaume-Uni.*Niveau : confirmé.*États-Unis.*Niveau : probable/);
  });
  it("date chacune des deux sources du réseau : la copie d'IPtoASN n'a pas l'âge du RIS du jour", () => {
    const texte = (ris: string | null, iptoasn: string | null) =>
      lisible(page([[HEBERGE, proche, "confirmé"]], {}, ris, iptoasn).replaceAll(/<[^>]+>/g, " "));
    expect(texte("2026-12-23", "2026-11-20")).toContain("23 décembre 2026 (RIS), 20 novembre 2026 (IPtoASN)");
    expect(texte("2026-12-23", null)).toContain("Date : 23 décembre 2026 (RIS)");
    expect(texte(null, "2026-11-20")).toContain("Date : 20 novembre 2026 (IPtoASN)");
    expect(texte(null, null)).not.toMatch(/\(RIS\)|\(IPtoASN\)/);
  });
  it("garde un seul niveau, en tête, quand tous les sièges ont celui du site", () => {
    const texte = couche7([[HEBERGE, proche, "confirmé"]], { niveau: "confirmé", horsUE: true });
    expect(texte.match(/confirmé/g)).toHaveLength(1);
  });
});
