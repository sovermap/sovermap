// The opening of the pages of data: the one to three facts of the cartouche under the title, and the sentences beside it. On
// the page of a ministry, a company, a country, a territory or a site alone, the first sentence is the answer, whole, with
// its subject named: the cartouche is seen at a glance, that sentence is read and quoted. After it, a fact that has its cell
// is left out of the sentences; when no cell can hold it without saying something false, the page's whole sentence says it
// (lib/donnees/phrases.ts, whose choices are read here, never made again).
// Pure: the page reads the files.
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { dansLePays } from "@/lib/i18n/lieux";
import { duMinistere, nomDansLaPhrase, nomDOnglet } from "@/lib/i18n/noms";
import type { DemarcheServie } from "./demarches";
import type { DomaineServi, Groupe, Rang } from "./ministeres";
import { siegeHorsUE } from "./pays";
import {
  type ChiffresDuPays,
  compte,
  type ExploitantsDuPays,
  lieuxDe,
  majuscule,
  type NombresServis,
  type Premier,
  partDuTerritoire,
  phraseDuService,
  phraseDuSiteSeul,
  phrasesDuTerritoire,
  premierDe,
  rangsDuPays,
  teteDesRangs,
  type Zones,
  zonesDe,
  zonesDuTerritoire,
} from "./phrases";
import type { Qualite } from "./qualite";
import { type Categorie, estHorsUE, type IndexSocietes, nomPays, type SocieteIndex, societeVue } from "./radiographie";
import type { SitesServis } from "./sites-servis";
import type { DomaineTerritoire, Repartition } from "./territoires";

/** One fact: what it is about, its value, and the words beside it. */
export type Case = {
  mot: string;
  valeur: string;
  /** How the value is drawn: a figure or a country, a name or words, the address of a site. */
  genre: "mesure" | "nom" | "adresse";
  precision?: string;
  horsUE?: true;
};
export type Ouverture = { cases: readonly Case[]; phrases: readonly string[] };
const RIEN: Ouverture = { cases: [], phrases: [] };

type Unite = "sites" | "domaines" | "demarches";
const mots = (langue: Langue) => dictionnaire(langue).reponses.cases;
const mesure = (mot: string, n: number, langue: Langue): Case => ({
  mot,
  valeur: formats(langue).nombre(n),
  genre: "mesure",
});
const nommee = (mot: string, valeur: string, precision?: string): Case => ({
  mot,
  valeur,
  genre: "nom",
  ...(precision === undefined ? {} : { precision }),
});
/** The longest name of an operator that a cell writes in full: beyond, its acronym when it has one. */
const NOM_MAX = 60;
const nomDeCase = (nom: string, langue: Langue) => nomDOnglet(nom, langue, NOM_MAX);

/** The operator that comes first, with what it serves; the two that come first together. */
function casePremier(noms: readonly string[], n: number, unite: Unite, seuls: boolean, langue: Langue): Case[] {
  const t = mots(langue);
  const [a, b] = noms.map((nom) => nomDeCase(nom, langue));
  if (a === undefined) return [];
  const servis = t.compte(formats(langue).nombre(n), n, unite);
  return [b === undefined ? nommee(t.premier, a, servis) : nommee(t.egalite(seuls), t.noms2(a, b), t.chacun(servis))];
}

/** Those whose retained headquarters is outside the Union: no cell while none is known. */
function caseHorsUE(z: Zones, unite: "sites" | "demarches", part: string | null, langue: Langue): Case[] {
  if (z.france + z.ue + z.horsUE === 0) return [];
  const t = mots(langue);
  const n = z.horsUE;
  const fait: Case = { mot: t.horsUE, valeur: t.compte(formats(langue).nombre(n), n, unite), genre: "mesure" };
  const [un, plusieurs] = t.preuve[unite];
  const precision = [...(part === null ? [] : [t.part(part)]), n === 1 ? un : plusieurs].join(", ");
  return [n === 0 ? fait : { ...fait, precision, horsUE: true }];
}

/** What the cell of the headquarters outside the Union leaves to say, for more than one site. */
function resteDesSieges(z: Zones, langue: Langue, enEurope: readonly string[] = []): string[] {
  const t = dictionnaire(langue).reponses.sieges;
  const total = z.france + z.ue + z.horsUE + z.inconnus + z.muets;
  const lieux = lieuxDe(z, langue);
  if (z.muets === total) return [t.muets(compte(total, langue), true, true)];
  const [seul] = lieux;
  const dedans = lieux.filter(({ lieu }) => lieu !== "horsUE");
  // Those outside the Union are in their cell, not in these sentences: what follows is then never « the others ».
  const debut = z.horsUE > 0;
  return [
    ...(seul === undefined
      ? [t.aucun]
      : dedans.length === 0
        ? []
        : seul.n === total
          ? [t.tous(seul.ou, total)]
          : [t.phrase(dedans.map(({ ou, n }, i) => t.lieu(ou, compte(n, langue, total), i === 0, null)))]),
    ...enEurope,
    ...(seul === undefined || z.inconnus === 0 ? [] : [t.inconnus(compte(z.inconnus, langue), debut)]),
    ...(z.muets === 0 ? [] : [t.muets(compte(z.muets, langue), false, debut)]),
  ];
}

/** All of the sites outside the Union, where no sentence names their operator: said as for the other places, or nothing is. */
function tousHorsUE(z: Zones, total: number, langue: Langue): string[] {
  const { tous } = dictionnaire(langue).reponses.sieges;
  return z.horsUE === total ? lieuxDe(z, langue).map(({ ou }) => tous(ou, total)) : [];
}

/** The country that gives a site its category: the retained one, or the operator's own when its parent was not found. */
type PaysDuSite = { pays: string; sansMere: boolean };
const paysDe = (s: Pick<SocieteIndex, "pays" | "paysRetenu">, langue: Langue): PaysDuSite | null => {
  const pays = nomPays(s.paysRetenu ?? s.pays, langue);
  return pays === null ? null : { pays, sansMere: s.paysRetenu === null };
};

/** The cell of the headquarters: without its parent, only the operator's own is known, and it is said so. */
function caseDuSiege({ pays, sansMere }: PaysDuSite, zone: string | null, langue: Langue): Case {
  const t = mots(langue);
  const precision = [...(zone === null ? [] : [zone]), ...(sansMere ? [t.sansMere] : [])].join(", ");
  return {
    mot: sansMere ? t.siegeSansMere : t.siege,
    valeur: pays,
    genre: "mesure",
    // The country is in blue with its words beside it.
    ...(precision === "" ? {} : { precision }),
    ...(zone === null ? {} : { horsUE: true }),
  };
}

/** One site alone: its address, its operator when the page knows it, its retained headquarters. */
function ouvertureDUnSite(
  {
    domaine,
    muet,
    categorie,
    horsUE,
    desaccord,
  }: { domaine: string; muet: boolean; categorie: Categorie; horsUE: boolean; desaccord: boolean },
  /** The operator's name, null when it was not found; left out when the page does not read it. */
  exploitant: { nom: string | null; pays: PaysDuSite | null; sansMere: boolean } | undefined,
  /** The sentence that says who serves it; null when the page does not know it. */
  tete: string | null,
  langue: Langue,
): Ouverture {
  const t = mots(langue);
  const { sieges, site: s } = dictionnaire(langue).reponses;
  const site: Case = { mot: t.site, valeur: domaine, genre: "adresse" };
  if (muet) return { cases: [site], phrases: [t.muet(domaine)] };
  const qui =
    exploitant === undefined
      ? []
      : [nommee(t.exploitant, exploitant.nom === null ? t.nonTrouve : nomDeCase(exploitant.nom, langue))];
  if (categorie === "non déterminé") {
    // The cause is said only when it is the day's own: two measures may also disagree, or the sources may not be enough.
    const phrases =
      exploitant?.nom === null
        ? [s.sansSociete(domaine)]
        : [
            ...(tete === null ? [] : [tete]),
            desaccord ? s.desaccordSuite : exploitant?.sansMere === true ? sieges.inconnuSansMere : sieges.inconnuSeul,
          ];
    return { cases: [site, ...qui, nommee(t.siege, t.nonConnu)], phrases };
  }
  const zone = dictionnaire(langue).radiographie.categories[categorie];
  const pays = exploitant?.pays ?? null;
  const siege: Case =
    pays === null
      ? { mot: t.siege, valeur: majuscule(zone), genre: "mesure", ...(horsUE ? { horsUE: true } : {}) }
      : caseDuSiege(pays, horsUE ? zone : null, langue);
  return {
    cases: [site, ...qui, siege],
    phrases: tete === null ? [] : [tete],
  };
}

/** The operator that serves the most of a ministry's sites, in one sentence: « OVH SAS sert 12 des 121 sites mesurés du… ». */
function teteDuMinistere(du: string, total: number, tete: Premier | { cas: "muets" }, langue: Langue): string {
  const t = dictionnaire(langue).reponses.tete;
  const quoi = t.ministere(du);
  const { texte } = compte(total, langue);
  const nom = (r: Rang, debut = true) => nomDansLaPhrase(r.nom ?? "", langue, debut);
  switch (tete.cas) {
    case "inconnu":
      return t.inconnu(texte, quoi);
    case "seul":
      return t.seul(nom(tete.rang), compte(total, langue), quoi);
    case "premier":
      return t.premier(nom(tete.rang), compte(tete.rang.sites, langue, total), texte, quoi);
    case "egalite":
      return t.egalite(
        tete.rangs.map((r, i) => nom(r, i === 0)),
        compte(tete.rangs[0]?.sites ?? 0, langue, total),
        texte,
        quoi,
      );
    case "aucun":
      return t.plusieurs(texte, quoi);
    case "muets":
      return t.muets(texte, quoi);
    default: {
      const jamais: never = tete;
      return jamais;
    }
  }
}

/** The sites of a ministry (`ministere`: its name), or of all of them (null): how many, who serves the most, how many outside the Union. */
export function ouvertureDesSites(
  domaines: readonly DomaineServi[],
  groupes: readonly Groupe[],
  societes: IndexSocietes,
  ministere: string | null,
  langue: Langue,
): Ouverture {
  const t = mots(langue);
  const du = ministere === null ? null : duMinistere(ministere, langue);
  const [premier, ...autres] = domaines;
  if (premier === undefined) return RIEN;
  if (autres.length === 0) {
    const { domaine, categorie, motif, societe: cle, desaccord = false } = premier;
    const societe = cle === null ? undefined : societes.get(cle);
    const { tete, site } = dictionnaire(langue).reponses;
    const nom = societe === undefined ? null : nomDansLaPhrase(societe.nom, langue);
    return ouvertureDUnSite(
      { domaine, categorie, muet: motif === "ne-repond-pas", horsUE: estHorsUE(categorie), desaccord },
      {
        nom: societe?.nom ?? null,
        // Several operators may serve a site: the country is this one's only when it gives the site its category.
        pays: societe?.categorie === categorie ? paysDe(societe, langue) : null,
        sansMere: societe !== undefined && motif === "mere-non-trouvee",
      },
      nom === null
        ? null
        : desaccord
          ? site.desaccord(domaine, [nom])
          : du === null
            ? null
            : tete.seulSite(domaine, du, nom),
      langue,
    );
  }
  const tete = premierDe(domaines, groupes);
  const z = zonesDe(domaines.map(({ categorie, motif }) => ({ categorie, muet: motif === "ne-repond-pas" })));
  const qui = (): Case[] => {
    switch (tete.cas) {
      case "inconnu":
        return [];
      case "seul":
        return [nommee(t.seul, nomDeCase(tete.rang.nom ?? "", langue))];
      case "premier":
        return casePremier([tete.rang.nom ?? ""], tete.rang.sites, "sites", false, langue);
      case "egalite":
        return casePremier(
          tete.rangs.map((r) => r.nom ?? ""),
          tete.rangs[0]?.sites ?? 0,
          "sites",
          tete.seuls,
          langue,
        );
      case "aucun":
        return [nommee(t.premier, t.aucun, t.plusieurs)];
      default: {
        const jamais: never = tete;
        return jamais;
      }
    }
  };
  return {
    cases: [mesure(t.sites, domaines.length, langue), ...qui(), ...caseHorsUE(z, "sites", null, langue)],
    phrases:
      du === null
        ? resteDesSieges(z, langue)
        : z.muets === domaines.length
          ? [teteDuMinistere(du, domaines.length, { cas: "muets" }, langue)]
          : [teteDuMinistere(du, domaines.length, tete, langue), ...resteDesSieges(z, langue)],
  };
}

/** The operator that serves the most sites of a territory, when the day's index gives it. */
export type PremierDuTerritoire = { nom: string; sites: number };

/** The local authorities' sites of a territory (« en Bretagne »), or of the whole country (null). */
export function ouvertureDuTerritoire(
  ou: string | null,
  r: Repartition | null,
  langue: Langue,
  premier: PremierDuTerritoire | null,
): Ouverture {
  // One site alone: the index does not name it, and the whole sentence says it.
  if (r === null || r.total < 2) return { cases: [], phrases: phrasesDuTerritoire(ou, r, langue) };
  const t = mots(langue);
  const z = zonesDuTerritoire(r);
  const { tete } = dictionnaire(langue).reponses;
  const total = compte(r.total, langue);
  // Without a first operator, the index does not say why (as many sites for two of them, or not known): nor does the page.
  const debut = (lieu: string): string[] => {
    if (premier === null) return tousHorsUE(z, r.total, langue);
    const nom = nomDansLaPhrase(premier.nom, langue, true);
    return [
      premier.sites === r.total
        ? tete.seul(nom, total, tete.territoire(lieu))
        : tete.premier(nom, compte(premier.sites, langue, r.total), total.texte, tete.territoire(lieu)),
    ];
  };
  return {
    cases: [
      mesure(t.collectivites, r.total, langue),
      ...(premier === null
        ? []
        : premier.sites === r.total
          ? [nommee(t.seul, nomDeCase(premier.nom, langue))]
          : casePremier([premier.nom], premier.sites, "sites", false, langue)),
      ...caseHorsUE(z, "sites", partDuTerritoire(r, langue), langue),
    ],
    phrases: [...(ou === null ? [] : debut(ou)), ...resteDesSieges(z, langue)],
  };
}

/** The operators of a site alone, for its cell, and the country they give it; undefined when they were not read, or when the cell cannot name them all. */
function exploitantDuSite(x: DomaineTerritoire, servis: SitesServis | null, langue: Langue) {
  const cles = servis?.exploitants.get(x.domaine);
  if (servis === null || cles === undefined) return undefined;
  if (cles.length === 0) return { nom: null, pays: null, sansMere: false };
  const siennes = cles.flatMap((cle) => servis.societes.get(cle) ?? []);
  const [a, b] = siennes.map((s) => nomDeCase(s.nom, langue));
  const nom = a === undefined || b === undefined ? a : mots(langue).noms2(a, b);
  if (nom === undefined || siennes.length < cles.length || cles.length > 2 || (b !== undefined && nom.length > NOM_MAX))
    return undefined;
  // The country is that of the operators that give the site its category: none when they are of several. Of two operators,
  // the cell would not say whose headquarters it is when no parent was found: it then says the zone.
  const pays = siennes
    .flatMap((s) => (s.categorie === x.categorie ? (paysDe(s, langue) ?? []) : []))
    .filter((p) => siennes.length === 1 || !p.sansMere);
  const [un] = pays;
  return {
    nom,
    pays: un !== undefined && pays.every((p) => p.pays === un.pays) ? un : null,
    sansMere: x.raison === "mere-non-trouvee",
  };
}

/** The sites of a commune, or of a group of communes; one alone with its operator, when the page has read it. */
export function ouvertureDeLaCommune(
  domaines: readonly DomaineTerritoire[],
  servis: SitesServis | null,
  langue: Langue,
): Ouverture {
  const t = mots(langue);
  const [seul, ...autres] = domaines;
  if (seul === undefined) return RIEN;
  const desaccord = seul.raison === "desaccord";
  if (autres.length === 0)
    return ouvertureDUnSite(
      { ...seul, muet: !seul.repond, horsUE: seul.horsUE === true, desaccord },
      exploitantDuSite(seul, servis, langue),
      phraseDuSiteSeul(
        seul.domaine,
        {
          exploitants: servis?.roles.get(seul.domaine) ?? [],
          determine: seul.categorie !== "non déterminé",
          desaccord,
        },
        langue,
      ),
      langue,
    );
  const z = zonesDe(domaines.map(({ categorie, repond }) => ({ categorie, muet: !repond })));
  const enEurope = domaines.filter((d) => d.repond && d.categorie === "Europe hors UE").length;
  return {
    cases: [mesure(t.sites, domaines.length, langue), ...caseHorsUE(z, "sites", null, langue)],
    phrases: [
      ...tousHorsUE(z, domaines.length, langue),
      ...resteDesSieges(z, langue, enEurope === 0 ? [] : [t.enEurope(compte(enEurope, langue))]),
    ],
  };
}

/** The online services of the list. Each one counts once for each of its operators. */
export function ouvertureDesDemarches(
  demarches: readonly (Pick<DemarcheServie, "mesure"> & Partial<Pick<DemarcheServie, "hote">>)[],
  societes: IndexSocietes,
  langue: Langue,
): Ouverture {
  const total = demarches.length;
  if (total < 2) return RIEN;
  const { demarches: t, sieges } = dictionnaire(langue).reponses;
  const mesurees = demarches.flatMap(({ mesure: m }) => m ?? []);
  const repondent = mesurees.filter((m) => m.etat === "ok");
  const servies = new Map<string, number>();
  for (const cle of repondent.flatMap((m) => [...new Set(m.societes)])) servies.set(cle, (servies.get(cle) ?? 0) + 1);
  const [tete, second] = [...servies].sort(([, a], [, b]) => b - a);
  const nom = tete === undefined ? undefined : societes.get(tete[0])?.nom;
  const sansNom = repondent.filter((m) => m.societes.length === 0).length;
  const z = zonesDe(mesurees.map(({ categorie, etat }) => ({ categorie, muet: etat !== "ok" })));
  const dedans = lieuxDe(z, langue).filter(({ lieu }) => lieu !== "horsUE");
  const nonMesurees = total - mesurees.length;
  const sansAdresse = demarches.every(({ mesure: m, hote }) => m !== null || hote === null);
  return {
    cases: [
      mesure(mots(langue).demarches, total, langue),
      ...(tete !== undefined && nom !== undefined && tete[1] > Math.max(second?.[1] ?? 0, sansNom)
        ? casePremier([nom], tete[1], "demarches", false, langue)
        : []),
      ...caseHorsUE(z, "demarches", null, langue),
    ],
    phrases: [
      ...(dedans.length === 0
        ? []
        : [sieges.phrase(dedans.map(({ ou, n }, i) => t.lieu(ou, compte(n, langue, total), i === 0)))]),
      ...(z.inconnus === 0 ? [] : [t.inconnues(compte(z.inconnus, langue), dedans.length === 0)]),
      ...(z.muets === 0 ? [] : [t.muettes(compte(z.muets, langue), dedans.length === 0 && z.inconnus === 0)]),
      ...(nonMesurees === 0 ? [] : [t.nonMesurees(compte(nonMesurees, langue), nonMesurees === total, sansAdresse)]),
    ],
  };
}

/** The companies and public bodies of the day, and where their retained headquarters are. */
export function ouvertureDesSocietes(societes: IndexSocietes, langue: Langue): Ouverture {
  const t = mots(langue);
  const { societes: s } = dictionnaire(langue).reponses;
  const z = zonesDe([...societes.values()].map(({ categorie }) => ({ categorie, muet: false })));
  // As in the list below: an operator outside the Union counts, its parent found or not.
  const horsUE = [...societes.values()].filter(siegeHorsUE).length;
  // Each operator once: the ones left are neither in France, nor in the rest of the Union, nor outside it.
  const autres = societes.size - z.france - z.ue - horsUE;
  return {
    cases: [
      mesure(t.exploitants, societes.size, langue),
      mesure(t.enFrance, z.france, langue),
      { ...mesure(t.horsUE, horsUE, langue), ...(horsUE === 0 ? {} : { horsUE: true }) },
    ],
    phrases: [
      s.role,
      ...(z.ue === 0 ? [] : [s.ue(compte(z.ue, langue, societes.size).texte)]),
      ...(autres === 0 ? [] : [s.sansMere(compte(autres, langue, societes.size))]),
    ],
  };
}

/** How many domains, and how many of them are the State's (null: the day's perimeter was not read). */
const casesDesDomaines = ({ domaines, etat }: NombresServis, langue: Langue): Case[] => [
  mesure(mots(langue).domaines, domaines, langue),
  ...(etat === null ? [] : [mesure(mots(langue).deLEtat, etat, langue)]),
];

/** What a company serves and its retained headquarters; what it is, when it is no company. Who owns it has its section. */
export function ouvertureDeLaSociete(
  cle: string,
  societes: IndexSocietes,
  nombres: NombresServis,
  langue: Langue,
): Ouverture {
  const vue = societeVue(cle, societes);
  if (vue === null) return RIEN;
  const t = mots(langue);
  const { societe: s, natures } = dictionnaire(langue).reponses;
  const pays = paysDe(vue, langue);
  // An operator outside the Union is enough, even without its parent (lib/i18n/sieges.ts).
  const horsUE = siegeHorsUE(vue);
  const zone = estHorsUE(vue.categorie)
    ? dictionnaire(langue).radiographie.categories[vue.categorie]
    : dictionnaire(langue).fiche.horsUE;
  return {
    cases: [
      ...casesDesDomaines(nombres, langue),
      ...(pays === null ? [] : [caseDuSiege(pays, horsUE ? zone : null, langue)]),
    ],
    phrases: [
      phraseDuService(vue.nom, nombres, langue),
      ...(nombres.domaines === 1 ? [] : [s.couches]),
      ...(vue.mere === "sommet" && vue.nature !== null ? [s.organisme(natures[vue.nature], null)] : []),
      ...(vue.mere === null ? [t.mereNonTrouvee(horsUE)] : []),
    ],
  };
}

/** The domains that go through an operator whose retained headquarters is in a country, and who serves the most. */
export function ouvertureDuPays(
  code: string,
  { domaines, domainesEtat }: ChiffresDuPays,
  liste: ExploitantsDuPays,
  langue: Langue,
): Ouverture {
  const { pays: t, societe } = dictionnaire(langue).reponses;
  const ou = dansLePays(code, langue);
  if (ou === null) return RIEN;
  if (domaines === 0) return { cases: [], phrases: [t.aucun(ou)] };
  const rangs = rangsDuPays(liste, langue);
  const [premier] = rangs;
  const tous = rangs.length <= 3;
  const nommes = rangs.slice(0, tous ? rangs.length : teteDesRangs(rangs));
  const egaux = rangs.filter((r) => r.n === premier?.n).length;
  // More than two that come first together: no cell can name them, the sentence names those it can.
  const enCase = egaux > 2 ? 0 : egaux;
  const total = compte(domaines, langue);
  const debut = (): string => {
    const { tete } = dictionnaire(langue).reponses;
    const noms = rangs.slice(0, enCase).map((r, i) => nomDansLaPhrase(r.nom, langue, i === 0));
    const [un] = noms;
    if (premier === undefined || un === undefined) return t.phrase(total, compte(domainesEtat, langue, domaines), ou);
    if (rangs.length === 1) return tete.seulDuPays(un, total, ou);
    const n = compte(premier.n, langue, domaines);
    const quoi = tete.pays(ou);
    return enCase === 1 ? tete.premier(un, n, total.texte, quoi) : tete.egalite(noms, n, total.texte, quoi);
  };
  const suite = nommes.slice(enCase).map((r) => ({ ...r, nom: nomDeCase(r.nom, langue) }));
  return {
    cases: [
      ...casesDesDomaines({ domaines, etat: domainesEtat }, langue),
      ...(premier === undefined || enCase === 0
        ? []
        : rangs.length === 1
          ? [nommee(mots(langue).seul, nomDeCase(premier.nom, langue))]
          : casePremier(
              rangs.slice(0, enCase).map((r) => r.nom),
              premier.n,
              "domaines",
              rangs.length === enCase,
              langue,
            )),
    ],
    phrases: [
      debut(),
      ...(suite.length === 0
        ? []
        : enCase > 0
          ? [t.suivants(suite, "domaines", tous)]
          : [tous ? t.tousLesNoms(suite, "domaines") : t.premiers(suite, "domaines")]),
      ...(domaines === 1 ? [] : [liste.length < 2 ? societe.couches : t.couches]),
      // Their numbers, in the table under it, then add up to more than the country's.
      ...(liste.reduce((somme, [, s]) => somme + s.domaines, 0) > domaines ? [t.plusieursFois] : []),
    ],
  };
}

/** What the day's collection asked, when the state says it. */
export function ouvertureDeLaQualite(
  { date, couverture, echecs }: Pick<Qualite, "date" | "couverture" | "echecs">,
  langue: Langue,
): Ouverture {
  const { qualite: t, cases: c } = dictionnaire(langue).reponses;
  const { dateDite, pourcent } = formats(langue);
  const { nomsMesures, pourcent: part } = couverture;
  if (nomsMesures === null || part === null) return { cases: [], phrases: [t.suite] };
  return {
    cases: [
      mesure(c.noms, nomsMesures, langue),
      ...(echecs.pourcent === null
        ? []
        : [{ mot: c.sansReponse, valeur: pourcent(echecs.pourcent), genre: "mesure" as const }]),
    ],
    phrases: [t.mesures(dateDite(date), part === 100 ? null : pourcent(part, Number.isInteger(part) ? 0 : 2)), t.suite],
  };
}
