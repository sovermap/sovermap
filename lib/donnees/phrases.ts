// The first sentences of the record pages and of the lists: the day's answer to the question the page is about, chosen
// here from the day's data and worded by lib/i18n/reponses.ts. They never say more than the layers under them: a parent
// that was not found, two resolvers that disagree or a single source are said as such. Pure: the page reads the files.
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { dansLePays } from "@/lib/i18n/lieux";
import { nomDansLaPhrase, nomDansUneListe } from "@/lib/i18n/noms";
import type { DemarcheServie } from "./demarches";
import type { EffetDesPreuves } from "./historique";
import type { Changement } from "./journal";
import { type DomaineServi, type Groupe, groupesDe, type Rang, rangsDesExploitants } from "./ministeres";
import type { Nature } from "./nature";
import type { Qualite } from "./qualite";
import {
  type Categorie,
  type ExploitantVu,
  type IndexSocietes,
  nomPays,
  type Radiographie,
  type SocieteIndex,
  type SocieteVue,
  societeVue,
} from "./radiographie";
import { type DernierChangement, type DernierMouvement, operateurs } from "./recents";
import type { PartDeSites, Repartition } from "./territoires";
import { pourcentDesSites, REPARTITION_VIDE, SEUIL_PEU_DE_DOMAINES } from "./territoires-parts";

/** The longest description that the engines show whole. */
const DESCRIPTION_MAX = 180;
/** The first of several wordings that fits, or the last one. */
const quiTient = (variantes: readonly [string, ...string[]]): string =>
  variantes.find((v) => v.length <= DESCRIPTION_MAX) ?? variantes.at(-1) ?? variantes[0];
/** Sentences side by side, those that are not said left out. */
const enSuite = (...phrases: readonly (string | null | undefined)[]): string =>
  phrases.filter((p) => p !== null && p !== undefined).join(" ");
/** A number and the way its sentence writes it: in words when `parmi`, the largest number of the sentence, has one digit. */
const compte = (n: number, langue: Langue, parmi = n) => ({
  n,
  texte: parmi < 10 ? formats(langue).nombreDit(n) : formats(langue).nombre(n),
});
const majuscule = (phrase: string): string => `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}`;

/** The natures whose own words say that the body is French: its headquarters is then not said again. */
const NATURES_FRANCAISES: ReadonlySet<Nature> = new Set<Nature>([
  "administration",
  "gip",
  "securiteSociale",
  "constitutionnelle",
  "syndicatMixte",
  "intercommunalite",
]);
/** The parent of a company, when it is known by its name and has its own headquarters in the same country. */
const mereDuMemePays = (s: Pick<SocieteVue, "pays" | "mere">): string | null =>
  s.mere !== null && s.mere !== "sommet" && s.mere.pays === s.pays ? s.mere.nom : null;

/** Each role with its companies, once each, in the order of the record. */
function parRole(exploitants: readonly ExploitantVu[]): [ExploitantVu["role"], SocieteVue[]][] {
  const roles = new Map<ExploitantVu["role"], Map<string, SocieteVue>>();
  for (const { role, societe } of exploitants) {
    if (societe === null) continue;
    roles.set(role, (roles.get(role) ?? new Map<string, SocieteVue>()).set(societe.cle, societe));
  }
  return [...roles].map(([role, societes]) => [role, [...societes.values()]]);
}
/** The companies that serve a site, once each. */
const societesDe = (web: Pick<Web, "exploitants">): SocieteVue[] => [
  ...new Map(web.exploitants.flatMap(({ societe: s }) => (s === null ? [] : [[s.cle, s] as const]))).values(),
];

/** The companies of one role, each with the country of its headquarters, said once when it is the same for all. */
function nommer(societes: readonly SocieteVue[], langue: Langue): string {
  const { site: t, natures } = dictionnaire(langue).reponses;
  const [premiere] = societes;
  const ou = premiere === undefined ? null : dansLePays(premiere.pays, langue);
  if (societes.length > 1 && ou !== null && societes.every((s) => s.pays === premiere?.pays)) {
    return t.memePays(
      societes.map((s) => nomDansLaPhrase(s.nom, langue)),
      ou,
    );
  }
  return t.chacune(
    societes.map((s) => {
      const nom = nomDansLaPhrase(s.nom, langue);
      const la = dansLePays(s.pays, langue);
      // A body that nobody owns: what it is, and its country when its nature does not say that it is French.
      if (s.mere === "sommet" && s.nature !== null)
        return t.organisme(nom, natures[s.nature], s.pays === "FR" && NATURES_FRANCAISES.has(s.nature) ? null : la);
      return t.seule(nom, la);
    }),
  );
}

/** What the first sentences of a site's page are made from. */
export type Site = Pick<Radiographie, "domaine" | "nomWeb" | "web">;
type Web = NonNullable<Site["web"]>;

/**
 * What stands above the only operator of a site: nothing is said of a body told by its nature. `nomme`: the operator is
 * said by its name, as another host was spoken of just before.
 */
function phrasesDeLaMere(s: SocieteVue, web: Web, nomme: boolean, langue: Langue): string[] {
  const { site: t, natures } = dictionnaire(langue).reponses;
  const { mere } = s;
  if (mere === null) {
    const indetermine = web.niveau === "non déterminé";
    const enSuspens = indetermine && web.raison === "mere-non-trouvee";
    return [
      nomme ? t.plusieursSansMere([nomDansLaPhrase(s.nom, langue)], enSuspens) : t.sansMere(enSuspens),
      // Its own headquarters is enough: outside the Union, whatever stands above it.
      ...(!indetermine && web.horsUE === true ? [t.siegeSuffit] : []),
    ];
  }
  const qui = nomme ? nomDansLaPhrase(s.nom, langue, true) : null;
  if (mere === "sommet") return s.nature === null ? [t.sommet(qui)] : [];
  const ou = dansLePays(mere.pays, langue);
  if (ou === null) return [];
  if (mere.nom === null) return [t.mereSansNom(ou)];
  const nom = nomDansLaPhrase(mere.nom, langue);
  const memePays = mere.pays === s.pays;
  // A public body or a foundation controls a company: it is no « parent company ».
  if (mere.nature !== null) {
    const quoi = natures[mere.nature];
    return memePays
      ? [t.controle(t.organisme(nom, quoi, null)), t.controleMemePays(ou)]
      : [t.controle(t.organisme(nom, quoi, ou))];
  }
  return [memePays ? t.mereMemePays(qui, nom, ou) : t.mereAilleurs(qui, nom, ou)];
}

/** What stands above an operator, in the words of the sentences that say how well it is proven. */
const auDessus = (s: SocieteVue): "mere" | "controle" | "sommet" | "nature" =>
  s.mere === "sommet"
    ? s.nature === null
      ? "sommet"
      : "nature"
    : s.mere === null || s.mere.nature === null
      ? "mere"
      : "controle";

/**
 * How well the answer is proven, and what holds it back. The collection holds a site for « confirmé » outside the Union
 * as soon as one proof is: its operator's own headquarters may have two sources while the link with the parent has one
 * (pipeline/classement.ts). The sentences then say which facts have two, never « each of them ».
 */
function phrasesDuNiveau(web: Web, societes: readonly SocieteVue[], langue: Langue): string[] {
  const t = dictionnaire(langue).reponses.site;
  const [seule] = societes;
  if (web.niveau === "non déterminé" || seule === undefined) return [];
  if (web.niveau === "probable") {
    // Without its second measurement of the day, nothing is better than « probable », whatever its sources.
    if (web.controle === null) return [t.probable.mesure];
    if (societes.length > 1) return [t.probable.plusieurs];
    return [
      web.exploitants.some((e) => e.niveauSociete !== "confirmé") ? t.probable.siege : t.probable[auDessus(seule)],
    ];
  }
  if (societes.every((s) => s.mere !== null) && web.exploitants.every((e) => e.niveau === "confirmé"))
    return [t.confirme];
  if (societes.length > 1) return [t.confirmeParUn];
  return [t.confirmeParLeSiege, ...(seule.mere === null ? [] : [t.celaSuffit, t.uneSource[auDessus(seule)]])];
}

/** The answer of a site's page: who serves it, what stands behind a delivery network, who owns that operator, the rest. */
type ReponseDuSite = { premiere: string; cdn: string | null; mere: string[]; reste: string[] };
function reponseDuSite(r: Site, langue: Langue): ReponseDuSite {
  const t = dictionnaire(langue).reponses.site;
  const { domaine, nomWeb, web } = r;
  const seul = (premiere: string): ReponseDuSite => ({ premiere, cdn: null, mere: [], reste: [] });
  if (web === null) return seul(t.sansMesure(domaine));
  switch (web.etat) {
    case "nxdomain":
      return seul(t.nxdomain(nomWeb));
    case "nodata":
      return seul(t.nodata(nomWeb));
    case "echec":
      return seul(t.echec(nomWeb));
    case "ok":
      break;
    default: {
      const jamais: never = web.etat;
      return jamais;
    }
  }
  const roles = parRole(web.exploitants);
  const societes = societesDe(web);
  const inconnu = web.exploitants.some((e) => e.societe === null);
  const [seule, ...autres] = societes;
  if (seule === undefined) {
    if (web.raison === "adresse-incomplete") return seul(t.incomplet(domaine));
    return seul(inconnu ? t.sansSociete(domaine) : t.sansAdresse(nomWeb));
  }
  // Two measurements that do not give the same answer: the operator is not settled, nothing is said above it.
  if (web.raison === "desaccord")
    return {
      ...seul(
        t.desaccord(
          domaine,
          societes.map((s) => nomDansLaPhrase(s.nom, langue)),
        ),
      ),
      mere: [t.desaccordSuite],
    };
  // The country is said once, with the parent's, when both headquarters are in the same one.
  const uneFois = autres.length === 0 && mereDuMemePays(seule) !== null && dansLePays(seule.pays, langue) !== null;
  const premiere = t.phrase(
    domaine,
    roles.map(([role, liste]) => t.roles[role](uneFois ? nomDansLaPhrase(seule.nom, langue) : nommer(liste, langue))),
  );
  // Behind one delivery network, and nothing else seen: the host is not observable.
  const cdn = autres.length === 0 && !inconnu && roles.length === 1 && roles[0]?.[0] === "diffusé par" ? t.cdn : null;
  const indetermine = web.niveau === "non déterminé";
  const sansMere = societes.filter((s) => s.mere === null).map((s) => nomDansLaPhrase(s.nom, langue));
  const deChacun =
    sansMere.length > 0
      ? [t.plusieursSansMere(sansMere, indetermine && web.raison === "mere-non-trouvee")]
      : societes.some((s) => s.mere !== "sommet")
        ? [t.plusieursMeres]
        : [];
  return {
    premiere,
    cdn,
    mere: autres.length === 0 ? phrasesDeLaMere(seule, web, cdn !== null, langue) : deChacun,
    reste: [
      ...(inconnu ? [t.autreReseau(indetermine && web.raison === "exploitant-inconnu")] : []),
      ...(web.raison === "adresse-incomplete" ? [t.incomplet(domaine)] : []),
      ...(web.raison === "sources-insuffisantes" ? [t.insuffisant] : []),
      ...phrasesDuNiveau(web, societes, langue),
    ],
  };
}

/** Who serves a site, who owns that company, and how well it is proven. */
export function phrasesDuSite(r: Site, langue: Langue): string[] {
  const { premiere, cdn, mere, reste } = reponseDuSite(r, langue);
  return [premiere, ...(cdn === null ? [] : [cdn]), ...mere, ...reste];
}

/**
 * Who serves a site and what stands above that operator, in one short sentence: with the parent's name, then without it.
 * It never stops at the operator's own country when its parent is elsewhere, or not known.
 */
function phrasesCourtes(domaine: string, role: ExploitantVu["role"], s: SocieteVue, langue: Langue): string[] {
  const t = dictionnaire(langue).reponses.site;
  const { court } = t;
  const nom = nomDansLaPhrase(s.nom, langue);
  const pays = nomPays(s.pays, langue);
  const qui = pays === null ? nom : court.pays(nom, pays);
  const dire = (texte: string) => t.phrase(domaine, [t.roles[role](texte)]);
  const { mere } = s;
  if (mere === null) return [dire(court.sansMere(qui))];
  if (mere === "sommet") return [];
  const ou = dansLePays(mere.pays, langue);
  if (ou === null) return [];
  const nomMere = mere.nom === null ? null : nomDansLaPhrase(mere.nom, langue);
  if (mere.nature !== null) return nomMere === null ? [] : [dire(court.controle(qui, nomMere))];
  return [...(nomMere === null ? [] : [dire(court.mere(qui, nomMere, ou))]), dire(court.mereSansNom(qui, ou))];
}

/**
 * The description of a site's page: who serves it, who owns that operator and how well it is proven; for a name that
 * leads to no operator, the answer itself; without a measurement, what the page is about. A doubt is never left out.
 */
export function descriptionDuSite(r: Site, langue: Langue): string {
  const d = dictionnaire(langue);
  const generale = d.radiographie.description(r.domaine);
  const { web } = r;
  if (web === null) return generale;
  const { court } = d.reponses.site;
  const { premiere, cdn, mere } = reponseDuSite(r, langue);
  const [seule, ...autres] = web.etat === "ok" ? societesDe(web) : [];
  if (seule === undefined) return quiTient([premiere, generale]);
  if (web.raison === "desaccord") return quiTient([enSuite(premiere, ...mere), court.desaccord(r.domaine), generale]);
  const niveau = court.niveaux[web.niveau];
  if (autres.length > 0) {
    // « Below » means nothing in a page of results.
    const meres = [seule, ...autres].some((s) => s.mere !== "sommet") ? court.plusieurs : null;
    return quiTient([
      enSuite(premiere, niveau, meres, court.suite),
      enSuite(premiere, niveau, meres),
      enSuite(premiere, niveau),
      generale,
    ]);
  }
  // The doubt is said once: the sentence of a parent that was not found already ends with it.
  const dit = web.niveau === "non déterminé" && web.raison === "mere-non-trouvee" ? null : niveau;
  const cache = cdn === null ? null : court.cdn;
  const courtes =
    seule.mere === "sommet"
      ? [premiere]
      : phrasesCourtes(r.domaine, web.exploitants[0]?.role ?? "hébergé par", seule, langue);
  return quiTient([
    enSuite(premiere, cdn, ...mere, dit, court.suite),
    enSuite(premiere, cdn, ...mere, dit),
    ...courtes.flatMap((phrase) => [
      ...(cache === null ? [] : [enSuite(phrase, niveau, cache)]),
      enSuite(phrase, niveau),
    ]),
    generale,
  ]);
}

/** How many domains a company serves, and how many are the State's (null: the day's perimeter was not read). */
export type NombresServis = { domaines: number; etat: number | null };

/** « OVH SAS sert 20 984 domaines d’organismes publics, dont 216 de l’État. » */
const phraseDuService = (nom: string, { domaines, etat }: NombresServis, langue: Langue): string =>
  dictionnaire(langue).reponses.societe.sert(
    nomDansLaPhrase(nom, langue, true),
    compte(domaines, langue),
    compte(etat ?? 0, langue, domaines),
  );

/** Where a company's headquarters is, and what stands above it. */
function phrasesDuGroupe(s: SocieteVue, langue: Langue): string[] {
  const { societe: t, site, natures } = dictionnaire(langue).reponses;
  const { mere } = s;
  const ou = dansLePays(s.pays, langue);
  if (mere === "sommet") {
    if (s.nature !== null) return [t.organisme(natures[s.nature], ou)];
    return [ou === null ? site.sommet(null) : t.sommet(ou)];
  }
  if (mere === null) return ou === null ? [site.sansMere(false)] : [t.siege(ou), t.sansMere];
  const siege = ou === null ? [] : [t.siege(ou)];
  const ouMere = dansLePays(mere.pays, langue);
  if (ou === null || ouMere === null) return siege;
  if (mere.nom === null) return [...siege, t.mereSansNom(ouMere)];
  const nom = nomDansLaPhrase(mere.nom, langue);
  const memePays = mere.pays === s.pays;
  if (mere.nature !== null) {
    const quoi = natures[mere.nature];
    return memePays
      ? [site.controle(site.organisme(nom, quoi, null)), site.controleMemePays(ou)]
      : [...siege, t.controle(site.organisme(nom, quoi, ouMere))];
  }
  return memePays ? [site.mereMemePays(null, nom, ou)] : [...siege, t.mereAilleurs(nom, ouMere)];
}

/** What a company serves, where its headquarters is, and who owns it. */
export function phrasesDeLaSociete(
  cle: string,
  societes: IndexSocietes,
  nombres: NombresServis,
  langue: Langue,
): string[] {
  const vue = societeVue(cle, societes);
  if (vue === null) return [];
  return [
    phraseDuService(vue.nom, nombres, langue),
    ...(nombres.domaines === 1 ? [] : [dictionnaire(langue).reponses.societe.couches]),
    ...phrasesDuGroupe(vue, langue),
  ];
}

/** The same in few words, when its parent company has its headquarters elsewhere, or is not known. */
function groupeEnBref(s: SocieteVue, langue: Langue): string[] {
  const { court } = dictionnaire(langue).reponses.societe;
  const ou = dansLePays(s.pays, langue);
  if (ou === null || s.mere === "sommet") return [];
  if (s.mere === null) return [court.sansMere(ou)];
  const ouMere = dansLePays(s.mere.pays, langue);
  return ouMere === null || s.mere.nature !== null || s.mere.pays === s.pays ? [] : [court.mereAilleurs(ou, ouMere)];
}

/**
 * The description of a company's page: what it serves, where its headquarters is, who owns it. Its own headquarters alone
 * would say something else than the page when its parent's is elsewhere, or not known: rather fewer numbers than that.
 */
export function descriptionDeLaSociete(
  cle: string,
  societes: IndexSocietes,
  nombres: NombresServis,
  langue: Langue,
): string {
  const vue = societeVue(cle, societes);
  if (vue === null) return "";
  const { couches } = dictionnaire(langue).reponses.societe;
  const service = phraseDuService(vue.nom, nombres, langue);
  const sansEtat = phraseDuService(vue.nom, { ...nombres, etat: null }, langue);
  const groupe = phrasesDuGroupe(vue, langue);
  const bref = groupeEnBref(vue, langue);
  return quiTient([
    enSuite(service, ...groupe),
    ...bref.map((phrase) => enSuite(service, phrase)),
    enSuite(sansEtat, ...groupe),
    ...bref.map((phrase) => enSuite(sansEtat, phrase)),
    ...(nombres.domaines === 1 ? [] : [enSuite(service, couches)]),
    service,
    sansEtat,
  ]);
}

type ChiffresDuPays = { domaines: number; domainesEtat: number };
type ExploitantsDuPays = readonly (readonly [string, Pick<SocieteIndex, "nom" | "domaines">])[];

/**
 * The operators of a country, in one sentence: the only one, all of them up to three, or those that serve the most: three at
 * most, and never one whose number the next one equals.
 */
function phraseDesExploitants(liste: ExploitantsDuPays, unite: "domaines" | "sites", langue: Langue): string[] {
  const t = dictionnaire(langue).reponses.pays;
  const rangs = [...liste]
    .sort(([, a], [, b]) => b.domaines - a.domaines || (a.nom < b.nom ? -1 : 1))
    .map(([, { nom, domaines: n }]) => ({ nom, n, texte: formats(langue).nombre(n) }));
  const [seul] = rangs;
  if (seul === undefined) return [];
  if (rangs.length === 1) return [t.seul(nomDansLaPhrase(seul.nom, langue))];
  const enListe = rangs.map((r) => ({ ...r, nom: nomDansUneListe(r.nom, langue) }));
  if (rangs.length <= 3) return [t.tousLesNoms(enListe, unite)];
  const tete = [3, 2, 1].find((k) => (rangs[k - 1]?.n ?? 0) > (rangs[k]?.n ?? 0));
  if (tete === undefined) return [];
  return [
    tete === 1
      ? t.premier(nomDansLaPhrase(seul.nom, langue, true), seul.texte)
      : t.premiers(enListe.slice(0, tete), unite),
  ];
}

/** The domains that go through an operator whose retained headquarters is in a country, and who serves the most. */
export function phrasesDuPays(
  code: string,
  { domaines, domainesEtat }: ChiffresDuPays,
  liste: ExploitantsDuPays,
  langue: Langue,
): string[] {
  const { pays: t, societe } = dictionnaire(langue).reponses;
  const ou = dansLePays(code, langue);
  if (ou === null) return [];
  if (domaines === 0) return [t.aucun(ou)];
  return [
    t.phrase(compte(domaines, langue), compte(domainesEtat, langue, domaines), ou),
    ...phraseDesExploitants(liste, "domaines", langue),
    ...(domaines === 1 ? [] : [liste.length < 2 ? societe.couches : t.couches]),
    // Their numbers, in the table under it, then add up to more than the country's.
    ...(liste.reduce((somme, [, s]) => somme + s.domaines, 0) > domaines ? [t.plusieursFois] : []),
  ];
}

/** The description of a country's page: how many domains, then its operators, or what the page gives besides. */
export function descriptionDuPays(
  code: string,
  { domaines, domainesEtat }: ChiffresDuPays,
  liste: ExploitantsDuPays,
  langue: Langue,
): string {
  const { pays: t, societe } = dictionnaire(langue).reponses;
  const ou = dansLePays(code, langue);
  if (ou === null) return "";
  if (domaines === 0) return t.aucun(ou);
  const phrase = t.phrase(compte(domaines, langue), compte(domainesEtat, langue, domaines), ou);
  const suite = liste.length > 1 ? [t.suite] : domaines > 1 ? [societe.couches] : [];
  return quiTient([
    enSuite(phrase, ...phraseDesExploitants(liste, "domaines", langue)),
    enSuite(phrase, ...suite),
    phrase,
  ]);
}

/**
 * The State's own sites that go through an operator whose retained headquarters is in a country, for a question on them:
 * out of those that answer, as the headline figure counts them, each for the operator that serves it.
 */
export function phrasesDesSitesDeLEtat(
  code: string,
  sites: readonly DomaineServi[],
  societes: IndexSocietes,
  langue: Langue,
): string[] {
  const ou = dansLePays(code, langue);
  const repondent = sites.filter((s) => s.motif !== "ne-repond-pas");
  if (ou === null || repondent.length === 0) return [];
  const ici = groupesDe(
    repondent.filter((s) => s.societe !== null && societes.get(s.societe)?.paysRetenu === code),
    societes,
  );
  const n = ici.reduce((somme, g) => somme + g.domaines.length, 0);
  return [
    majuscule(
      dictionnaire(langue).reponses.etat.phrase(
        compte(n, langue, repondent.length),
        compte(repondent.length, langue).texte,
        ou,
      ),
    ),
    ...phraseDesExploitants(
      ici.map((g) => [g.societe ?? "", { nom: g.nom ?? "", domaines: g.domaines.length }] as const),
      "sites",
      langue,
    ),
  ];
}

/** Where the retained headquarters are, in the headline's own halves: France, the rest of the Union, outside it. */
const LIEUX = [
  ["france", ["France"]],
  ["ue", ["UE hors France"]],
  ["horsUE", ["Europe hors UE", "hors d'Europe"]],
] as const satisfies readonly (readonly [string, readonly Categorie[]])[];
type Lieu = (typeof LIEUX)[number][0];
/** How many sites have their retained headquarters in each place, those it is not known for, those that do not answer. */
type Zones = Record<Lieu, number> & { inconnus: number; muets: number };

/** The zones of a list of measured sites; `muet`: it does not answer. */
function zonesDe(sites: readonly { categorie: Categorie; muet: boolean }[]): Zones {
  const de = (categories: readonly Categorie[]) =>
    sites.filter((s) => !s.muet && categories.includes(s.categorie)).length;
  const [france, ue, horsUE] = [de(LIEUX[0][1]), de(LIEUX[1][1]), de(LIEUX[2][1])];
  const muets = sites.filter((s) => s.muet).length;
  return { france, ue, horsUE, muets, inconnus: sites.length - muets - france - ue - horsUE };
}

/** The places that hold some of them, each with its words: « hors de l’Union » alone only follows the Union. */
function lieuxDe(z: Zones, langue: Langue): { ou: string; n: number; lieu: Lieu }[] {
  const { lieux } = dictionnaire(langue).reponses.sieges;
  return LIEUX.flatMap(([lieu]) => {
    const ou =
      lieu === "france"
        ? lieux.france
        : lieu === "ue"
          ? z.france > 0
            ? lieux.ue
            : lieux.ueSansLaFrance
          : z.ue > 0
            ? lieux.horsUE
            : lieux.horsUESeul;
    return z[lieu] === 0 ? [] : [{ ou, n: z[lieu], lieu }];
  });
}
/** The same place at the end of a sentence: without the comma that encloses « outside France ». */
const enFin = (ou: string): string => ou.replace(/,$/, "");

/**
 * Where the retained headquarters are, for more than one site; then those it is not known for, then those that do not
 * answer. `part`: the share of those outside the Union, written beside their number.
 */
function phrasesDesZones(z: Zones, langue: Langue, part: string | null = null): string[] {
  const lieux = lieuxDe(z, langue).map(({ ou, n, lieu }) => ({ ou, n, part: lieu === "horsUE" ? part : null }));
  return phrasesDesLieux(lieux, z, langue);
}
function phrasesDesLieux(
  lieux: readonly { ou: string; n: number; part: string | null }[],
  { inconnus, muets }: Pick<Zones, "inconnus" | "muets">,
  langue: Langue,
): string[] {
  const t = dictionnaire(langue).reponses.sieges;
  const [premier, second] = lieux;
  const total = inconnus + muets + lieux.reduce((somme, { n }) => somme + n, 0);
  if (muets === total) return [t.muets(compte(total, langue), true)];
  const sieges =
    premier === undefined
      ? [t.aucun]
      : premier.n === total
        ? [t.tous(enFin(premier.ou), total)]
        : total === 2 && second !== undefined
          ? [t.lUnLAutre(enFin(premier.ou), second.ou)]
          : [t.phrase(lieux.map(({ ou, n, part }, i) => t.lieu(ou, compte(n, langue, total), i === 0, part)))];
  // Each of these numbers is alone in its sentence.
  return [
    ...sieges,
    ...(premier === undefined || inconnus === 0 ? [] : [t.inconnus(compte(inconnus, langue))]),
    ...(muets === 0 ? [] : [t.muets(compte(muets, langue), false)]),
  ];
}

type Sites = readonly Pick<DomaineServi, "societe" | "categorie" | "motif">[];

/** Whose sites they are: a ministry's own (« ses »), those of all of them, on their page (« leurs ») or named elsewhere. */
type DeQui = "ses" | "leurs" | "ministeres";

/**
 * Who serves a group of sites: the operator that serves strictly more of them than any other, the only one, or the two
 * that come first together. When as many sites have an operator that is not known, their number alone, rather than
 * something false.
 */
function phrasesDuPremier(domaines: Sites, groupes: readonly Groupe[], de: DeQui, langue: Langue): string[] {
  const t = dictionnaire(langue).reponses.sieges;
  const total = compte(domaines.length, langue);
  const { montres: rangs } = rangsDesExploitants(groupes.filter((g) => g.nom !== null));
  const nomDe = (r: Rang, debut: boolean) => nomDansLaPhrase(r.nom ?? "", langue, debut);
  const [tete] = rangs;
  if (total.n === 1) return [t.unSeul(tete === undefined ? null : nomDe(tete, false))];
  const nombre = de === "ses" ? [] : [t.mesures(de, total.texte)];
  // A site that does not answer has no operator; one that answers from a network of no known company has one.
  const sansNom = domaines.filter((x) => x.societe === null && x.motif !== "ne-repond-pas").length;
  if (tete === undefined || sansNom >= tete.sites) return [t.mesures(de, total.texte)];
  if (tete.sites === total.n)
    return de === "ses" ? [t.seulExploitant(total, nomDe(tete, false))] : [...nombre, t.tousServis(nomDe(tete, true))];
  const premiers = rangs.filter((r) => r.sites === tete.sites);
  const { texte: sites } = compte(tete.sites, langue, total.n);
  if (premiers.length === 1) return [...nombre, t.premier(de, total.texte, nomDe(tete, true), sites)];
  if (premiers.length === 2)
    return [
      ...nombre,
      t.exAequo(
        de,
        total.texte,
        premiers.map((r, i) => nomDe(r, i === 0)),
        sites,
        rangs.length === 2 && sansNom === 0,
      ),
    ];
  return de === "ses" ? [t.aucunPremier(total.texte)] : nombre;
}

/**
 * The sites of a ministry, or of all of them: the operator that serves the most, the retained headquarters of those that
 * serve them, the sites it is not known for, then those that do not answer.
 */
export function phrasesDesSites(
  domaines: Sites,
  groupes: readonly Groupe[],
  langue: Langue,
  de: DeQui = "ses",
): string[] {
  const t = dictionnaire(langue).reponses.sieges;
  const [premier, ...autres] = domaines;
  if (premier === undefined) return [];
  const debut = phrasesDuPremier(domaines, groupes, de, langue);
  const z = zonesDe(domaines.map(({ categorie, motif }) => ({ categorie, muet: motif === "ne-repond-pas" })));
  if (autres.length > 0) return [...debut, ...phrasesDesZones(z, langue)];
  const [lieu] = lieuxDe(z, langue);
  if (z.muets === 1) return [...debut, t.muetSeul];
  if (lieu !== undefined) return [...debut, t.un(enFin(lieu.ou))];
  // The operator was just named: only its parent is missing.
  return [...debut, premier.societe === null ? t.inconnu : t.inconnuSansMere];
}

/** A sentence after a colon: its first letter is a small one, unless it begins an operator's name (« OVH SAS »). */
function apresDeuxPoints(phrase: string, noms: readonly string[], langue: Langue): string {
  const nom = noms.find((n) => phrase.startsWith(`${nomDansLaPhrase(n, langue, true)} `));
  return nom === undefined
    ? `${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`
    : `${nomDansLaPhrase(nom, langue)}${phrase.slice(nomDansLaPhrase(nom, langue, true).length)}`;
}

/**
 * The description of a ministry's page: its name, who serves the most of its sites (the number of its sites alone when
 * the operator's name is too long for a description), what the page gives besides.
 */
export function descriptionDuMinistere(
  nom: string,
  domaines: Sites,
  groupes: readonly Groupe[],
  langue: Langue,
): string {
  const d = dictionnaire(langue);
  const t = d.reponses.sieges;
  const [premiere = "", seconde = ""] = phrasesDesSites(domaines, groupes, langue);
  const page = (phrase: string) =>
    d.ministeres.descriptionPage(
      nom,
      apresDeuxPoints(
        phrase,
        groupes.flatMap((g) => g.nom ?? []),
        langue,
      ),
    );
  const dite = page(premiere);
  const suite = domaines.length === 1 ? t.suiteUn : t.suite;
  const sansNom = domaines.length === 1 ? t.unSeul(null) : t.mesures("ses", compte(domaines.length, langue).texte);
  return quiTient([`${dite} ${seconde}`, `${dite} ${suite}`, dite, `${page(sansNom)} ${suite}`]);
}

/** A territory's sites by the place of the retained headquarters, as the collection counted them. */
const zonesDuTerritoire = (r: Repartition): Zones => ({
  france: r.france,
  ue: r.ueHorsFrance,
  horsUE: r.horsUE,
  inconnus: r.nonDetermine,
  muets: r.neRepondPas,
});
/** The share of its sites outside the Union; none under the number of sites from which the map gives one. */
const partDuTerritoire = (r: Repartition, langue: Langue): string | null => {
  const part = r.total < SEUIL_PEU_DE_DOMAINES ? null : pourcentDesSites(r);
  if (part === null) return null;
  return formats(langue).pourcent(part, Number.isInteger(part) ? 0 : 1);
};

/** The operator that serves the most sites of a territory, when the day's index gives it. */
export type PremierDuTerritoire = { nom: string; sites: number };

/**
 * The local authorities' sites of a territory (« en Bretagne »), or of the whole country (null): who serves the most,
 * then where the retained headquarters are, with the share of those outside the Union that the map shows.
 */
export function phrasesDuTerritoire(
  ou: string | null,
  r: Repartition | null,
  langue: Langue,
  premier: PremierDuTerritoire | null = null,
): string[] {
  if (r === null || r.total === 0) return [];
  const { territoire: t, sieges } = dictionnaire(langue).reponses;
  const lieu = majuscule(ou ?? t.france);
  const total = compte(r.total, langue);
  const z = zonesDuTerritoire(r);
  if (r.total === 1) {
    const [seul] = lieuxDe(z, langue);
    return [
      t.unSeul(lieu),
      z.muets === 1 ? sieges.muetSeul : seul === undefined ? sieges.inconnuSeul : sieges.phrase([enFin(seul.ou)]),
    ];
  }
  const nom = premier === null ? "" : nomDansLaPhrase(premier.nom, langue);
  return [
    premier === null
      ? t.mesures(lieu, total.texte)
      : premier.sites === r.total
        ? t.tousServis(lieu, total, nom)
        : t.premier(lieu, total.texte, nom, compte(premier.sites, langue, r.total).texte),
    ...phrasesDesZones(z, langue, partDuTerritoire(r, langue)),
  ];
}

/**
 * What a commune's page says first: how many sites, then where the retained headquarters are, each of the five places
 * by its name (a commune has few sites), those it is not known for, and those that do not answer.
 */
export function phrasesDeLaCommune(parts: readonly (readonly [PartDeSites, number])[], langue: Langue): string[] {
  const { reponses, territoires } = dictionnaire(langue);
  const { resume } = territoires;
  const de = (part: PartDeSites) => parts.find(([p]) => p === part)?.[1] ?? 0;
  const total = parts.reduce((somme, [, n]) => somme + n, 0);
  if (total === 0) return [];
  const lieux = parts.flatMap(([part, n]) =>
    part === "non déterminé" || part === "ne répond pas" ? [] : [{ ou: resume.lieux[part], n, part: null }],
  );
  const [seul] = lieux;
  const zones = { inconnus: de("non déterminé"), muets: de("ne répond pas") };
  return [
    resume.sites(total, compte(total, langue).texte),
    ...(total > 1
      ? phrasesDesLieux(lieux, zones, langue)
      : [
          seul !== undefined
            ? resume.un(seul.ou)
            : zones.muets === 1
              ? reponses.sieges.muetSeul
              : reponses.sieges.inconnuSeul,
        ]),
  ];
}

/**
 * The description of a territory's page: its name as its title says it (a région and a département may have the same),
 * the number of its sites, then where the retained headquarters are, in the page's own words when they fit.
 */
export function descriptionDuTerritoire(nom: string, r: Repartition | null, langue: Langue): string {
  const d = dictionnaire(langue);
  const generale = d.territoires.descriptionPage(nom);
  if (r === null || r.total === 0) return generale;
  const { territoire: t, sieges } = d.reponses;
  const debut = t.description(nom, compte(r.total, langue));
  const [, ...suite] = phrasesDuTerritoire("", r, langue);
  const lieux = lieuxDe(zonesDuTerritoire(r), langue);
  const courts = lieux.map(({ ou, n }, i) => sieges.lieu(ou, compte(n, langue, r.total), i === 0, null));
  return quiTient([
    enSuite(debut, ...suite),
    enSuite(debut, suite[0]),
    ...(courts.length < 2 ? [] : [enSuite(debut, sieges.phrase(courts)), enSuite(debut, t.zones(courts))]),
    generale,
  ] as [string, ...string[]]);
}

/** The sum of the régions' figures: the whole country (each domain is counted in one région only). */
export function sommeDesRepartitions(parts: Iterable<Repartition>): Repartition {
  const somme = { ...REPARTITION_VIDE };
  for (const r of parts) for (const cle of Object.keys(somme) as (keyof Repartition)[]) somme[cle] += r[cle];
  return somme;
}

/**
 * The online services of the list: the operator that serves the most of them, the retained headquarters, those it is not
 * known for, those that do not answer, those that are not measured. Each service counts once for each of its operators.
 */
export function phrasesDesDemarches(
  demarches: readonly Pick<DemarcheServie, "mesure">[],
  societes: IndexSocietes,
  langue: Langue,
): string[] {
  const total = demarches.length;
  if (total < 2) return [];
  const { demarches: t, sieges } = dictionnaire(langue).reponses;
  const ecrit = (n: number) => compte(n, langue, total);
  const mesurees = demarches.flatMap(({ mesure }) => mesure ?? []);
  const repondent = mesurees.filter((m) => m.etat === "ok");
  const servies = new Map<string, number>();
  for (const cle of repondent.flatMap((m) => [...new Set(m.societes)])) servies.set(cle, (servies.get(cle) ?? 0) + 1);
  const [tete, second] = [...servies].sort(([, a], [, b]) => b - a);
  const nom = tete === undefined ? undefined : societes.get(tete[0])?.nom;
  const sansNom = repondent.filter((m) => m.societes.length === 0).length;
  const z = zonesDe(mesurees.map(({ categorie, etat }) => ({ categorie, muet: etat !== "ok" })));
  const lieux = lieuxDe(z, langue);
  const nonMesurees = total - mesurees.length;
  return [
    t.total(ecrit(total).texte),
    ...(tete !== undefined && nom !== undefined && tete[1] > Math.max(second?.[1] ?? 0, sansNom)
      ? [t.premier(nomDansLaPhrase(nom, langue, true), ecrit(tete[1]).texte)]
      : []),
    ...(lieux.length === 0 ? [] : [sieges.phrase(lieux.map(({ ou, n }, i) => t.lieu(ou, ecrit(n), i === 0)))]),
    ...(z.inconnus === 0 ? [] : [t.inconnues(compte(z.inconnus, langue))]),
    ...(z.muets === 0 ? [] : [t.muettes(compte(z.muets, langue))]),
    ...(nonMesurees === 0 ? [] : [t.nonMesurees(compte(nonMesurees, langue))]),
  ];
}

/** The companies and public bodies of the day, and where their retained headquarters are. */
export function phrasesDesSocietes(societes: IndexSocietes, langue: Langue): string[] {
  const t = dictionnaire(langue).reponses.societes;
  const de = (...categories: Categorie[]) =>
    compte([...societes.values()].filter((s) => categories.includes(s.categorie)).length, langue, societes.size);
  const inconnues = de("non déterminé");
  return [
    t.phrase(compte(societes.size, langue).texte),
    t.sieges(de("France").texte, de("UE hors France").texte, de("Europe hors UE", "hors d'Europe").texte),
    ...(inconnues.n === 0 ? [] : [t.sansMere(inconnues)]),
  ];
}

/** What the day's collection asked, when the state says it. */
export function phrasesDeLaQualite(q: Pick<Qualite, "date" | "couverture" | "echecs">, langue: Langue): string[] {
  const t = dictionnaire(langue).reponses.qualite;
  const { dateDite, nombre, pourcent } = formats(langue);
  const { nomsMesures, pourcent: part } = q.couverture;
  return [
    ...(nomsMesures === null || part === null
      ? []
      : [
          t.mesures(
            dateDite(q.date),
            nombre(nomsMesures),
            part === 100 ? null : pourcent(part, Number.isInteger(part) ? 0 : 2),
          ),
          ...(q.echecs.pourcent === null ? [] : [t.echecs(pourcent(q.echecs.pourcent))]),
        ]),
    t.suite,
  ];
}

/** Who a signature's keys name, as a sentence says them; a network of no known company once, whatever their number. */
function nomsDes(cles: readonly string[], nommerLa: (cle: string) => string | null, langue: Langue): string {
  const t = dictionnaire(langue).reponses.recent;
  const noms = cles.map((cle) => {
    const nom = nommerLa(cle);
    return nom === null ? t.reseauInconnu : nomDansLaPhrase(nom, langue);
  });
  return t.noms([...new Set(noms)]);
}

/** One change of operator, in two sentences: who served that layer, and who serves it since. */
function phraseDUnChangement(c: Changement, nommerLa: (cle: string) => string | null, langue: Langue): string {
  const t = dictionnaire(langue).reponses.recent;
  const avant = nomsDes(operateurs(c.avant), nommerLa, langue);
  const apres = nomsDes(operateurs(c.apres), nommerLa, langue);
  switch (c.couche) {
    case "adresses": {
      // The last field of the signature: the delivery network, when one answers for the site.
      const role = (signature: string) => ((signature.split("|")[3] ?? "") === "" ? "hébergé" : "diffusé");
      return t.site(avant, apres, [role(c.avant), role(c.apres)]);
    }
    case "serveursDeNoms":
      return t.serveurs(avant, apres);
    case "messagerie":
      return t.courriel(avant, apres);
    default: {
      const jamais: never = c.couche;
      return jamais;
    }
  }
}

/** Up to this number, the domains that changed on the same day are named; more of them are counted. */
const DOMAINES_NOMMES = 3;

/**
 * The line of the last change of operator: one domain's own (`seul`), or that of a group's domains; the link is the
 * page's. Several on the same day: the layers of the page's domain, or the domains, by their names or by their number.
 */
export function phraseDuDernierChangement(
  { date, changements }: DernierChangement,
  seul: boolean,
  nommerLa: (cle: string) => string | null,
  langue: Langue,
): string {
  const t = dictionnaire(langue).reponses.recent;
  const jour = formats(langue).dateDite(date);
  const [premier, ...autres] = changements;
  if (premier !== undefined && autres.length === 0) {
    const phrase = phraseDUnChangement(premier, nommerLa, langue);
    return t.changement(jour, seul ? phrase : t.pour(premier.domaine, phrase));
  }
  if (seul) return t.changements(jour, t.noms(changements.map((c) => t.couches[c.couche])));
  const domaines = [...new Set(changements.map((c) => c.domaine))];
  return t.changements(
    jour,
    domaines.length > DOMAINES_NOMMES ? t.plusieursDomaines(formats(langue).nombre(domaines.length)) : t.noms(domaines),
  );
}

/** The line of the last movement: the domains that came, and those that left. */
export function phraseDuDernierMouvement(
  { date, arrives, partis }: DernierMouvement,
  seul: boolean,
  langue: Langue,
): string {
  const ecrit = (n: number) => compte(n, langue, arrives + partis);
  return dictionnaire(langue).reponses.recent.mouvement(
    formats(langue).dateDite(date),
    ecrit(arrives),
    ecrit(partis),
    seul,
  );
}

/** What the proofs made of the home page's figure one day: said the same way wherever the figure is read over time. */
export function phraseDesPreuves({ date, avant, apres, sites }: EffetDesPreuves, langue: Langue, datee = true): string {
  const { dateDite, nombreDit, pourcent } = formats(langue);
  return dictionnaire(langue).historique.effetDesPreuves(
    datee ? dateDite(date) : null,
    pourcent(avant, 1),
    pourcent(apres, 1),
    nombreDit(sites),
    apres > avant,
  );
}
