"use client";

// The territories' map that descends. The map itself is
// an SVG that the server writes (FondDeCarte.tsx: it is there, coloured, without a script, each département in its own colour
// from the view of France); here it is moved (drag), zoomed (wheel, two fingers, buttons, double click) by changing its `viewBox`,
// its territories are pointed at (a bubble with the figure) and chosen: a click or a tap CHOOSES (the territory is
// outlined and its figures are in the panel) and never moves the map. Going down (région → départements → communes) is a
// button of its own, named, and only then is the map framed. A click chooses the région while the map is at its starting scale and
// the département under the pointer once it is zoomed. Metropolitan France and the overseas départements are medallions in the
// frame (always clickable), not shapes of the plane: the first one brings the whole of the metropole back. The panel holds the
// one list of the territories, the links, and is the keyboard's way into the map (the shapes are not tab stops: the list's
// buttons do what a click on a shape does). On a phone, at the starting scale one finger scrolls the page and two move the map;
// once the map is zoomed one finger moves it too, and the page scrolls by everything outside the map. The frame holds everything
// about the map: its legend, « How to read this map » and the credit of the base map above it, its commands under it.
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { Lien } from "@/components/texte/Lien";
import {
  type LigneDeListe,
  type LignesDeCarte,
  PLAN_METROPOLE,
  type TerritoireCarte,
  territoiresDeCarte,
} from "@/lib/donnees/carte-territoires";
import { pourcentDesSites, SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { CARTE_CADRE, CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";
import { adresseCommune, estOutreMer } from "@/lib/donnees/territoires";
import type { IndexCommunes } from "@/lib/territoires-recherche";
import { CommentLire } from "./CommentLire";
import { enregistrer, lire } from "./etat-vue";
import { FondDeCarte } from "./FondDeCarte";
import { Legende } from "./Legende";
import { chargerIndexCommunes, RechercheCommune } from "./RechercheCommune";
import {
  adoucir,
  borner,
  boiteSurLePlan,
  cadrer,
  dansLePlan,
  entre,
  memeVue,
  molettePourLaPage,
  type Plan,
  planEntier,
  validerVue,
  type Vue,
  zoomDe,
  zoomerAutour,
} from "./vue-carte";

/**
 * What is chosen: nothing (France), a région, a département of it. `ouvert` is the explicit descent made one level further:
 * a région opened lists its départements and the map is framed on it; a département opened lists its communes.
 */
type Choix = { region: string | null; dep: string | null; ouvert: boolean };
/** What a page opens on: a région page is opened on its région, a département page on its communes. */
type Depart = { region: string | null; dep: string | null };
/** What the panel lists of a commune: its code, its name and its number of domains. */
type CommuneDeListe = { code: string; nom: string; n: number };
type Props = {
  langue: Langue;
  /** The régions and the départements with the day's figures. */
  lignes: LignesDeCarte;
  depart: Depart;
  /** The communes of the département the page is about (its page has them already): its list needs no load. */
  communes?: readonly LigneDeListe[];
  /** The page has no local directory yet: the legend would promise shares that depend on it, so it is left out. */
  vide?: boolean;
};

/** The plane of the map: the metropole alone (the overseas départements are medallions, drawn apart, over the frame). */
const plan: Plan = PLAN_METROPOLE;

const SVG_NS = "http://www.w3.org/2000/svg";
/** The medallion of metropolitan France (the others are named by the code of their département). */
const METROPOLE = "metropole";
/** Past this zoom the map is no longer at its starting scale: a click chooses the département, not the région. */
const ZOOM_DEPART = 1.02;
/** The list of a département's communes comes from the index, unless it is the page's own département (already in the page). */
const listeVientDeLIndex = (c: Choix, depart: Depart, communesDuDepart: Props["communes"]): boolean =>
  c.dep !== null && c.ouvert && !(c.dep === depart.dep && communesDuDepart !== undefined);
/** A région is open when its départements are listed (explicit descent) or when one of them is chosen. */
const regionOuverte = (c: Choix): boolean => c.region !== null && (c.ouvert || c.dep !== null);
const memeChoix = (a: Choix, b: Choix): boolean => a.region === b.region && a.dep === b.dep && a.ouvert === b.ouvert;
/** French alphabetical order, with one collator for all the sorts (`localeCompare(…, "fr")` builds one per call). */
const COLLATEUR = new Intl.Collator("fr");
const parNom = (a: string, b: string) => COLLATEUR.compare(a, b);
const DUREE_CADRAGE = 420;
const MARGE_REGION = 0.1;
const MARGE_DEPARTEMENT = 0.45;
/** A mouse click waits this long for a second one: two make a double click, which zooms and chooses nothing. */
const DELAI_DOUBLE_CLIC = 280;

/** What the page keeps for its other language, checked: a region and a département that the map knows, and a view in bounds. */
function validerEtat(
  v: unknown,
  regions: ReadonlySet<string>,
  deps: ReadonlyMap<string, TerritoireCarte>,
  plan: Plan,
): { choix: Choix; vue: Vue | null } | null {
  if (typeof v !== "object" || v === null) return null;
  const { c, v: vue } = v as { c?: unknown; v?: unknown };
  if (!Array.isArray(c) || c.length < 2 || c.length > 3) return null;
  const [r, d, o] = c as unknown[];
  const dep = typeof d === "string" ? deps.get(d) : undefined;
  const region = dep !== undefined ? dep.region : typeof r === "string" && regions.has(r) ? r : null;
  return {
    choix: { region, dep: dep?.code ?? null, ouvert: o === true && region !== null },
    vue: validerVue(vue, plan),
  };
}

export function CarteDescenteClient({ langue, lignes, depart, communes: communesDuDepart, vide = false }: Props) {
  const t = CARTE_TERRITOIRES[langue];
  const { nombre } = formats(langue);
  const { regions, departements, horsCarte } = useMemo(() => territoiresDeCarte(lignes), [lignes]);
  const sansPart = regions.every((r) => r.classe === "aucune");
  const racine = useRef<HTMLDivElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  /** The choice, and whether the gesture that made it frames the map on it (a descent, a step back up) or only outlines it. */
  const [etat, setEtat] = useState<{ choix: Choix; cadrer: boolean }>({
    choix: { ...depart, ouvert: depart.region !== null },
    cadrer: false,
  });
  const choix = etat.choix;
  const setChoixDirect = (c: Choix, cadrer = false) => setEtat({ choix: c, cadrer });
  /**
   * A choice made by the reader (a tap, a click, Enter) is applied after the frame that follows the gesture: that frame
   * shows what costs nothing (the bubble, the button pressed) and the browser is free again at once; then the colours,
   * the panel and the outline follow (about 200 ms on a phone). Measured on 04/12/2026: the interaction used to wait for
   * all of it before its first paint (INP 300 ms, over the budget of 100).
   */
  const [pret, setPret] = useState(false);
  /** Whether the map is no longer where its level puts it: « Recentrer » is then the one control that has something to do. */
  const [decale, setDecale] = useState(false);
  const decaleRef = useRef(false);
  const [communes, setCommunes] = useState<IndexCommunes | null>(null);
  const setChoix = (c: Choix, cadrerLaCarte = false) => {
    const appliquer = () =>
      window.requestAnimationFrame(() => window.setTimeout(() => setChoixDirect(c, cadrerLaCarte), 0));
    if (communes !== null || !listeVientDeLIndex(c, depart, communesDuDepart)) appliquer();
    // The list of a département comes from the index of the communes: the choice waits for it (a moment, and only before
    // the page's own preload has finished), so that the panel appears whole, never with a « Chargement » line. On a
    // failure it applies at once: the panel says so and offers a new try.
    else
      chargerIndexCommunes().then((i) => {
        setCommunes(i);
        appliquer();
      }, appliquer);
  };
  /** The département whose list could not load: its panel says so and offers a new try; another département tries again. */
  const [echec, setEchec] = useState<string | null>(null);
  /** The commune found by the search: its row is lit in the list and brought into view. */
  const [commune, setCommune] = useState<string | null>(null);
  const liste = useRef<HTMLUListElement>(null);
  const regionParCode = useMemo(() => new Map(regions.map((r) => [r.code, r])), [regions]);
  const depParCode = useMemo(() => new Map(departements.map((d) => [d.code, d])), [departements]);
  const listeRegions = useMemo(() => [...regions].sort((a, b) => parNom(a.nom, b.nom)), [regions]);

  // What the handlers below read now, whatever the render they were made in.
  const vueRef = useRef<Vue>(planEntier(plan));
  const choixRef = useRef<Choix>({ ...depart, ouvert: depart.region !== null });
  const api = useRef<{
    aller: (v: Vue, immediat?: boolean) => void;
    zoomer: (facteur: number) => void;
    recentrer: () => void;
    surligner: (codes: readonly string[]) => void;
    cadrerChoix: (c: Choix, immediat?: boolean) => void;
    dessiner: (c: Choix) => void;
    verifierDecalage: () => void;
  } | null>(null);
  /** Set when a choice comes from the kept state: the view comes with it, nothing is framed over it. */
  const saut = useRef(false);
  useEffect(() => {
    choixRef.current = choix;
  });

  const texteDe = (x: TerritoireCarte): string => {
    const domaines = t.commun.domaines(x.total, nombre(x.total));
    if (x.classe === "aucune") return t.commun.chiffreSansPart(x.nom, domaines);
    if (x.classe === "peu") return t.commun.chiffrePeu(x.nom, domaines);
    return t.commun.chiffre(x.nom, domaines, formats(langue).pourcent(pourcentDesSites(x) ?? 0, 1));
  };
  /** The bubble's: the name and the figures on one line, the words of the share are the legend's and the panel's. */
  const texteDeLaBulle = (x: TerritoireCarte): string => {
    const domaines = t.commun.domaines(x.total, nombre(x.total));
    return x.classe === "aucune" || x.classe === "peu"
      ? t.commun.chiffreSansPart(x.nom, domaines)
      : t.commun.bulle(x.nom, domaines, formats(langue).pourcent(pourcentDesSites(x) ?? 0, 1));
  };
  /** The end of the lines under the list's names, in percent: the five above the largest share, the same at every level. */
  const echelle = useMemo(
    () =>
      5 *
      Math.ceil(
        Math.max(
          5,
          ...[...regions, ...departements].map((x) =>
            x.classe === "peu" || x.classe === "aucune" ? 0 : (pourcentDesSites(x) ?? 0),
          ),
        ) / 5,
      ),
    [regions, departements],
  );
  /** A région of one département (an overseas one) is chosen as that département: there is nothing between the two. */
  const uniqueDep = (region: string | null): TerritoireCarte | undefined => {
    if (region === null) return undefined;
    const deps = departements.filter((d) => d.region === region);
    return deps.length === 1 ? deps[0] : undefined;
  };
  /** The view a level puts the map in (null: the level leaves the map where it is, or has no place on the plane). */
  const cadrageDe = (c: Choix): Vue | null => {
    if (c.region === null) return planEntier(plan);
    if (c.dep !== null && c.ouvert) {
      const d = depParCode.get(c.dep);
      return d !== undefined && boiteSurLePlan(d.boite, plan) ? cadrer(d.boite, plan, MARGE_DEPARTEMENT) : null;
    }
    if (regionOuverte(c)) {
      const r = regionParCode.get(c.region);
      return r !== undefined && boiteSurLePlan(r.boite, plan) ? cadrer(r.boite, plan, MARGE_REGION) : null;
    }
    return null;
  };

  /** The overseas territory a choice shows large (its département's code), or undefined: the map of France stays. */
  const grandeVueDe = (c: Choix): string | undefined => {
    const d = c.dep !== null ? depParCode.get(c.dep) : uniqueDep(c.region);
    return d !== undefined && estOutreMer(d.code) ? d.code : undefined;
  };

  useEffect(() => {
    const conteneur = racine.current;
    const svg = conteneur?.querySelector<SVGSVGElement>("svg.carte-terr");
    const cadre = conteneur?.querySelector<HTMLElement>(".carte-cadre");
    const bubble = bulle.current;
    const hachure = svg?.querySelector("pattern");
    if (!conteneur || !svg || !cadre || !bubble) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const traceSurvol = svg.querySelector(".carte-survol");
    const traceRegion = svg.querySelector(".carte-choix-region");
    const traceDep = svg.querySelector(".carte-choix-dep");
    const formes = [...conteneur.querySelectorAll<SVGPathElement>("path[data-dep]")];
    const medaillons = [...conteneur.querySelectorAll<HTMLElement>(".carte-medaillon")];
    const grandes = [...conteneur.querySelectorAll<SVGElement>("svg.carte-outre")];
    let vue: Vue = (() => {
      const [x = 0, y = 0, w = plan.l] = (svg.getAttribute("viewBox") ?? "").split(" ").map(Number);
      return { x, y, w };
    })();
    vueRef.current = vue;
    let image = 0;
    /** Where an animation of the view is going (null: none), so that a click during it already means what it will mean there. */
    let visee: Vue | null = null;
    /** The reader takes the map in hand: whatever was moving it stops. */
    const reprendre = () => {
      window.cancelAnimationFrame(image);
      visee = null;
    };

    const verifierDecalage = () => {
      const cible = cadrageDe(choixRef.current) ?? planEntier(plan);
      const decalee = !memeVue(vue, cible);
      if (decalee !== decaleRef.current) {
        decaleRef.current = decalee;
        setDecale(decalee);
      }
    };
    const ecrire = (v: Vue) => {
      vue = borner(v, plan);
      vueRef.current = vue;
      svg.setAttribute(
        "viewBox",
        `${vue.x.toFixed(2)} ${vue.y.toFixed(2)} ${vue.w.toFixed(2)} ${((vue.w * plan.h) / plan.l).toFixed(2)}`,
      );
      const z = zoomDe(vue, plan);
      conteneur.dataset["zoom"] = z > ZOOM_DEPART ? "oui" : "non";
      // The hatching keeps its spacing on screen, whatever the zoom.
      hachure?.setAttribute("patternTransform", `rotate(45) scale(${(1 / z).toFixed(4)})`);
      verifierDecalage();
    };
    const aller = (cible: Vue, immediat = false) => {
      window.cancelAnimationFrame(image);
      const depart0 = vue;
      const fin = borner(cible, plan);
      visee = null;
      if (immediat || reduit) {
        ecrire(fin);
        return;
      }
      visee = fin;
      // The first frame after a gesture is the gesture's own (colours, panel, buttons): the view starts to move in the
      // next one, so that the page does not lay out and paint the whole map twice in one frame.
      image = window.requestAnimationFrame(() => {
        const debut = performance.now();
        const pas = (maintenant: number) => {
          const t01 = Math.min(1, (maintenant - debut) / DUREE_CADRAGE);
          ecrire(t01 >= 1 ? fin : entre(depart0, fin, adoucir(t01), plan));
          if (t01 < 1) image = window.requestAnimationFrame(pas);
          else visee = null;
        };
        image = window.requestAnimationFrame(pas);
      });
    };
    const cadrerChoix = (c: Choix, immediat = false) => aller(cadrageDe(c) ?? planEntier(plan), immediat);

    // The state of the page's other visit (the other language, the back button).
    const lu = lire("carte", (v) => validerEtat(v, new Set(regions.map((r) => r.code)), depParCode, plan));
    if (lu !== null) {
      saut.current = true;
      // Not in the effect's own body (a render of its own, after the page is hydrated); after the index of the
      // communes when the list needs it, so that the panel appears whole.
      if (listeVientDeLIndex(lu.choix, depart, communesDuDepart)) {
        chargerIndexCommunes().then(
          (i) => {
            setCommunes(i);
            setChoixDirect(lu.choix);
          },
          () => setChoixDirect(lu.choix),
        );
      } else queueMicrotask(() => setChoixDirect(lu.choix));
      choixRef.current = lu.choix;
      if (lu.vue !== null) ecrire(lu.vue);
      else cadrerChoix(lu.choix, true);
    } else ecrire(vue);
    const arreter = enregistrer("carte", () => ({
      c: [choixRef.current.region, choixRef.current.dep, choixRef.current.ouvert],
      v: [Math.round(vue.x), Math.round(vue.y), Math.round(vue.w)],
    }));

    /**
     * The outline of some territories, drawn over the map: each shape twice, first as a wide stroke, then again with its own
     * colour on top, so that only the outer half of the stroke is left: the outline of the whole group, never the borders
     * inside it. A copy of the outline, never a <use>: a <use> would draw it with the fill of the shape under it.
     */
    const tracer = (groupe: Element | null, codes: readonly string[]) => {
      if (!groupe) return;
      const traits: SVGPathElement[] = [];
      const dessus: SVGPathElement[] = [];
      for (const code of codes) {
        const origine = svg.querySelector<SVGPathElement>(`#t-${code}`);
        const d = origine?.getAttribute("d");
        if (origine === null || d === null || d === undefined) continue;
        const trait = document.createElementNS(SVG_NS, "path");
        trait.setAttribute("d", d);
        trait.setAttribute("fill-rule", "evenodd");
        trait.setAttribute("class", "carte-trait");
        traits.push(trait);
        const remplissage = document.createElementNS(SVG_NS, "path");
        remplissage.setAttribute("d", d);
        remplissage.setAttribute("fill-rule", "evenodd");
        remplissage.setAttribute("class", "carte-terr-forme carte-dessus");
        remplissage.setAttribute("data-cd", origine.dataset["cd"] ?? "peu");
        dessus.push(remplissage);
      }
      groupe.replaceChildren(...traits, ...dessus);
    };
    const marquer = (cle: "survol" | "choisi", codes: ReadonlySet<string>) => {
      for (const m of medaillons) {
        const dedans = codes.has(m.dataset["medaillon"] ?? "");
        if ((m.dataset[cle] === "oui") !== dedans) {
          if (dedans) m.dataset[cle] = "oui";
          else delete m.dataset[cle];
          if (cle === "choisi") {
            if (dedans) m.setAttribute("aria-current", "true");
            else m.removeAttribute("aria-current");
          }
        }
      }
    };
    const surligner = (codes: readonly string[]) => {
      tracer(traceSurvol, codes);
      marquer("survol", new Set(codes));
    };
    const dessiner = (c: Choix) => {
      const niveau = c.dep !== null ? "dep" : c.region !== null ? "region" : "rien";
      if (svg.dataset["choix"] !== niveau) svg.dataset["choix"] = niveau;
      const deLaRegion = formes.filter((f) => c.region !== null && f.dataset["reg"] === c.region);
      tracer(
        traceRegion,
        deLaRegion.map((f) => f.dataset["dep"] ?? ""),
      );
      tracer(traceDep, c.dep === null ? [] : [c.dep]);
      // An overseas territory that is chosen is shown large, in the place of the map of France (the one picture that is its own).
      const grand = grandeVueDe(c);
      marquer(
        "choisi",
        new Set([...deLaRegion.map((f) => f.dataset["dep"] ?? ""), ...(grand === undefined ? [METROPOLE] : [])]),
      );
      for (const g of grandes) {
        const sel = g.dataset["grand"] === grand ? "oui" : "non";
        if (g.dataset["sel"] !== sel) g.dataset["sel"] = sel;
      }
    };
    dessiner(choixRef.current);

    /** Whether the map is zoomed past its starting scale (the view as it is now, not the level of the choice). */
    const zoome = () => zoomDe(visee ?? vue, plan) > ZOOM_DEPART;
    /** The territory a shape stands for now: its département once the map is zoomed, its région at the starting scale. */
    const territoireDe = (forme: Element): { x: TerritoireCarte; codes: string[] } | null => {
      const code = forme instanceof SVGPathElement ? forme.dataset["dep"] : undefined;
      const dep = code === undefined ? undefined : depParCode.get(code);
      if (dep === undefined) return null;
      const seul = uniqueDep(dep.region);
      if (zoome() || seul !== undefined) return { x: dep, codes: [dep.code] };
      const region = dep.region === null ? undefined : regionParCode.get(dep.region);
      if (region === undefined) return null;
      return {
        x: region,
        codes: formes.filter((f) => f.dataset["reg"] === region.code).map((f) => f.dataset["dep"] ?? ""),
      };
    };

    const zoneMedaillons = conteneur.querySelector(".carte-medaillons");
    let survole = "";
    // The bubble is placed in the next frame, from the last pointer position: reading the layout in the handler would
    // force the page's style and layout there, and the frame would do them again after the choice's own changes.
    let placement = 0;
    let dernierPointeur = { x: 0, y: 0 };
    /** The shapes of the territory that a finger chose: the bubble stands beside them, never on them. */
    let touchees: readonly Element[] = [];
    const placerBulle = () => {
      placement = 0;
      if (bubble.hidden) return;
      const r = cadre.getBoundingClientRect();
      // The room inside the frame's border, where the bubble is placed from.
      const place = Math.max(0, cadre.clientWidth - bubble.offsetWidth);
      if (touchees.length > 0) {
        const boites = touchees.map((f) => f.getBoundingClientRect());
        const [haut, bas] = [Math.min(...boites.map((b) => b.top)), Math.max(...boites.map((b) => b.bottom))];
        const milieu = (Math.min(...boites.map((b) => b.left)) + Math.max(...boites.map((b) => b.right))) / 2;
        const auDessus = haut - r.top - bubble.offsetHeight - 6;
        const dessous = bas - r.top + 6;
        const fin = (zoneMedaillons?.getBoundingClientRect().top ?? r.bottom) - r.top - bubble.offsetHeight - 4;
        const y = auDessus >= 0 ? auDessus : dessous <= fin ? dessous : null;
        // A territory that fills the frame leaves no room beside it: the bubble is then the pointer's.
        if (y !== null) {
          const x = Math.min(Math.max(milieu - r.left - bubble.offsetWidth / 2, 0), place);
          bubble.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
          return;
        }
      }
      const px = Math.min(Math.max(dernierPointeur.x - r.left + 14, 0), place);
      // Above the pointer, and above the row of medallions: the bubble never hides the ones beside.
      const rangee = zoneMedaillons?.getBoundingClientRect();
      const bas = rangee !== undefined && dernierPointeur.y >= rangee.top ? rangee.top - 4 : dernierPointeur.y - 12;
      const py = Math.max(0, bas - r.top - bubble.offsetHeight);
      bubble.style.transform = `translate(${px.toFixed(0)}px, ${py.toFixed(0)}px)`;
    };
    const montrerBulle = (texte: string, e: PointerEvent, codes: readonly string[] = []) => {
      bubble.textContent = texte;
      bubble.hidden = false;
      touchees = formes.filter((f) => codes.includes(f.dataset["dep"] ?? "") && svg.contains(f));
      dernierPointeur = { x: e.clientX, y: e.clientY };
      if (placement === 0) placement = window.requestAnimationFrame(placerBulle);
    };
    const fermerBulle = () => {
      window.cancelAnimationFrame(placement);
      placement = 0;
      bubble.hidden = true;
    };
    const cacherBulle = () => {
      fermerBulle();
      survole = "";
      surligner([]);
    };

    const pointeurs = new Map<number, { x: number; y: number }>();
    let glisse: { x: number; y: number; vue: Vue; actif: boolean } | null = null;
    let pincement: { d0: number; vue: Vue; cx: number; cy: number } | null = null;
    let ignorerClic = false;
    const rect = () => svg.getBoundingClientRect();
    /**
     * Where a view stands in the SVG's box, in pixels: the view is fitted in the box (the shape of the plane is kept), so a
     * box wider than the plane has blank sides, and a pixel is `s` of a plane unit.
     */
    const contenuDe = (v: Vue) => {
      const r = rect();
      const h = (v.w * plan.h) / plan.l;
      const s = Math.min(r.width / v.w, r.height / h);
      return { r, s, ox: (r.width - v.w * s) / 2, oy: (r.height - h * s) / 2, w: v.w * s, h: h * s };
    };
    /** A point of the screen as fractions (0 to 1) of the view's width and height. */
    const fractionDans = (v: Vue, x: number, y: number): [number, number] => {
      const c = contenuDe(v);
      return [(x - c.r.left - c.ox) / c.w, (y - c.r.top - c.oy) / c.h];
    };
    const fraction = (e: { clientX: number; clientY: number }): [number, number] =>
      fractionDans(vue, e.clientX, e.clientY);
    /** What the pointer is over, shape of the map or medallion: the shape's territory, or null. */
    const sousLePointeur = (cible: EventTarget | null) => {
      if (!(cible instanceof Element)) return null;
      const medaillon = cible.closest<HTMLElement>(".carte-medaillon");
      const forme = medaillon !== null ? medaillon.querySelector("path[data-dep]") : cible;
      return forme === null ? null : territoireDe(forme);
    };

    /** Whether the pointer is over the medallion of metropolitan France. */
    const surLaMetropole = (cible: EventTarget | null): boolean =>
      cible instanceof Element && cible.closest<HTMLElement>(".carte-medaillon")?.dataset["medaillon"] === METROPOLE;
    const surPointeurBouge = (e: PointerEvent) => {
      if (pointeurs.has(e.pointerId)) pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pincement && pointeurs.size >= 2) {
        const [a, b] = [...pointeurs.values()];
        if (!a || !b) return;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const [fx0, fy0] = fractionDans(pincement.vue, pincement.cx, pincement.cy);
        const [px, py] = dansLePlan(pincement.vue, plan, fx0, fy0);
        // The zoom of the fingers' spread, and the move of their middle.
        let v = zoomerAutour(pincement.vue, d / pincement.d0, px, py, plan);
        const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        const echelle = contenuDe(v).s;
        v = { ...v, x: v.x - (mx - pincement.cx) / echelle, y: v.y - (my - pincement.cy) / echelle };
        ecrire(v);
        ignorerClic = true;
        return;
      }
      if (glisse && (e.pointerType === "mouse" ? (e.buttons & 1) === 1 : true)) {
        const dx = e.clientX - glisse.x;
        const dy = e.clientY - glisse.y;
        if (!glisse.actif && Math.hypot(dx, dy) > 5) {
          // The map is in hand from here (a click, which stops nothing, leaves an animation of the view to run): the drag
          // starts from where the view is now.
          glisse = { x: e.clientX, y: e.clientY, vue, actif: true };
          reprendre();
          svg.setPointerCapture(e.pointerId);
          cacherBulle();
          // A stroke that ends on this first move is a drag all the same: it chooses nothing.
          ignorerClic = true;
        } else if (glisse.actif) {
          const k = 1 / contenuDe(glisse.vue).s;
          ecrire({ ...glisse.vue, x: glisse.vue.x - dx * k, y: glisse.vue.y - dy * k });
          ignorerClic = true;
        }
        return;
      }
      if (e.pointerType !== "mouse") return;
      if (surLaMetropole(e.target)) {
        if (survole !== METROPOLE) {
          survole = METROPOLE;
          surligner([METROPOLE]);
        }
        montrerBulle(t.carte.metropole, e);
        return;
      }
      const info = sousLePointeur(e.target);
      if (info === null) {
        if (survole !== "") cacherBulle();
        return;
      }
      if (survole !== info.x.code + info.x.region) {
        survole = info.x.code + info.x.region;
        surligner(info.codes);
      }
      // What the panel is showing already, the bubble does not repeat over the map.
      const c = choixRef.current;
      if (info.x.code === (c.dep ?? c.region)) fermerBulle();
      else montrerBulle(texteDeLaBulle(info.x), e);
    };
    let dernierType = "mouse";
    /**
     * What made a click: the pointer that went down just before it. The click itself is not to be trusted (WebKit calls a
     * tap's click a mouse's); without a detail, it comes from the keyboard.
     */
    const typeDuClic = (e: MouseEvent) => (e.detail === 0 ? "" : dernierType);
    const surPointeurBas = (e: PointerEvent) => {
      dernierType = e.pointerType;
      pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointeurs.size === 2) {
        const [a, b] = [...pointeurs.values()];
        if (a && b)
          pincement = {
            d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
            vue,
            cx: (a.x + b.x) / 2,
            cy: (a.y + b.y) / 2,
          };
        glisse = null;
        reprendre();
      } else if ((e.pointerType === "mouse" && e.button === 0) || (e.pointerType === "touch" && zoome())) {
        // A finger moves the map only once it is zoomed (touch-action: none then); at the starting scale it scrolls the page.
        glisse = { x: e.clientX, y: e.clientY, vue, actif: false };
        ignorerClic = false;
      }
    };
    const surPointeurHaut = (e: PointerEvent) => {
      pointeurs.delete(e.pointerId);
      if (pointeurs.size < 2) pincement = null;
      if (pointeurs.size === 0) {
        glisse = null;
        if (ignorerClic) window.setTimeout(() => (ignorerClic = false), 0);
      }
    };
    /**
     * What a click on a shape chooses: its département once the map is zoomed (again: back to the région), its région at the
     * starting scale. A click chooses and outlines; it never moves the map and never goes down.
     */
    const choisirForme = (dep: TerritoireCarte) => {
      const c = choixRef.current;
      const seul = uniqueDep(dep.region);
      let suivant: Choix;
      if (seul !== undefined) suivant = { region: dep.region, dep: seul.code, ouvert: false };
      else if (zoome())
        suivant =
          c.dep === dep.code
            ? { region: dep.region, dep: null, ouvert: true }
            : { region: dep.region, dep: dep.code, ouvert: false };
      else suivant = { region: dep.region, dep: null, ouvert: false };
      if (dernierType === "mouse") fermerBulle();
      if (!memeChoix(suivant, c)) setChoix(suivant);
    };
    let clicEnAttente = 0;
    // The tap's bubble is hidden by a timer of its own: the previous one is cancelled before a new tap sets another, so that a
    // second tap's bubble is never hidden early by the first tap's timer.
    let bulleEnAttente = 0;
    const surClic = (e: MouseEvent) => {
      // The second click of a double click chooses nothing: the double click zooms.
      if (ignorerClic || e.detail > 1) return;
      const cible = e.target instanceof SVGPathElement ? e.target : null;
      const code = cible?.dataset["dep"];
      const dep = code === undefined ? undefined : depParCode.get(code);
      if (dep === undefined) return;
      if (typeDuClic(e) === "mouse") {
        window.clearTimeout(clicEnAttente);
        clicEnAttente = window.setTimeout(() => choisirForme(dep), DELAI_DOUBLE_CLIC);
        return;
      }
      choisirForme(dep);
      // A tap shows the figure where it landed, for a moment, and goes nowhere.
      if (typeDuClic(e) === "touch") {
        const info = cible === null ? null : territoireDe(cible);
        if (info !== null) {
          // Under a finger, the name then its figures, on two short lines: the frame of a phone is narrow.
          montrerBulle(texteDeLaBulle(info.x).replace(": ", ":\n"), e as PointerEvent, info.codes);
          window.clearTimeout(bulleEnAttente);
          bulleEnAttente = window.setTimeout(cacherBulle, 2600);
        }
      }
    };
    /**
     * A medallion is a choice at once (nothing to wait for: it does not zoom). The one of metropolitan France brings the whole
     * of the metropole back, at the starting scale, and chooses France, whatever the map was showing.
     */
    const surMedaillon = (e: MouseEvent) => {
      const m = e.target instanceof Element ? e.target.closest<HTMLElement>(".carte-medaillon") : null;
      if (m?.dataset["medaillon"] === METROPOLE) {
        setChoix({ region: null, dep: null, ouvert: false }, true);
        if (typeDuClic(e) === "touch") {
          montrerBulle(t.carte.metropole, e as PointerEvent);
          window.clearTimeout(bulleEnAttente);
          bulleEnAttente = window.setTimeout(cacherBulle, 2600);
        }
        return;
      }
      const dep = depParCode.get(m?.dataset["medaillon"] ?? "");
      if (dep === undefined) return;
      choisirForme(dep);
      if (typeDuClic(e) === "touch") {
        montrerBulle(texteDeLaBulle(dep), e as PointerEvent);
        window.clearTimeout(bulleEnAttente);
        bulleEnAttente = window.setTimeout(cacherBulle, 2600);
      }
    };
    const surDoubleClic = (e: MouseEvent) => {
      // A double tap zooms nothing: its first tap is already a choice.
      if (dernierType !== "mouse") return;
      window.clearTimeout(clicEnAttente);
      const [fx, fy] = fraction(e);
      const [px, py] = dansLePlan(vue, plan, fx, fy);
      aller(zoomerAutour(vue, 2.2, px, py, plan));
    };
    const surMolette = (e: WheelEvent) => {
      // A pinch on a trackpad (ctrl + wheel) zooms the page, as over the globe; a turn that cannot zoom the map further,
      // or that is not vertical, is the page's: the map never traps its scroll (.claude/rules/ui.md).
      if (e.ctrlKey) return;
      const k = e.deltaMode === 1 ? 16 : 1;
      const [dx, dy] = [e.deltaX * k, e.deltaY * k];
      if (molettePourLaPage(dx, dy, zoomDe(vue, plan))) return;
      e.preventDefault();
      reprendre();
      const [fx, fy] = fraction(e);
      const [px, py] = dansLePlan(vue, plan, fx, fy);
      ecrire(zoomerAutour(vue, Math.exp(-dy * 0.0018), px, py, plan));
    };
    // Two fingers on the map are the map's (zoom and move), one finger is the page's scroll: the browser must not take
    // the two-finger gesture for a scroll (it would cancel the pointers and end the pinch).
    const surDeuxDoigts = (e: TouchEvent) => {
      if (e.targetTouches.length >= 2 && e.cancelable) e.preventDefault();
    };
    const surSortie = (e: PointerEvent) => {
      if (e.pointerType === "mouse") cacherBulle();
    };
    svg.addEventListener("pointermove", surPointeurBouge);
    svg.addEventListener("pointerdown", surPointeurBas);
    svg.addEventListener("pointerup", surPointeurHaut);
    svg.addEventListener("pointercancel", surPointeurHaut);
    svg.addEventListener("pointerleave", surSortie);
    svg.addEventListener("click", surClic);
    svg.addEventListener("dblclick", surDoubleClic);
    svg.addEventListener("wheel", surMolette, { passive: false });
    svg.addEventListener("touchstart", surDeuxDoigts, { passive: false });
    svg.addEventListener("touchmove", surDeuxDoigts, { passive: false });
    zoneMedaillons?.addEventListener("pointermove", surPointeurBouge as EventListener);
    zoneMedaillons?.addEventListener("pointerleave", surSortie as EventListener);
    zoneMedaillons?.addEventListener("click", surMedaillon as EventListener);

    api.current = {
      aller,
      cadrerChoix,
      surligner,
      dessiner: () => {},
      verifierDecalage,
      recentrer: () => aller(cadrageDe(choixRef.current) ?? planEntier(plan)),
      zoomer: (facteur) => {
        const [px, py] = dansLePlan(vue, plan, 0.5, 0.5);
        aller(zoomerAutour(vue, facteur, px, py, plan));
      },
    };
    api.current.dessiner = dessiner;
    setPret(true);
    return () => {
      window.cancelAnimationFrame(image);
      svg.removeEventListener("pointermove", surPointeurBouge);
      svg.removeEventListener("pointerdown", surPointeurBas);
      svg.removeEventListener("pointerup", surPointeurHaut);
      svg.removeEventListener("pointercancel", surPointeurHaut);
      svg.removeEventListener("pointerleave", surSortie);
      svg.removeEventListener("click", surClic);
      svg.removeEventListener("dblclick", surDoubleClic);
      svg.removeEventListener("wheel", surMolette);
      svg.removeEventListener("touchstart", surDeuxDoigts);
      svg.removeEventListener("touchmove", surDeuxDoigts);
      zoneMedaillons?.removeEventListener("pointermove", surPointeurBouge as EventListener);
      zoneMedaillons?.removeEventListener("pointerleave", surSortie as EventListener);
      zoneMedaillons?.removeEventListener("click", surMedaillon as EventListener);
      window.clearTimeout(clicEnAttente);
      window.clearTimeout(bulleEnAttente);
      arreter();
      api.current = null;
    };
    // The map is wired once: what it reads afterwards comes through the refs above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A choice made: the shapes are outlined for it, and the map is framed on it only when the gesture asked for it (a descent,
  // a step back up; never the first time: it opens framed, and never a plain choice).
  const premier = useRef(true);
  useEffect(() => {
    api.current?.dessiner(etat.choix);
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (saut.current) {
      saut.current = false;
      return;
    }
    if (etat.cadrer) api.current?.cadrerChoix(etat.choix);
    else api.current?.verifierDecalage();
  }, [etat]);

  // The list of the communes, once a département is opened.
  const depChoisi = choix.dep === null ? undefined : depParCode.get(choix.dep);
  const codeChoisi = depChoisi?.code ?? null;
  const communesVoulues = codeChoisi !== null && choix.ouvert;
  // The page of a département has its communes already: no load for its list. Every other list comes from the index, which
  // is fetched whole a moment after the page is shown, so that a click finds it there.
  const listeDeLaPage = codeChoisi !== null && codeChoisi === depart.dep && communesDuDepart !== undefined;
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData === true) return;
    let annule = false;
    const lancer = () => {
      chargerIndexCommunes().then(
        (i) => {
          if (!annule) setCommunes(i);
        },
        () => {},
      );
    };
    const minuterie = window.setTimeout(lancer, 1500);
    return () => {
      annule = true;
      window.clearTimeout(minuterie);
    };
  }, []);
  useEffect(() => {
    if (!communesVoulues || listeDeLaPage || communes !== null || echec === codeChoisi) return;
    chargerIndexCommunes().then(setCommunes, () => setEchec(codeChoisi));
  }, [communesVoulues, codeChoisi, listeDeLaPage, communes, echec]);
  const enEchec = communesVoulues && echec === codeChoisi && !listeDeLaPage;

  useEffect(() => {
    const ul = liste.current;
    const li = commune === null ? null : ul?.querySelector<HTMLElement>(`[data-commune="${commune}"]`);
    if (ul && li) ul.scrollTop = Math.max(0, li.offsetTop - ul.offsetTop - ul.clientHeight / 3);
  }, [commune, communes, choix.dep, choix.ouvert]);

  const region = choix.region === null ? undefined : regionParCode.get(choix.region);
  const courant = depChoisi ?? region;
  const grandeVue = grandeVueDe(choix);
  const departementsDeLaRegion = useMemo(
    () =>
      region === undefined
        ? []
        : departements.filter((d) => d.region === region.code).sort((a, b) => parNom(a.nom, b.nom)),
    [departements, region],
  );
  // The commune list of a département: 20 000 communes filtered and sorted once per département, not at each render.
  const communesDuDep = useMemo((): CommuneDeListe[] => {
    if (!communesVoulues || codeChoisi === null) return [];
    if (listeDeLaPage)
      return (communesDuDepart ?? [])
        .map(([code, nom, n]) => ({ code: code ?? "", nom, n }))
        .sort((a, b) => parNom(a.nom, b.nom));
    return communes === null
      ? []
      : communes.communes.filter((c) => c.dep === codeChoisi).sort((a, b) => parNom(a.nom, b.nom));
  }, [communes, codeChoisi, communesVoulues, listeDeLaPage, communesDuDepart]);

  // The one list of the territories, at the level the map is on: the régions, then the départements of the opened région,
  // then the communes of the opened département.
  const niveauListe = communesVoulues ? "communes" : regionOuverte(choix) ? "departements" : "regions";

  const choisirRegion = (code: string) => {
    const seul = uniqueDep(code);
    setChoix(
      seul === undefined ? { region: code, dep: null, ouvert: false } : { region: code, dep: seul.code, ouvert: false },
    );
  };
  const ligne = (x: TerritoireCarte, auClic: () => void, codes: string[], choisie: boolean) => {
    const part = x.classe === "peu" || x.classe === "aucune" ? null : (pourcentDesSites(x) ?? 0);
    return (
      <li key={x.code}>
        <button
          type="button"
          className="carte-ligne"
          style={part === null ? undefined : ({ "--p": `${(100 * part) / echelle}%` } as CSSProperties)}
          onClick={auClic}
          aria-current={choisie ? "true" : undefined}
          onMouseEnter={() => api.current?.surligner(codes)}
          onMouseLeave={() => api.current?.surligner([])}
          onFocus={() => api.current?.surligner(codes)}
          onBlur={() => api.current?.surligner([])}
        >
          <span className={`pastille part-${x.classe}`} aria-hidden="true" />
          <span className="carte-ligne-nom">{x.nom}</span>
          <span className="carte-ligne-chiffre">{t.commun.domaines(x.total, nombre(x.total))}</span>
          {part === null ? (
            <span className="carte-ligne-part" aria-hidden="true">
              {x.classe === "peu" ? t.carte.sansChiffre : null}
            </span>
          ) : (
            <span className="carte-ligne-part">{formats(langue).pourcent(part, 1)}</span>
          )}
        </button>
      </li>
    );
  };
  const titreListe =
    niveauListe === "regions"
      ? t.carte.regions
      : niveauListe === "departements"
        ? t.carte.departements
        : enEchec
          ? t.commun.recherche.erreur
          : communes === null && !listeDeLaPage
            ? t.commun.recherche.chargement
            : t.carte.communes(nombre(communesDuDep.length));
  const Titre = courant === undefined ? "h3" : "h4";
  /** The view that the page opens on: France, or the région or the département that it is about. */
  const vueDuDepart = useMemo(() => {
    const boite = (
      depart.dep === null
        ? regions.find((r) => r.code === depart.region)
        : departements.find((d) => d.code === depart.dep)
    )?.boite;
    return boite === undefined || !boiteSurLePlan(boite, plan)
      ? planEntier(plan)
      : cadrer(boite, plan, depart.dep === null ? MARGE_REGION : MARGE_DEPARTEMENT);
  }, [regions, departements, depart]);
  const peutDescendreAuxDepartements =
    region !== undefined && depChoisi === undefined && !choix.ouvert && departementsDeLaRegion.length > 1;
  const peutDescendreAuxCommunes = depChoisi !== undefined && !choix.ouvert;

  return (
    <div
      className="carte-descente"
      ref={racine}
      data-pret={pret ? "oui" : undefined}
      data-zoom="non"
      data-niveau={niveauListe}
      data-grand={grandeVue}
    >
      <div className="carte-zone">
        <div className="carte-entete">
          <div className="carte-entete-ligne">
            {vide ? null : <Legende langue={langue} sansPart={sansPart} />}
            {vide ? null : <CommentLire langue={langue} sansPart={sansPart} />}
          </div>
          <p className="carte-credit">{CARTE_CADRE[langue].fond}</p>
        </div>
        <div className="carte-cadre">
          <FondDeCarte
            langue={langue}
            regions={regions}
            departements={departements}
            plan={plan}
            vue={vueDuDepart}
            depart={depart}
          />
          <div className="carte-bulle" ref={bulle} aria-hidden="true" hidden />
        </div>
        <div className="carte-outils" role="group" aria-label={t.carte.commandes}>
          <button
            type="button"
            className="bouton bouton-zoom"
            aria-label={t.carte.dezoomer}
            aria-disabled={grandeVue === undefined ? undefined : "true"}
            onClick={() => {
              if (grandeVue === undefined) api.current?.zoomer(1 / 1.7);
            }}
          >
            −
          </button>
          <button
            type="button"
            className="bouton bouton-zoom"
            aria-label={t.carte.zoomer}
            aria-disabled={grandeVue === undefined ? undefined : "true"}
            onClick={() => {
              if (grandeVue === undefined) api.current?.zoomer(1.7);
            }}
          >
            +
          </button>
          <button
            type="button"
            className="bouton"
            aria-disabled={decale || grandeVue !== undefined ? undefined : "true"}
            onClick={() => {
              // An overseas territory shown large: « Recentrer » goes back to the whole map of France.
              if (grandeVue !== undefined) setChoix({ region: null, dep: null, ouvert: false }, true);
              else if (decale) api.current?.recentrer();
            }}
          >
            {t.carte.recentrer}
          </button>
        </div>
      </div>
      <div className="carte-panneau">
        <p className="cache" role="status">
          {courant === undefined ? t.carte.racine : texteDe(courant)}
        </p>
        <nav className="carte-fil" aria-label={t.carte.fil}>
          <button
            type="button"
            className="carte-fil-lien"
            onClick={() => setChoix({ region: null, dep: null, ouvert: false }, true)}
            aria-current={courant === undefined ? "location" : undefined}
          >
            {t.carte.racine}
          </button>
          {region === undefined ? null : (
            <>
              <span aria-hidden="true">›</span>
              <button
                type="button"
                className="carte-fil-lien"
                onClick={() => setChoix({ region: region.code, dep: null, ouvert: true }, true)}
                aria-current={depChoisi === undefined ? "location" : undefined}
              >
                {region.nom}
              </button>
            </>
          )}
          {depChoisi === undefined || (region !== undefined && region.nom === depChoisi.nom) ? null : (
            <>
              <span aria-hidden="true">›</span>
              <span aria-current="location">{depChoisi.nom}</span>
            </>
          )}
        </nav>
        {courant === undefined ? (
          <p className="carte-invite">{t.carte.invite}</p>
        ) : (
          <div className="carte-fiche">
            <h3>{courant.nom}</h3>
            <p className="carte-chiffre">{texteDe(courant)}</p>
            <Repartition x={courant} langue={langue} />
            {peutDescendreAuxDepartements ? (
              <button
                type="button"
                className="bouton carte-descendre"
                onClick={() => setChoix({ region: region.code, dep: null, ouvert: true }, true)}
              >
                {t.carte.descendre.departements(nombre(departementsDeLaRegion.length))}
              </button>
            ) : null}
            {peutDescendreAuxCommunes ? (
              <button
                type="button"
                className="bouton carte-descendre"
                onClick={() => setChoix({ region: depChoisi.region, dep: depChoisi.code, ouvert: true }, true)}
              >
                {t.carte.descendre.communes}
              </button>
            ) : null}
            {/* On its own page, a région or a département has no link to itself. */}
            {(depChoisi === undefined ? depart.dep === null && depart.region : depart.dep) === courant.code ? null : (
              <p className="carte-liens">
                <Lien href={chemin(langue, courant.adresse)}>
                  {depChoisi === undefined ? t.carte.pageRegion : t.carte.pageDepartement}
                </Lien>
              </p>
            )}
          </div>
        )}
        {/* Before the list, which is longer than the panel: a field under it would be out of sight. */}
        <RechercheCommune
          langue={langue}
          onChoisir={(c) => {
            const dep = depParCode.get(c.dep);
            // A commune of a collectivity that the base map does not draw: its page opens.
            if (dep === undefined) return false;
            setCommune(c.code);
            setChoix({ region: dep.region, dep: dep.code, ouvert: true }, true);
            return true;
          }}
        />
        <div className="carte-liste-bloc">
          <Titre>{titreListe}</Titre>
          {sansPart || niveauListe === "communes" ? null : (
            <div className="carte-echelle" aria-hidden="true">
              <span>0</span>
              <span>{formats(langue).pourcent(echelle, 0)}</span>
            </div>
          )}
          {enEchec ? (
            <button type="button" className="bouton bouton-petit" onClick={() => setEchec(null)}>
              {t.commun.recherche.reessayer}
            </button>
          ) : null}
          {niveauListe === "communes" ? (
            communesDuDep.length > 0 ? (
              <ul
                className="carte-communes"
                tabIndex={0}
                ref={liste}
                aria-label={t.carte.communes(nombre(communesDuDep.length))}
              >
                {communesDuDep.map((c) => (
                  <li key={c.code} data-commune={c.code} className={c.code === commune ? "choisie" : undefined}>
                    <Lien href={chemin(langue, adresseCommune(c.code, c.nom))}>{c.nom}</Lien>
                    <span>{t.commun.domaines(c.n, nombre(c.n))}</span>
                  </li>
                ))}
              </ul>
            ) : null
          ) : (
            <ul className="carte-liste">
              {niveauListe === "regions"
                ? listeRegions.map((r) =>
                    ligne(r, () => choisirRegion(r.code), formes(r, departements), r.code === choix.region),
                  )
                : departementsDeLaRegion.map((d) =>
                    ligne(
                      d,
                      () => setChoix({ region: d.region, dep: d.code, ouvert: false }),
                      [d.code],
                      d.code === choix.dep,
                    ),
                  )}
              {niveauListe === "regions" && horsCarte.length > 0 ? (
                <>
                  <li className="carte-groupe">{CARTE_CADRE[langue].outreMer}</li>
                  {horsCarte.map((x) => (
                    <li key={x.code}>
                      <Lien href={chemin(langue, x.adresse)} className="carte-ligne carte-ligne-lien">
                        <span aria-hidden="true" />
                        <span className="carte-ligne-nom">{x.nom}</span>
                        <span className="carte-ligne-chiffre">{t.commun.domaines(x.domaines, nombre(x.domaines))}</span>
                      </Lien>
                    </li>
                  ))}
                </>
              ) : null}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** The département codes of a région, for the outline drawn when its row is pointed at. */
function formes(r: TerritoireCarte, departements: readonly TerritoireCarte[]): string[] {
  return departements.filter((d) => d.region === r.code).map((d) => d.code);
}

/** The breakdown of a territory's domains: a bar in four parts, and the same in words (the colour is never alone). */
function Repartition({ x, langue }: { x: TerritoireCarte; langue: Langue }) {
  const t = CARTE_TERRITOIRES[langue].commun;
  const { nombre } = formats(langue);
  const morceaux: [keyof typeof t.categories, number][] = [
    ["horsUE", x.horsUE],
    ["ueHorsFrance", x.ueHorsFrance],
    ["france", x.france],
    ["nonDetermine", x.nonDetermine],
    ["neRepondPas", x.neRepondPas],
  ];
  if (x.total === 0 || x.classe === "aucune") return null;
  return (
    <div className="repartition">
      <div className="repartition-barre" aria-hidden="true">
        {morceaux.map(([cle, n]) =>
          n === 0 ? null : <span key={cle} className={`repartition-${cle}`} style={{ flexGrow: n }} />,
        )}
      </div>
      <ul className="repartition-liste" aria-label={t.repartition}>
        {morceaux.map(([cle, n]) => (
          <li key={cle}>
            <span className={`pastille-r repartition-${cle}`} aria-hidden="true" />
            {t.categories[cle]}
            <b>{nombre(n)}</b>
          </li>
        ))}
      </ul>
      {x.total < SEUIL_PEU_DE_DOMAINES ? <p className="releve-note">{t.peu(nombre(SEUIL_PEU_DE_DOMAINES))}</p> : null}
    </div>
  );
}
