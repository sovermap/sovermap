// The thread that a record page draws (components/radiographie/Chaine.tsx): from a site, or from a company, to the seat
// that is retained, one step for each fact. Each step says what it is, its name, what specifies it, how well it is proven
// and how the thread reaches it. It never says more than the layers under it: the thread stops where nothing is known,
// and a word says why. Pure: the pages read the files, the component only draws.
import { categorie } from "@/pipeline/societes";
import { type Niveau, niveauMin } from "@/pipeline/types";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche, nomSansNature } from "@/lib/i18n/noms";
import { slugDuCode } from "./pays";
import {
  type Categorie,
  estHorsUE,
  type ExploitantVu,
  type IndexSocietes,
  nomPays,
  type Radiographie,
  type SocieteVue,
  societeVue,
} from "./radiographie";

/**
 * How the thread comes to a step: it reaches it (a point), passes by a step that holds nobody (no parent company),
 * stops before what is not known, or is not there any more.
 */
export type Trait = "arrive" | "passe" | "arrete" | "absent";

export type EtapeDuFil = {
  /** What the step is: « Hébergé par ». */
  mot: string;
  /** The layer that details it, on a site's page. */
  couche: number | null;
  nom: string;
  /** A raw name (a site's), in the fixed-width font. */
  brut: boolean;
  lien: string | null;
  details: string[];
  /** How well this step is proven, and the words that say it; null: nothing is said. */
  niveau: { valeur: Niveau; dit: string } | null;
  trait: Trait;
  /** The seat of this step is outside the European Union. */
  dehors: boolean;
  /** The thread leaves the Union on its way to this step. */
  porte: boolean;
  /** The retained seat: the answer, written larger. */
  fin: boolean;
};
export type Fil = { depart: EtapeDuFil; branches: EtapeDuFil[][] };

const etape = (e: Partial<EtapeDuFil> & Pick<EtapeDuFil, "mot" | "nom">): EtapeDuFil => ({
  couche: null,
  brut: false,
  lien: null,
  details: [],
  niveau: null,
  trait: "arrive",
  dehors: false,
  porte: false,
  fin: false,
  ...e,
});

const HORS = (pays: string | null): boolean => pays !== null && estHorsUE(categorie(pays));

/** The gate stands once, before the first step that is outside the Union. */
function avecPorte(etapes: EtapeDuFil[]): EtapeDuFil[] {
  const premiere = etapes.findIndex((e) => e.dehors);
  return etapes.map((e, i) => (i === premiere ? { ...e, porte: true } : e));
}

function motsDe(langue: Langue) {
  const { radiographie: t, societes, reponses } = dictionnaire(langue);
  const lePays = (code: string | null) => (code === null ? t.nonDetermine : (nomPays(code, langue) ?? code));
  return {
    t,
    societes,
    natures: reponses.natures,
    lePays,
    /** A name; `nature`: the step says it in its own words, the name does not. */
    nom: (nom: string, nature = false) => (nature ? nomSansNature : nomAffiche)(nom, langue),
    societe: (cle: string) => chemin(langue, `/societes/${cle}`),
    niveau: (valeur: Niveau) => ({ valeur, dit: t.niveaux[valeur] }),
    /** The retained seat, with its page and its area. */
    siege: (s: SocieteVue, code: string) => {
      const slug = slugDuCode(code);
      const nom = lePays(code);
      const zone = t.categories[s.categorie];
      // The farther of two seats may be the operator's own: the thread then does not end where its parent is.
      const leSien = s.mere !== null && s.mere !== "sommet" && s.pays === code && s.mere.pays !== code;
      return {
        mot: societes.colonnes.siege,
        nom,
        lien: slug === null ? null : chemin(langue, `/pays/${slug}`),
        details: [...(zone === nom ? [] : [zone]), ...(leSien ? [t.fil.celuiDeLExploitant] : [])],
      };
    },
    /** The seat when none is retained: the parent was not found. Outside Europe by its own seat, it is said so. */
    sansSiege: (dehors: boolean, c: Categorie) => ({
      mot: t.pays.titre,
      nom: dehors ? majuscule(estHorsUE(c) ? t.categories[c] : t.fil.horsUE) : t.nonDetermine,
    }),
  };
}
type Mots = ReturnType<typeof motsDe>;
const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1);

/** What stands above a company: nothing more for a public body, whose nature is said with its own name. */
function etapeDeLaMere(s: SocieteVue, m: Mots): EtapeDuFil[] {
  const { t } = m;
  const { mere } = s;
  if (mere === null) return [etape({ mot: t.fil.mere, nom: t.mere.nonTrouvee(null), trait: "arrete" })];
  if (mere === "sommet")
    return s.nature === null ? [etape({ mot: t.fil.mere, nom: t.mere.aucune, trait: "passe" })] : [];
  return [
    etape({
      // A public body or a foundation controls a company: it is no « parent company ».
      mot: mere.nature === null ? t.fil.mere : t.fil.controle,
      nom: mere.nom === null ? t.mere.nomNonPublie : m.nom(mere.nom, mere.nature !== null),
      lien: mere.page && mere.nom !== null ? m.societe(mere.cle) : null,
      details: [...(mere.nature === null ? [] : [m.natures[mere.nature]]), m.lePays(mere.pays)],
      dehors: HORS(mere.pays),
    }),
  ];
}
/** A company, with its country and, for a public body, what it is. */
const etapeDeLaSociete = (mot: string, s: SocieteVue, m: Mots) =>
  etape({
    mot,
    nom: m.nom(s.nom, s.nature !== null),
    lien: m.societe(s.cle),
    details: [...(s.nature === null ? [] : [m.natures[s.nature]]), m.lePays(s.pays)],
    dehors: HORS(s.pays),
  });

/** No seat is retained: the thread stops before it, or has stopped already. */
const siegeInconnu = ({ t }: Mots, trait: "arrete" | "absent", details: string[] = []) =>
  etape({ mot: t.pays.titre, nom: t.nonDetermine, couche: 7, fin: true, trait, details });

type Web = NonNullable<Radiographie["web"]>;

/** The operators of a site, each once for what it does, with the weakest of its levels, in the order of the record. */
function exploitantsDuFil(exploitants: readonly ExploitantVu[]): ExploitantVu[] {
  const parCle = new Map<string, ExploitantVu>();
  for (const e of exploitants) {
    const cle = `${e.role} ${e.societe?.cle ?? ""}`;
    const vu = parCle.get(cle);
    parCle.set(
      cle,
      vu === undefined
        ? e
        : {
            ...vu,
            niveau: niveauMin(vu.niveau, e.niveau),
            niveauSociete: niveauMin(vu.niveauSociete, e.niveauSociete),
          },
    );
  }
  return [...parCle.values()];
}

/** How well the seat of one operator is proven: by its own, or by its parent's, one step further. */
export const niveauDuSiege = (e: ExploitantVu, s: SocieteVue): Niveau =>
  HORS(s.pays) && (s.paysRetenu ?? s.pays) === s.pays ? e.niveauSociete : e.niveau;

/**
 * From one operator to the retained seat. `seul`: it is the site's only one, so that the last step is the site's own
 * result (« résultat confirmé »); else each branch ends with its own seat and its own level, and the page's first
 * sentences give the site's.
 */
function brancheDe(e: ExploitantVu, web: Web, seul: boolean, m: Mots): EtapeDuFil[] {
  const { t } = m;
  const mot = t.exploitant.role[e.role];
  const { societe: s } = e;
  if (s === null)
    return [etape({ mot, couche: 5, nom: t.exploitant.sansSociete, trait: "arrete" }), siegeInconnu(m, "absent")];
  // A result that is not settled takes no accent, and has no seat of its own; beside other operators, each keeps its own.
  const tranche = web.niveau !== "non déterminé";
  const conclu = tranche || !seul;
  const teinte = (x: EtapeDuFil): EtapeDuFil => (tranche ? x : { ...x, dehors: false });
  const exploitant = teinte({ ...etapeDeLaSociete(mot, s, m), couche: 5, niveau: m.niveau(e.niveauSociete) });
  // Why nothing is retained: the site's reason, when it is about this operator and the step above has not just said it.
  const raison =
    !seul || web.raison === null || web.raison === "mere-non-trouvee" ? [] : [t.raisonsCourtes[web.raison]];
  // Two measurements that disagree: the operator is not settled, nothing is drawn above it.
  if (web.raison === "desaccord") return [exploitant, siegeInconnu(m, "arrete", raison)];
  // Its own seat is enough, whatever stands above it.
  const deLuiMeme = conclu && (HORS(s.pays) || (seul && web.horsUE === true));
  const mere = etapeDeLaMere(s, m).map((x): EtapeDuFil => {
    const trait = x.trait === "arrete" && deLuiMeme ? "passe" : x.trait;
    return teinte({ ...x, couche: 6, trait, niveau: s.mere === null ? null : m.niveau(e.niveau) });
  });
  const dehors = estHorsUE(s.categorie) || deLuiMeme;
  if (!conclu || (s.paysRetenu === null && !dehors))
    return [exploitant, ...mere, siegeInconnu(m, s.mere === null ? "absent" : "arrete", raison)];
  // For the site, the best of the proofs counts: its own seat, or the whole chain (pipeline/classement.ts). A branch says
  // how well the seat it ends with is proven.
  const niveau = seul ? { valeur: web.niveau, dit: t.fil.resultat[web.niveau] } : m.niveau(niveauDuSiege(e, s));
  const siege = s.paysRetenu === null ? m.sansSiege(true, s.categorie) : m.siege(s, s.paysRetenu);
  return avecPorte([exploitant, ...mere, teinte(etape({ ...siege, couche: 7, fin: true, dehors, niveau }))]);
}

/** From a site to the retained seat: one branch for each operator; for a name that leads nowhere, why. */
export function filDuSite(r: Pick<Radiographie, "nomWeb" | "web" | "serveurs">, langue: Langue): Fil {
  const m = motsDe(langue);
  const { t } = m;
  const { web } = r;
  const noms = new Set(r.serveurs.hotes.flatMap((h) => h.exploitants.flatMap((e) => e.societe?.nom ?? [])));
  const reseaux = new Set((web?.reseaux ?? []).map((x) => t.as(x.as)));
  const depart = etape({
    mot: t.site,
    couche: 1,
    nom: r.nomWeb,
    brut: true,
    details: [
      ...(noms.size === 0 ? [] : [t.champ(t.fil.serveurs, t.liste([...noms].map((nom) => m.nom(nom, true))))]),
      ...(reseaux.size === 0 ? [] : [t.champ(t.fil.reseau, t.liste([...reseaux]))]),
    ],
  });
  // A name that leads nowhere has no operator and no seat: the thread stops at its addresses.
  if (web !== null && web.etat !== "ok")
    return {
      depart,
      branches: [[etape({ mot: t.adresses.titre, couche: 3, nom: t.adresses[web.etat], trait: "arrete" })]],
    };
  const exploitants = exploitantsDuFil(web?.exploitants ?? []);
  if (web === null || exploitants.length === 0) {
    const raison = web === null || web.raison === null ? [] : [t.raisonsCourtes[web.raison]];
    const mot = t.exploitant.titre;
    const operateur = etape({ mot, couche: 5, nom: t.nonDetermine, details: raison, trait: "arrete" });
    return { depart, branches: [[operateur, siegeInconnu(m, "absent")]] };
  }
  return { depart, branches: exploitants.map((e) => brancheDe(e, web, exploitants.length === 1, m)) };
}

/** From a company to its retained seat, each owner in turn: no level, the page's statement of control gives the sources. */
export function filDeLaSociete(cle: string, societes: IndexSocietes, langue: Langue): Fil | null {
  const s = societeVue(cle, societes);
  if (s === null) return null;
  const m = motsDe(langue);
  const { t } = m;
  const depart = { ...etapeDeLaSociete(t.fil.cetExploitant, s, m), lien: null };
  const [mere] = etapeDeLaMere(s, m);
  const tete = typeof s.mere === "object" && s.mere !== null ? s.mere.cle : null;
  // Its owners, up to the last one that is known: the head of the chain is said with its own word.
  const maillons = s.maillons
    .filter((x) => x.cle !== tete && x.cle !== cle)
    .map((x) =>
      etape({
        mot: t.fil.possede,
        nom: m.nom(x.nom),
        lien: societes.has(x.cle) ? m.societe(x.cle) : null,
        details: [m.lePays(x.pays)],
        dehors: HORS(x.pays),
      }),
    );
  const dehors = estHorsUE(s.categorie) || (s.mere === null && HORS(s.pays));
  const siege =
    s.paysRetenu === null
      ? etape({ ...m.sansSiege(dehors, s.categorie), fin: true, dehors, trait: dehors ? "arrive" : "absent" })
      : etape({ ...m.siege(s, s.paysRetenu), fin: true, dehors });
  const suite = [
    ...maillons,
    ...(mere === undefined ? [] : [mere.trait === "arrete" && dehors ? { ...mere, trait: "passe" as const } : mere]),
    siege,
  ];
  return { depart, branches: [depart.dehors ? suite : avecPorte(suite)] };
}
