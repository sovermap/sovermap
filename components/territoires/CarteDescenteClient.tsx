"use client";

// The interactive layer of the territories' map that descends (chantier 4). The map itself is an SVG drawn by
// the server (children: it is there, coloured, without a script); here it is moved (drag), zoomed (wheel, two fingers,
// buttons, double click) by changing its `viewBox`, its territories are pointed at (a bubble with the figure) and chosen
// (a click or a tap descends: région, département, then the list of its communes). Nothing navigates by itself: the
// panel beside the map holds the links, and is the keyboard's way into the map (the shapes are not tab stops: the
// panel's buttons do what a click on a shape does). On a phone one finger scrolls the page, two move the map.
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { TerritoireCarte } from "@/lib/donnees/carte-territoires";
import { pourcentEntier, SEUIL_PEU_DE_DOMAINES } from "@/lib/donnees/territoires-parts";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";
import { adresseCommune } from "@/lib/donnees/territoires";
import type { IndexCommunes } from "@/lib/territoires-recherche";
import { enregistrer, lire } from "./etat-vue";
import { chargerIndexCommunes, RechercheCommune } from "./RechercheCommune";
import {
  adoucir,
  borner,
  cadrer,
  dansLePlan,
  entre,
  molettePourLaPage,
  type Plan,
  validerVue,
  type Vue,
  zoomDe,
  zoomerAutour,
} from "./vue-carte";

type Choix = { region: string | null; dep: string | null };
/** What the panel lists of a commune: its code, its name and its number of domains. */
export type CommuneDeListe = { code: string; nom: string; n: number };
type Props = {
  langue: Langue;
  regions: TerritoireCarte[];
  departements: TerritoireCarte[];
  plan: Plan;
  depart: Choix;
  /** The communes of the département the page is about (its page has them already): its list needs no load. */
  communesDuDepart?: readonly CommuneDeListe[] | undefined;
  children: ReactNode;
};

const SVG_NS = "http://www.w3.org/2000/svg";
/** The list of a département's communes comes from the index, unless it is the page's own département (already in the page). */
const listeVientDeLIndex = (dep: string | null, depart: Choix, communesDuDepart: Props["communesDuDepart"]): boolean =>
  dep !== null && !(dep === depart.dep && communesDuDepart !== undefined);
/** French alphabetical order, with one collator for all the sorts (`localeCompare(…, "fr")` builds one per call). */
const COLLATEUR = new Intl.Collator("fr");
const parNom = (a: string, b: string) => COLLATEUR.compare(a, b);
/** What the map answers to: a département's shape, or the inset that holds an overseas one (the whole inset, not only the island's pixels). */
const elementDeCarte = (cible: EventTarget | null): SVGElement | null =>
  cible instanceof SVGPathElement || (cible instanceof SVGRectElement && cible.dataset["encart"] !== undefined)
    ? cible
    : null;
const codeDe = (forme: SVGElement): string | undefined => forme.dataset["dep"] ?? forme.dataset["encart"];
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
  if (!Array.isArray(c) || c.length !== 2) return null;
  const [r, d] = c as unknown[];
  const dep = typeof d === "string" ? deps.get(d) : undefined;
  const region = dep !== undefined ? dep.region : typeof r === "string" && regions.has(r) ? r : null;
  return { choix: { region, dep: dep?.code ?? null }, vue: validerVue(vue, plan) };
}

export function CarteDescenteClient({
  langue,
  regions,
  departements,
  plan,
  depart,
  communesDuDepart,
  children,
}: Props) {
  const t = CARTE_TERRITOIRES[langue];
  const { nombre } = formats(langue);
  const racine = useRef<HTMLDivElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const [choix, setChoixDirect] = useState<Choix>(depart);
  /**
   * A choice made by the reader (a tap, a click, Enter) is applied after the frame that follows the gesture: that frame
   * shows what costs nothing (the bubble, the button pressed) and the browser is free again at once; then the colours,
   * the panel and the framing follow (about 200 ms on a phone). Measured on 04/12/2026: the interaction used to wait for
   * all of it before its first paint (INP 300 ms, over the budget of 100).
   */
  const [pret, setPret] = useState(false);
  const [tactile, setTactile] = useState(false);
  const [communes, setCommunes] = useState<IndexCommunes | null>(null);
  const setChoix = (c: Choix) => {
    const appliquer = () => window.requestAnimationFrame(() => window.setTimeout(() => setChoixDirect(c), 0));
    if (communes !== null || !listeVientDeLIndex(c.dep, depart, communesDuDepart)) appliquer();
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
  const outreMer = useMemo(
    () => departements.filter((d) => d.code.length === 3).sort((a, b) => parNom(a.nom, b.nom)),
    [departements],
  );
  const listeRegions = useMemo(() => [...regions].sort((a, b) => parNom(a.nom, b.nom)), [regions]);

  // What the handlers below read now, whatever the render they were made in.
  const vueRef = useRef<Vue>({ x: 0, y: 0, w: plan.l });
  const choixRef = useRef<Choix>(depart);
  const api = useRef<{
    aller: (v: Vue, immediat?: boolean) => void;
    zoomer: (facteur: number) => void;
    surligner: (codes: readonly string[]) => void;
    cadrerChoix: (c: Choix, immediat?: boolean) => void;
    dessiner: (c: Choix) => void;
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
    return t.commun.chiffre(x.nom, domaines, formats(langue).pourcent(pourcentEntier(x) ?? 0, 0));
  };

  useEffect(() => {
    const conteneur = racine.current;
    const svg = conteneur?.querySelector("svg");
    const cadre = conteneur?.querySelector<HTMLElement>(".carte-cadre");
    const bubble = bulle.current;
    const hachure = svg?.querySelector("pattern");
    if (!conteneur || !svg || !cadre || !bubble) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTactile(window.matchMedia("(pointer: coarse)").matches);
    const contour = svg.querySelector(".carte-contour");
    const choisi = svg.querySelector(".carte-choix");
    const formes = [...svg.querySelectorAll<SVGPathElement>("path[data-dep]")];
    const encarts = [...svg.querySelectorAll<SVGRectElement>("rect[data-encart]")];
    let vue: Vue = (() => {
      const [x = 0, y = 0, w = plan.l] = (svg.getAttribute("viewBox") ?? "").split(" ").map(Number);
      return { x, y, w };
    })();
    vueRef.current = vue;
    let image = 0;

    const ecrire = (v: Vue) => {
      vue = borner(v, plan);
      vueRef.current = vue;
      svg.setAttribute(
        "viewBox",
        `${vue.x.toFixed(2)} ${vue.y.toFixed(2)} ${vue.w.toFixed(2)} ${((vue.w * plan.h) / plan.l).toFixed(2)}`,
      );
      const z = zoomDe(vue, plan);
      conteneur.dataset["zoom"] = z > 1.02 ? "oui" : "non";
      // The hatching keeps its spacing on screen, whatever the zoom.
      hachure?.setAttribute("patternTransform", `rotate(45) scale(${(1 / z).toFixed(4)})`);
    };
    const aller = (cible: Vue, immediat = false) => {
      window.cancelAnimationFrame(image);
      const depart0 = vue;
      const fin = borner(cible, plan);
      if (immediat || reduit) {
        ecrire(fin);
        return;
      }
      // The first frame after a gesture is the gesture's own (colours, panel, buttons): the view starts to move in the
      // next one, so that the page does not lay out and paint the whole map twice in one frame.
      image = window.requestAnimationFrame(() => {
        const debut = performance.now();
        const pas = (maintenant: number) => {
          const t01 = Math.min(1, (maintenant - debut) / DUREE_CADRAGE);
          ecrire(t01 >= 1 ? fin : entre(depart0, fin, adoucir(t01), plan));
          if (t01 < 1) image = window.requestAnimationFrame(pas);
        };
        image = window.requestAnimationFrame(pas);
      });
    };
    const cadrerChoix = (c: Choix, immediat = false) => {
      const cible =
        c.dep !== null ? depParCode.get(c.dep) : c.region !== null ? regionParCode.get(c.region) : undefined;
      aller(
        cible === undefined
          ? { x: 0, y: 0, w: plan.l }
          : cadrer(cible.boite, plan, c.dep !== null ? MARGE_DEPARTEMENT : MARGE_REGION),
        immediat,
      );
    };

    // The state of the page's other visit (the other language, the back button).
    const lu = lire("carte", (v) => validerEtat(v, new Set(regions.map((r) => r.code)), depParCode, plan));
    if (lu !== null) {
      saut.current = true;
      // Not in the effect's own body (a render of its own, after the page is hydrated); after the index of the
      // communes when the list needs it, so that the panel appears whole.
      if (listeVientDeLIndex(lu.choix.dep, depart, communesDuDepart)) {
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
      c: [choixRef.current.region, choixRef.current.dep],
      v: [Math.round(vue.x), Math.round(vue.y), Math.round(vue.w)],
    }));

    /** The outlines drawn over the shapes: the hovered territory's, the chosen département's. */
    const tracer = (groupe: Element | null, codes: readonly string[]) => {
      if (!groupe) return;
      groupe.replaceChildren(
        ...codes.flatMap((code) => {
          // A copy of the outline, never a <use>: a <use> would draw it with the fill of the shape under it.
          const d = svg.querySelector(`#t-${code}`)?.getAttribute("d");
          if (d === null || d === undefined) return [];
          const trait = document.createElementNS(SVG_NS, "path");
          trait.setAttribute("d", d);
          trait.setAttribute("fill-rule", "evenodd");
          return [trait];
        }),
      );
    };
    const surligner = (codes: readonly string[]) => tracer(contour, codes);
    const dessiner = (c: Choix) => {
      const niveau = c.region === null ? "region" : "departement";
      if (svg.dataset["niveau"] !== niveau) svg.dataset["niveau"] = niveau;
      let outre = false;
      for (const f of formes) {
        // Only the shapes whose focus changes are written: a write with the same value restyles it all the same.
        const dedans = f.dataset["reg"] === c.region;
        const focus = c.region === null || dedans ? "oui" : "non";
        if (f.dataset["focus"] !== focus) f.dataset["focus"] = focus;
        // The insets of the overseas départements (a three-digit code) sit on the plan beside metropolitan France.
        if (dedans && (f.dataset["dep"]?.length ?? 0) === 3) outre = true;
      }
      for (const r of encarts) {
        const focus = c.region === null || r.dataset["reg"] === c.region ? "oui" : "non";
        if (r.dataset["focus"] !== focus) r.dataset["focus"] = focus;
      }
      const marque = outre ? "oui" : "non";
      if (svg.dataset["outre"] !== marque) svg.dataset["outre"] = marque;
      tracer(choisi, c.dep === null ? [] : [c.dep]);
    };
    dessiner(choixRef.current);

    /** The territory a shape stands for now: its département when it is in the chosen région, its région otherwise. */
    const territoireDe = (forme: SVGElement): { x: TerritoireCarte; codes: string[] } | null => {
      const code = codeDe(forme);
      const dep = code === undefined ? undefined : depParCode.get(code);
      if (dep === undefined) return null;
      const c = choixRef.current;
      if (c.region !== null && dep.region === c.region) return { x: dep, codes: [dep.code] };
      const region = dep.region === null ? undefined : regionParCode.get(dep.region);
      if (region === undefined) return null;
      return {
        x: region,
        codes: formes.filter((f) => f.dataset["reg"] === region.code).map((f) => f.dataset["dep"] ?? ""),
      };
    };

    let survole = "";
    // The bubble is placed in the next frame, from the last pointer position: reading the layout in the handler would
    // force the page's style and layout there, and the frame would do them again after the choice's own changes.
    let placement = 0;
    let dernierPointeur = { x: 0, y: 0 };
    const placerBulle = () => {
      placement = 0;
      if (bubble.hidden) return;
      const r = cadre.getBoundingClientRect();
      const px = Math.min(Math.max(dernierPointeur.x - r.left + 14, 0), Math.max(0, r.width - bubble.offsetWidth));
      const py = Math.max(0, dernierPointeur.y - r.top - bubble.offsetHeight - 12);
      bubble.style.transform = `translate(${px.toFixed(0)}px, ${py.toFixed(0)}px)`;
    };
    const montrerBulle = (x: TerritoireCarte, e: PointerEvent) => {
      bubble.textContent = texteDe(x);
      bubble.hidden = false;
      dernierPointeur = { x: e.clientX, y: e.clientY };
      if (placement === 0) placement = window.requestAnimationFrame(placerBulle);
    };
    const cacherBulle = () => {
      window.cancelAnimationFrame(placement);
      placement = 0;
      bubble.hidden = true;
      survole = "";
      surligner([]);
    };

    const pointeurs = new Map<number, { x: number; y: number }>();
    let glisse: { x: number; y: number; vue: Vue; actif: boolean } | null = null;
    let pincement: { d0: number; vue: Vue; cx: number; cy: number } | null = null;
    let ignorerClic = false;
    const rect = () => svg.getBoundingClientRect();
    const fraction = (e: { clientX: number; clientY: number }): [number, number] => {
      const r = rect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };

    const surPointeurBouge = (e: PointerEvent) => {
      if (pointeurs.has(e.pointerId)) pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pincement && pointeurs.size >= 2) {
        const [a, b] = [...pointeurs.values()];
        if (!a || !b) return;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const r = rect();
        const [fx0, fy0] = [(pincement.cx - r.left) / r.width, (pincement.cy - r.top) / r.height];
        const [px, py] = dansLePlan(pincement.vue, plan, fx0, fy0);
        // The zoom of the fingers' spread, and the move of their middle.
        let v = zoomerAutour(pincement.vue, d / pincement.d0, px, py, plan);
        const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        v = { ...v, x: v.x - ((mx - pincement.cx) * v.w) / r.width, y: v.y - ((my - pincement.cy) * v.w) / r.width };
        ecrire(v);
        ignorerClic = true;
        return;
      }
      if (glisse && e.pointerType === "mouse" && (e.buttons & 1) === 1) {
        const dx = e.clientX - glisse.x;
        const dy = e.clientY - glisse.y;
        if (!glisse.actif && Math.hypot(dx, dy) > 5) {
          glisse.actif = true;
          svg.setPointerCapture(e.pointerId);
          cacherBulle();
        }
        if (glisse.actif) {
          const k = glisse.vue.w / rect().width;
          ecrire({ ...glisse.vue, x: glisse.vue.x - dx * k, y: glisse.vue.y - dy * k });
          ignorerClic = true;
        }
        return;
      }
      if (e.pointerType !== "mouse") return;
      const cible = elementDeCarte(e.target);
      const info = cible === null ? null : territoireDe(cible);
      if (info === null) {
        if (survole !== "") cacherBulle();
        return;
      }
      if (survole !== info.x.code + info.x.region) {
        survole = info.x.code + info.x.region;
        surligner(info.codes);
      }
      montrerBulle(info.x, e);
    };
    const surPointeurBas = (e: PointerEvent) => {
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
        window.cancelAnimationFrame(image);
      } else if (e.pointerType === "mouse" && e.button === 0) {
        glisse = { x: e.clientX, y: e.clientY, vue, actif: false };
        ignorerClic = false;
        window.cancelAnimationFrame(image);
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
    /** What a click on a shape chooses: the shape's département inside the chosen région, its région otherwise. */
    const choisirForme = (dep: TerritoireCarte) => {
      const c = choixRef.current;
      const suivant: Choix =
        c.region !== null && dep.region === c.region
          ? { region: dep.region, dep: c.dep === dep.code ? null : dep.code }
          : { region: dep.region, dep: null };
      // A région with a single département (an overseas one) goes straight down to it.
      const seul =
        suivant.dep === null &&
        suivant.region !== null &&
        departements.filter((d) => d.region === suivant.region).length === 1;
      setChoix(seul ? { region: suivant.region, dep: dep.code } : suivant);
    };
    let clicEnAttente = 0;
    // The tap's bubble is hidden by a timer of its own: the previous one is cancelled before a new tap sets another, so that a
    // second tap's bubble is never hidden early by the first tap's timer (the fresh review of PR 55).
    let bulleEnAttente = 0;
    const surClic = (e: MouseEvent) => {
      // The second click of a double click chooses nothing: the double click zooms.
      if (ignorerClic || e.detail > 1) return;
      const cible = elementDeCarte(e.target);
      const code = cible === null ? undefined : codeDe(cible);
      const dep = code === undefined ? undefined : depParCode.get(code);
      if (dep === undefined) return;
      if ((e as PointerEvent).pointerType === "mouse") {
        window.clearTimeout(clicEnAttente);
        clicEnAttente = window.setTimeout(() => choisirForme(dep), DELAI_DOUBLE_CLIC);
        return;
      }
      choisirForme(dep);
      // A tap shows the figure where it landed, for a moment, and goes nowhere.
      if ((e as PointerEvent).pointerType === "touch") {
        const info = cible === null ? null : territoireDe(cible);
        if (info !== null) {
          montrerBulle(info.x, e as PointerEvent);
          window.clearTimeout(bulleEnAttente);
          bulleEnAttente = window.setTimeout(cacherBulle, 2600);
        }
      }
    };
    const surDoubleClic = (e: MouseEvent) => {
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
      window.cancelAnimationFrame(image);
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

    api.current = {
      aller,
      cadrerChoix,
      surligner,
      dessiner: () => {},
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
      window.clearTimeout(clicEnAttente);
      window.clearTimeout(bulleEnAttente);
      arreter();
      api.current = null;
    };
    // The map is wired once: what it reads afterwards comes through the refs above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A choice made: the shapes are coloured for it, and the map is framed on it (not the first time: it opens framed).
  const premier = useRef(true);
  useEffect(() => {
    api.current?.dessiner(choix);
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (saut.current) {
      saut.current = false;
      return;
    }
    api.current?.cadrerChoix(choix);
  }, [choix]);

  // The list of the communes, once a département is chosen.
  const depChoisi = choix.dep === null ? undefined : depParCode.get(choix.dep);
  const codeChoisi = depChoisi?.code ?? null;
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
    if (codeChoisi === null || listeDeLaPage || communes !== null || echec === codeChoisi) return;
    chargerIndexCommunes().then(setCommunes, () => setEchec(codeChoisi));
  }, [codeChoisi, listeDeLaPage, communes, echec]);
  const enEchec = codeChoisi !== null && echec === codeChoisi && !listeDeLaPage;

  useEffect(() => {
    const ul = liste.current;
    const li = commune === null ? null : ul?.querySelector<HTMLElement>(`[data-commune="${commune}"]`);
    if (ul && li) ul.scrollTop = Math.max(0, li.offsetTop - ul.offsetTop - ul.clientHeight / 3);
  }, [commune, communes, choix.dep]);

  const region = choix.region === null ? undefined : regionParCode.get(choix.region);
  const courant = depChoisi ?? region;
  const enfants = useMemo(
    () =>
      region === undefined || codeChoisi !== null
        ? []
        : departements.filter((d) => d.region === region.code).sort((a, b) => parNom(a.nom, b.nom)),
    [departements, region, codeChoisi],
  );
  // The commune list of a département: 20 000 communes filtered and sorted once per département, not at each render.
  const communesDuDep = useMemo((): CommuneDeListe[] => {
    if (codeChoisi === null) return [];
    if (listeDeLaPage) return [...(communesDuDepart ?? [])].sort((a, b) => parNom(a.nom, b.nom));
    return communes === null
      ? []
      : communes.communes.filter((c) => c.dep === codeChoisi).sort((a, b) => parNom(a.nom, b.nom));
  }, [communes, codeChoisi, listeDeLaPage, communesDuDepart]);

  const choisirRegion = (code: string) => {
    const seul = departements.filter((d) => d.region === code);
    setChoix(seul.length === 1 && seul[0] ? { region: code, dep: seul[0].code } : { region: code, dep: null });
  };
  const ligne = (x: TerritoireCarte, auClic: () => void, codes: string[]) => (
    <li key={x.code}>
      <button
        type="button"
        className="carte-ligne"
        onClick={auClic}
        onMouseEnter={() => api.current?.surligner(codes)}
        onMouseLeave={() => api.current?.surligner([])}
        onFocus={() => api.current?.surligner(codes)}
        onBlur={() => api.current?.surligner([])}
      >
        <span className={`pastille part-${x.classe}`} aria-hidden="true" />
        <span className="carte-ligne-nom">{x.nom}</span>
        <span className="carte-ligne-chiffre">
          {t.commun.domaines(x.total, nombre(x.total))}
          {x.classe === "peu" || x.classe === "aucune"
            ? ""
            : ` · ${formats(langue).pourcent(pourcentEntier(x) ?? 0, 0)}`}
        </span>
      </button>
    </li>
  );

  return (
    <div
      className="carte-descente"
      ref={racine}
      data-pret={pret ? "oui" : undefined}
      data-zoom="non"
      data-tactile={tactile ? "oui" : undefined}
    >
      <div className="carte-zone">
        <div className="carte-cadre">
          {children}
          <div className="carte-bulle" ref={bulle} aria-hidden="true" hidden />
        </div>
        <div className="carte-outils">
          <button
            type="button"
            className="bouton"
            aria-label={t.carte.dezoomer}
            onClick={() => api.current?.zoomer(1 / 1.7)}
          >
            −
          </button>
          <button type="button" className="bouton" aria-label={t.carte.zoomer} onClick={() => api.current?.zoomer(1.7)}>
            +
          </button>
          <button type="button" className="bouton" onClick={() => setChoix({ region: null, dep: null })}>
            {t.carte.recentrer}
          </button>
        </div>
        <div className="carte-outre-mer" role="group" aria-label={t.carte.outreMer}>
          <span>{t.carte.outreMer}</span>
          {outreMer.map((d) => (
            <button
              key={d.code}
              type="button"
              className="bouton bouton-petit"
              onClick={() => setChoix({ region: d.region, dep: d.code })}
            >
              {d.nom}
            </button>
          ))}
        </div>
        <p className="releve-note">{tactile ? t.carte.aideTactile : t.carte.aide}</p>
      </div>
      <div className="carte-panneau">
        <p className="cache" role="status">
          {courant === undefined ? t.carte.racine : texteDe(courant)}
        </p>
        <nav className="carte-fil" aria-label={t.carte.fil}>
          <button
            type="button"
            className="carte-fil-lien"
            onClick={() => setChoix({ region: null, dep: null })}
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
                onClick={() => choisirRegion(region.code)}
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
          <>
            <h3>{t.carte.regions}</h3>
            <ul className="carte-liste">
              {listeRegions.map((r) => ligne(r, () => choisirRegion(r.code), formes(r, departements)))}
            </ul>
          </>
        ) : (
          <>
            <h3>{courant.nom}</h3>
            <p className="carte-chiffre">{texteDe(courant)}</p>
            <Repartition x={courant} langue={langue} />
            {enfants.length > 0 ? (
              <>
                <h4>{t.carte.departements}</h4>
                <ul className="carte-liste">
                  {enfants.map((d) => ligne(d, () => setChoix({ region: d.region, dep: d.code }), [d.code]))}
                </ul>
              </>
            ) : null}
            {depChoisi === undefined ? null : (
              <>
                <h4>
                  {enEchec
                    ? t.commun.recherche.erreur
                    : communes === null && !listeDeLaPage
                      ? t.commun.recherche.chargement
                      : t.carte.communes(nombre(communesDuDep.length))}
                </h4>
                {enEchec ? (
                  <button type="button" className="bouton bouton-petit" onClick={() => setEchec(null)}>
                    {t.commun.recherche.reessayer}
                  </button>
                ) : null}
                {communesDuDep.length > 0 ? (
                  <ul
                    className="carte-communes"
                    tabIndex={0}
                    ref={liste}
                    aria-label={t.carte.communes(nombre(communesDuDep.length))}
                  >
                    {communesDuDep.map((c) => (
                      <li key={c.code} data-commune={c.code} className={c.code === commune ? "choisie" : undefined}>
                        <Link href={chemin(langue, adresseCommune(c.code, c.nom))} prefetch={false}>
                          {c.nom}
                        </Link>
                        <span>{t.commun.domaines(c.n, nombre(c.n))}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            )}
            <p className="carte-liens">
              <Link href={chemin(langue, courant.adresse)} prefetch={false}>
                {depChoisi === undefined ? t.carte.pageRegion : t.carte.pageDepartement}
              </Link>
            </p>
          </>
        )}
        <RechercheCommune
          langue={langue}
          onChoisir={(c) => {
            const dep = depParCode.get(c.dep);
            // A commune of a collectivity that the base map does not draw: its page opens.
            if (dep === undefined) return false;
            setCommune(c.code);
            setChoix({ region: dep.region, dep: dep.code });
            return true;
          }}
        />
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
      <p className="releve-note">{x.total < SEUIL_PEU_DE_DOMAINES ? t.peu(nombre(SEUIL_PEU_DE_DOMAINES)) : null}</p>
    </div>
  );
}
