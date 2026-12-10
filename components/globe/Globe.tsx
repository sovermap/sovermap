"use client";

// The one 3D scene of the site (DESIGN.md §8), proposal A of the globe (rule 0.4): a static first image drawn by the
// server (the poster: the sphere, the land, the threads), the live WebGL scene that takes over, plates with the country
// and its figure placed so that they never overlap, the zoom (wheel, pinch, buttons, double click), the click that opens
// the country's page. The view of the session is kept for the next page (the language switch): the same globe, at once.
import { useRouter } from "next/navigation";
import { memo, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { JETONS } from "@/lib/design/tokens";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { NAVIGATEUR } from "@/lib/i18n/navigateur";
import { enregistrer, lire, memoriser } from "@/lib/etat-page";
import { IMAGE_MAX, longitudeRamenee, urlDeImage, validerReprise } from "./reprise";
import type { Etat, Scene } from "./commun";
import { estMonde, surSphere, type Fil } from "./geo";
import type { PosterGlobe } from "./poster";
import { nouvelleMemoire, placer, type Ancre, type Place, type Point } from "./placement";
import { arc, cachePar, DISTANCE_MIN, distanceDeRepos, molettePourLaPage, poseDeRepos, projeter, rayonFil, tangente, type Pose } from "./vue";
// Its styles live in app/globals.css, at the end (D.4: one stylesheet fewer on the Atlas's first view).

type Props = { fils: Fil[]; origine: Fil; liens: Record<string, string>; poster: PosterGlobe; langue: Langue };

/** Exposed for the measures (scripts/design): frame rate, pixel density, the plates as placed. */
type Mesure = { fps: number[]; dpr: number; pret: boolean; places?: Place[]; fils?: Point[][]; etat?: () => Etat & { distance: number; aspect: number }; avancementFils?: () => number };
declare global {
  interface Window {
    __sovermap3d?: Mesure;
    /** Set by the filming script only: a steady quality, whatever the frame rate. */
    __sovermapQualiteFixe?: boolean;
    /** Set by the measuring script only: no swing at rest, so that two images of the same view compare. */
    __sovermapSansDerive?: boolean;
  }
}

/** A radial gradient of the poster's light, in the 1000-unit square. */
const Lumiere = ({ id, d }: { id: string; d: PosterGlobe["mer"] }) => (
  <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={d.cx} cy={d.cy} r={d.r}>
    {d.arrets.map((s) => (
      <stop key={s.a} offset={s.a} stopColor={s.couleur} stopOpacity={s.opacite ?? 1} />
    ))}
  </radialGradient>
);

/**
 * The static scene (the poster): what the live one draws at the resting view, in the same order, so that the 3D takes its
 * place without a visible change: the halo, the sphere and its light, the land, the graticule, coasts and borders, the
 * threads, the rings at the countries of arrival, France. Never drawn again by a tap on a button.
 */
const Poster = memo(function Poster({ fils, origine, poster, pose, distance }: { fils: Fil[]; origine: Fil; poster: PosterGlobe; pose: Pose; distance: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const c = JETONS.scene;
  // The silhouette of the sphere in the 1000-unit square.
  const rayon = 500 / (Math.sqrt(distance * distance - 1) * tangente(1));
  const sur = (p: [number, number, number]) => {
    const q = projeter(p, pose, distance, 1);
    return { x: q.x * 1000, y: q.y * 1000, face: q.face };
  };
  const ecrire = (pts: { x: number; y: number }[]) => `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")}`;
  /** The width on screen (in the square's units) of something `taille` radii wide at the place's depth. */
  const largeurA = (taille: number, p: [number, number, number]) => (taille * 500) / (tangente(1) * projeter(p, pose, distance, 1).profondeur);
  const fil = (f: Fil) => {
    const pts = arc(origine, f, 64, 1 + rayonFil(f.sites) + 0.0015);
    const devant: string[] = [];
    const derriere: string[] = [];
    let course: { x: number; y: number }[] = [];
    let cache = false;
    const clore = () => {
      if (course.length > 1) (cache ? derriere : devant).push(ecrire(course));
      course = [];
    };
    for (const p of pts) {
      const h = cachePar(p, pose, distance);
      const q = sur(p);
      if (h !== cache) {
        // Both runs share the point where the thread passes behind the limb.
        if (course.length > 0) course.push(q);
        clore();
        cache = h;
      }
      course.push(q);
    }
    clore();
    const milieu = pts[32] ?? surSphere(origine.lat, origine.lon, 1);
    return { devant: devant.join(""), derriere: derriere.join(""), largeur: largeurA(2 * rayonFil(f.sites), milieu), couleur: f.horsUE ? c.fils.horsUE : c.fils.ue };
  };
  const france = surSphere(origine.lat, origine.lon, 1.002);
  const centreFrance = sur(france);
  const ordre = [...fils].sort((x, y) => y.sites - x.sites);
  return (
    <svg className="scene-poster" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <Lumiere id={`${id}-halo`} d={poster.halo} />
        <Lumiere id={`${id}-mer`} d={poster.mer} />
        <Lumiere id={`${id}-sol`} d={poster.sol} />
        <clipPath id={`${id}-disque`}>
          <circle cx={500} cy={500} r={rayon} />
        </clipPath>
      </defs>
      <circle cx={500} cy={500} r={poster.halo.r} fill={`url(#${id}-halo)`} />
      <circle cx={500} cy={500} r={rayon} fill={`url(#${id}-mer)`} />
      <g clipPath={`url(#${id}-disque)`}>
        <path d={poster.terre} fill={`url(#${id}-sol)`} />
      </g>
      <g className="poster-traits" fill="none">
        <path className="poster-quadrillage" d={poster.points} stroke={c.graticule} />
        <path d={poster.cotes} stroke={c.cote} strokeOpacity={0.8} />
        <path d={poster.frontieres} stroke={c.frontiere} strokeOpacity={0.55} />
      </g>
      <circle cx={centreFrance.x} cy={centreFrance.y} r={largeurA(0.011, france)} fill={c.filUE} />
      {ordre.map((f) => {
        const t = fil(f);
        return (
          <g key={f.code} fill="none" strokeLinecap="round" stroke={t.couleur} strokeWidth={t.largeur}>
            <path d={t.derriere} opacity={0.34} />
            <path d={t.devant} />
          </g>
        );
      })}
    </svg>
  );
});

/** A click on a country waits a moment for a possible second click: a double click zooms, it never opens a page. */
let minuterieClic = 0;
/** How long a click waits for a second one (ms): a double click, usually quicker than 300 ms, zooms and never opens a page. */
const DELAI_DOUBLE_CLIC = 350;

/** What the page remembers of a plate: its measured size (a plate is measured once). */
const tailles = new WeakMap<HTMLElement, { l: number; h: number }>();

/**
 * The one 3D scene of the site: begun as soon as the page is loaded and idle (the static scene is the same picture until
 * then), the threads whole from its first image, paused off screen, never a trap for scrolling on a phone.
 */
export function Globe({ fils, origine, liens, poster, langue }: Props) {
  const mots = NAVIGATEUR[langue].globe;
  const motsAtlas = NAVIGATEUR[langue].atlas;
  const { nombre } = formats(langue);
  const routeur = useRouter();
  const boite = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [etat, setEtat] = useState<"attente" | "pret" | "repli">("attente");
  const [tactile, setTactile] = useState(false);
  const [actif, setActif] = useState(false);
  // The image of the previous page, as a blob: address made of its checked bytes (reprise.ts): no string that came from the
  // history goes into the page.
  const [imageReprise, setImageReprise] = useState<string | null>(null);
  const [repris, setRepris] = useState(false);
  const actifRef = useRef(false);
  const majRef = useRef<(force?: boolean) => void>(() => {});
  useEffect(() => {
    actifRef.current = actif;
  });
  const tous = useMemo(() => [origine, ...fils], [origine, fils]);
  const parCode = useMemo(() => new Map(tous.map((f) => [f.code, f])), [tous]);
  const repos = useMemo(() => poseDeRepos(origine, fils), [origine, fils]);
  const distanceRepos = useMemo(() => distanceDeRepos(origine, fils), [origine, fils]);
  const ouvrir = (code: string) => {
    const lien = liens[code];
    if (lien === undefined) return;
    // The page is still the history entry's: what it keeps goes into it before it is left.
    memoriser();
    routeur.push(lien);
  };
  const ouvrirRef = useRef(ouvrir);
  useEffect(() => {
    ouvrirRef.current = ouvrir;
  });

  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const economie = nav.connection?.saveData === true;
    const faible = (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
    // A browser with no WebGL 2 at all keeps the static scene at once. Whether it can really create a context is asked when
    // the 3D starts: creating one holds the page for tens of milliseconds, and over a hundred in a browser just opened.
    const webgl = typeof WebGL2RenderingContext !== "undefined";
    const reprise = lire("globe", (v, origine) => validerReprise(v, origine, distanceRepos / DISTANCE_MIN));
    let annule = false;
    let nettoyer = () => {};
    // The scene as soon as it is built: freed if something fails before it is ready (the static scene then takes over).
    let creee: Scene | null = null;
    // The blob: address of the previous page's image, given back whenever it is replaced or dropped.
    let adresseImage: string | null = null;
    const poserImage = (adresse: string | null) => {
      if (adresseImage !== null) URL.revokeObjectURL(adresseImage);
      adresseImage = adresse;
      setImageReprise(adresse);
    };
    const conteneur = boite.current;

    // The plates: placed from the view (the live one, or the resting one on the static scene), written on the page.
    const memoire = nouvelleMemoire();
    let poses = new Map<string, { el: HTMLElement; filets: SVGLineElement[] }>();
    let derniere = "";
    // The static scene is the poster, a square drawn whole in the middle of the box (« meet »): the box may not be square
    // (a computer's screen limits its height), and the plates follow the box as the live scene does.
    const sourceStatique = (w: number, h: number) => ({ pose: repos, distance: distanceRepos, aspect: w / h });
    let source: (w: number, h: number) => { pose: Pose; distance: number; aspect: number } = sourceStatique;
    const echantillons = fils.map((f) => ({ code: f.code, points: arc(origine, f, 48, 1.006) }));
    const mettreAJour = (force = false) => {
      if (!conteneur) return;
      const w = conteneur.clientWidth;
      const h = conteneur.clientHeight;
      if (w === 0 || h === 0) return;
      const { pose, distance, aspect } = source(w, h);
      const cle = `${pose.lat.toFixed(2)}|${pose.lon.toFixed(2)}|${distance.toFixed(3)}|${w}|${h}`;
      if (!force && cle === derniere) return;
      derniere = cle;
      if (poses.size === 0) {
        poses = new Map(
          [...conteneur.querySelectorAll<HTMLElement>(".etiquette-pays")].map((el) => {
            const code = el.dataset["code"] ?? "";
            const taille = tailles.get(el) ?? { l: el.offsetWidth, h: el.offsetHeight };
            if (taille.l > 0) tailles.set(el, taille);
            return [code, { el, filets: [...conteneur.querySelectorAll<SVGLineElement>(`line[data-code="${code}"]`)] }];
          }),
        );
      }
      // Zoomed in, a plate stays against its point or is dropped (never one over another, never a long line): the country
      // stays in the bubble at the hover and in the list. France's plate and the plate that has the focus keep their
      // leader line; the plate that has the focus is placed first, then the biggest destinations.
      const zoome = distanceRepos / distance > 1.3;
      const codeActif =
        document.activeElement instanceof HTMLElement && document.activeElement.classList.contains("etiquette-pays")
          ? document.activeElement.dataset["code"]
          : undefined;
      const parSites = [...tous].sort((x, y) => Number(y.code === codeActif) - Number(x.code === codeActif) || y.sites - x.sites);
      const ancres: Ancre[] = [];
      const visibilite = new Map<string, number>();
      for (const f of parSites) {
        const q = projeter(surSphere(f.lat, f.lon, 1.004), pose, distance, aspect);
        // Facing the camera, and inside the round window of the globe (zoomed in, a country may leave it).
        const dedans = Math.hypot(q.x * w - w / 2, q.y * h - h / 2) < (Math.min(w, h) / 2) * 0.97;
        const v = dedans && q.face > 0.2 ? 1 : 0;
        visibilite.set(f.code, v);
        const p = poses.get(f.code);
        const t = p ? tailles.get(p.el) : undefined;
        if (v === 1 && p && t) {
          const sansLigne = zoome && f.code !== origine.code && f.code !== codeActif;
          ancres.push({ code: f.code, x: q.x * w, y: q.y * h, l: t.l, h: t.h, ...(sansLigne ? { sansLigne } : {}) });
        }
      }
      // The visible pieces of the threads, which the plates keep off.
      const filsEcran: Point[][] = [];
      for (const e of echantillons) {
        let morceau: Point[] = [];
        for (const p of e.points) {
          if (cachePar(p, pose, distance)) {
            if (morceau.length > 1) filsEcran.push(morceau);
            morceau = [];
            continue;
          }
          const q = projeter(p, pose, distance, aspect);
          morceau.push({ x: q.x * w, y: q.y * h });
        }
        if (morceau.length > 1) filsEcran.push(morceau);
      }
      const places = placer(ancres, filsEcran, { largeur: w, hauteur: h, basLibre: 8 }, memoire, { x: w / 2, y: h / 2 });
      const posees = new Map(places.map((p) => [p.code, p]));
      for (const [code, p] of poses) {
        const place = posees.get(code);
        const v = visibilite.get(code) ?? 0;
        // The plate that has the focus stays: the keyboard brings its country into view, and it must be read there.
        if (!place) {
          p.el.style.opacity = "0";
          p.el.dataset["visible"] = "non";
          for (const l of p.filets) l.style.opacity = "0";
          continue;
        }
        p.el.style.transform = `translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px)`;
        p.el.style.opacity = String(v);
        p.el.dataset["visible"] = v === 1 ? "oui" : "non";
        for (const l of p.filets) {
          if (place.ligne) {
            l.setAttribute("x1", place.ligne.x1.toFixed(1));
            l.setAttribute("y1", place.ligne.y1.toFixed(1));
            l.setAttribute("x2", place.ligne.x2.toFixed(1));
            l.setAttribute("y2", place.ligne.y2.toFixed(1));
          }
          l.style.opacity = place.ligne ? String(v) : "0";
        }
      }
      const mesure = window.__sovermap3d;
      if (mesure) {
        mesure.places = places;
        mesure.fils = filsEcran;
      }
    };
    majRef.current = mettreAJour;
    // The plates are measured again once the fonts are there (a plate measured before them would be too narrow).
    void document.fonts?.ready.then(() => {
      if (annule || !conteneur) return;
      for (const el of conteneur.querySelectorAll<HTMLElement>(".etiquette-pays")) tailles.delete(el);
      poses = new Map();
      mettreAJour(true);
      // The poster, the threads and the plates are placed: the globe shows itself, whole, at once (globals.css, « .scene »).
      // The layout is read first, so that the style written above is settled while no transition is allowed: the plates and their
      // lines are then already at their opacity when the globe shows, none fades in.
      void conteneur.offsetWidth;
      // One frame later: what the script decides at its start (the static scene, a kept view) is on the page by then.
      requestAnimationFrame(() => {
        if (!annule) conteneur.dataset["pose"] = "oui";
      });
    });

    async function demarrer() {
      // After the first paint and the load of the page ...
      await new Promise<void>((fin) => (document.readyState === "complete" ? fin() : window.addEventListener("load", () => fin(), { once: true })));
      // (the page may have gone meanwhile: no listener is put after the clean-up)
      if (annule) return;
      // ... when the main thread is free.
      await new Promise<void>((fin) => {
        if ("requestIdleCallback" in window) window.requestIdleCallback(() => fin(), { timeout: 1200 });
        else setTimeout(fin, 120);
      });
      if (annule) return;
      // Only now, a context is asked for (see `webgl` above): a browser that cannot create one keeps the static scene,
      // before the map and the 3D have been fetched.
      let contexte = false;
      try {
        contexte = document.createElement("canvas").getContext("webgl2") !== null;
      } catch {
        contexte = false;
      }
      if (!contexte) throw new Error("webgl2");
      // The map is checked when it arrives: a missing or malformed file shows the static scene, never a broken globe.
      const carte = async () => {
        const r = await fetch("/globe/monde.json");
        const donnees: unknown = r.ok ? await r.json() : null;
        if (!estMonde(donnees)) throw new Error("monde.json");
        return donnees;
      };
      const [module, monde] = await Promise.all([import("./scene"), carte()]);
      const canvas = toile.current;
      if (annule || !canvas || !conteneur) return;
      // The scene is built in steps, the main thread given back between them (no task of the start holds the page).
      const s = await module.creer({ canvas, monde, fils, origine, jetons: JETONS, reduit: reduit, fixe: window.__sovermapSansDerive === true, reprise: reprise ? { lat: reprise.lat, lon: reprise.lon, zoom: reprise.zoom } : null });
      if (annule) {
        s.liberer();
        return;
      }
      scene.current = s;
      creee = s;
      await s.preparer();
      if (annule) {
        s.liberer();
        scene.current = null;
        return;
      }
      const plafond = Math.min(2, window.devicePixelRatio || 1);
      let dpr = plafond;
      const mesure: Mesure = { fps: [], dpr, pret: false };
      mesure.etat = () => s.etat();
      mesure.avancementFils = () => s.avancementFils();
      window.__sovermap3d = mesure;
      // When the first image of the live scene was drawn (s), then the last one (a resized canvas is drawn again).
      let t0 = -1;
      let dernier = -1;
      const redimensionner = () => {
        s.taille(conteneur.clientWidth, conteneur.clientHeight, dpr);
        // A resized canvas is empty: drawn again in the same task, no frame shows the page through it.
        if (dernier >= 0) s.dessiner(dernier, 0);
        mettreAJour(true);
      };
      redimensionner();
      const ro = new ResizeObserver(redimensionner);
      ro.observe(conteneur);
      source = () => {
        const e = s.etat();
        return { pose: { lat: e.lat, lon: e.lon }, distance: e.distance, aspect: e.aspect };
      };
      let visible = true;
      let image = 0;
      let avant = 0;
      let compte = 0;
      let duree = 0;
      const boucle = (ms: number) => {
        image = 0;
        if (!visible || document.hidden) return;
        const t = ms / 1000;
        if (t0 < 0) {
          t0 = t;
          avant = t;
        }
        const dt = Math.min(0.1, t - avant);
        avant = t;
        const premiere = dernier < 0;
        dernier = t - t0;
        s.dessiner(dernier, dt);
        mettreAJour();
        if (premiere) prendreLaPlace();
        compte += 1;
        duree += dt;
        if (duree >= 1) {
          const fps = compte / duree;
          mesure.fps.push(Math.round(fps));
          if (mesure.fps.length > 300) mesure.fps.shift();
          // Quality follows the frame rate: fewer pixels when it drops, back up when it is comfortable.
          if (!window.__sovermapQualiteFixe) {
            if (fps < 45 && dpr > 1) {
              dpr = Math.max(1, dpr - 0.25);
              redimensionner();
            } else if (fps > 58 && dpr < plafond) {
              dpr = Math.min(plafond, dpr + 0.25);
              redimensionner();
            }
          }
          mesure.dpr = dpr;
          compte = 0;
          duree = 0;
        }
        image = requestAnimationFrame(boucle);
      };
      // The live scene takes the poster's place in the very frame of its first image (globals.css, data-dessin): the two
      // are the same picture, nothing is seen to change.
      const prendreLaPlace = () => {
        canvas.dataset.pret = "oui";
        conteneur.dataset["dessin"] = "oui";
        mesure.pret = true;
        setEtat("pret");
        // The image the previous page left (the kept view) goes at once: kept, it would show a second globe.
        poserImage(null);
      };
      const relancer = () => {
        if (!image && visible && !document.hidden) {
          avant = performance.now() / 1000;
          image = requestAnimationFrame(boucle);
        }
      };
      const io = new IntersectionObserver(
        ([entree]) => {
          visible = entree?.isIntersecting ?? true;
          relancer();
        },
        { threshold: 0.01 },
      );
      io.observe(conteneur);
      document.addEventListener("visibilitychange", relancer);
      // What the page keeps for the next one, asked when it leaves or when the language switch is used.
      const arreter = enregistrer("globe", (plein) => {
        const e = s.etat();
        const vue = { lat: e.lat, lon: longitudeRamenee(e.lon), zoom: e.zoom };
        if (!plein) return vue;
        const image = s.instantane(640);
        return image !== null && image.length <= IMAGE_MAX ? { ...vue, image } : vue;
      });
      relancer();
      creee = null;
      nettoyer = () => {
        delete conteneur.dataset["dessin"];
        arreter();
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", relancer);
        cancelAnimationFrame(image);
        s.liberer();
        scene.current = null;
      };
    }

    // The static scene: no WebGL, or the visitor asked for a light page. Its plates are placed once, and again when it is resized.
    const id = window.setTimeout(() => {
      poserImage(reprise?.image ? urlDeImage(reprise.image) : null);
      if (reprise) setRepris(true);
      if (economie || faible || !webgl) {
        poserImage(null);
        setEtat("repli");
        return;
      }
      setTactile(window.matchMedia("(pointer: coarse)").matches);
      void demarrer().catch(() => {
        // Whatever failed (the map, the shaders, the context), the scene already built is given back ...
        creee?.liberer();
        if (scene.current === creee) scene.current = null;
        creee = null;
        // ... and the static one stays, unless this run was cancelled (the page went, or the effect runs again: the next run decides).
        if (annule) return;
        source = sourceStatique;
        poserImage(null);
        setEtat("repli");
      });
    }, 0);
    return () => {
      annule = true;
      window.clearTimeout(id);
      nettoyer();
      if (adresseImage !== null) URL.revokeObjectURL(adresseImage);
    };
  }, [fils, origine, tous, repos, distanceRepos]);

  // The plates of the static scene are placed as soon as it is the one on the page (whatever made it so, at once or after
  // a failure of the 3D), and again when its box is resized.
  useEffect(() => {
    if (etat !== "repli") return;
    majRef.current(true);
    const conteneur = boite.current;
    if (!conteneur) return;
    const ro = new ResizeObserver(() => majRef.current(true));
    ro.observe(conteneur);
    return () => ro.disconnect();
  }, [etat]);

  useEffect(() => () => window.clearTimeout(minuterieClic), []);

  // The wheel zooms the globe; a turn that cannot zoom further (the whole globe is in view and the wheel goes down, or the
  // globe is at its nearest and the wheel goes up) is left to the page, which keeps its scroll in both directions: the
  // globe never traps it. Pinching on the pad (ctrl + wheel) zooms the page.
  useEffect(() => {
    const t = boite.current;
    if (!t) return;
    const roue = (e: WheelEvent) => {
      const s = scene.current;
      if (!s || e.ctrlKey) return;
      if (molettePourLaPage(e.deltaY, s.etat().zoom, s.zoomMax)) return;
      e.preventDefault();
      const r = t.getBoundingClientRect();
      s.calme();
      s.zoomer(Math.exp(-e.deltaY * 0.0022), ((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    t.addEventListener("wheel", roue, { passive: false });
    return () => t.removeEventListener("wheel", roue);
  }, [etat]);

  // The pointers on the globe: a drag turns it, two fingers zoom it, a short touch chooses a country, hovering says its figure.
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());

  const geste = useRef<{ x: number; y: number; t: number; bouge: number; type: string; bord: boolean; ecart: number } | null>(null);
  const position = (e: { clientX: number; clientY: number }) => {
    const r = boite.current?.getBoundingClientRect();
    if (!r) return { nx: 0, ny: 0 };
    return { nx: ((e.clientX - r.left) / r.width) * 2 - 1, ny: -(((e.clientY - r.top) / r.height) * 2 - 1) };
  };
  const dire = (code: string | null, e?: { clientX: number; clientY: number }) => {
    const b = bulle.current;
    scene.current?.survoler(code);
    const t = toile.current;
    if (t) t.style.cursor = code ? "pointer" : "";
    if (!b) return;
    const f = code ? parCode.get(code) : undefined;
    const r = boite.current?.getBoundingClientRect();
    // The plate of the country under the bubble gives way to it: the same words are never written twice.
    for (const el of boite.current?.querySelectorAll<HTMLElement>(".etiquette-pays") ?? []) {
      const sous = f && e && el.dataset["code"] === code && el !== document.activeElement ? "oui" : "non";
      if (el.dataset["sous"] !== sous) el.dataset["sous"] = sous;
    }
    if (!f || !e || !r) {
      b.dataset["visible"] = "non";
      return;
    }
    b.textContent = mots.survol(f.nom, nombre(f.sites), f.horsUE ? motsAtlas.horsUE : motsAtlas.dansUE);
    b.dataset["hors"] = f.horsUE ? "oui" : "non";
    b.dataset["visible"] = "oui";
    const x = Math.min(r.width - b.offsetWidth - 4, Math.max(4, e.clientX - r.left + 14));
    const y = Math.max(4, e.clientY - r.top - b.offsetHeight - 12);
    b.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
  };
  const surAppui = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // A touch that starts at the very edge of the screen belongs to the « back » gesture of the system.
    const bord = e.pointerType === "touch" && (e.clientX < 24 || e.clientX > window.innerWidth - 24);
    geste.current = { x: e.clientX, y: e.clientY, t: performance.now(), bouge: 0, type: e.pointerType, bord, ecart: 0 };
    if (bord) return;
    if (e.pointerType !== "touch" || actifRef.current) {
      e.currentTarget.setPointerCapture(e.pointerId);
      scene.current?.calme();
    }
    if (pointeurs.current.size === 2) {
      const [a, b] = [...pointeurs.current.values()];
      if (a && b && geste.current) geste.current.ecart = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const surMouvement = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = geste.current;
    if (!g) {
      if (e.pointerType === "mouse") {
        const { nx, ny } = position(e);
        dire(scene.current?.trouver(nx, ny, 14) ?? null, e);
      }
      return;
    }
    if (pointeurs.current.has(e.pointerId)) pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.bord) return;
    if (g.type === "touch" && !actifRef.current) return;
    if (pointeurs.current.size >= 2) {
      // Two fingers: the distance between them zooms the globe.
      const [a, b] = [...pointeurs.current.values()];
      if (a && b) {
        const ecart = Math.hypot(a.x - b.x, a.y - b.y);
        if (g.ecart > 0 && ecart > 0) {
          const { nx, ny } = position({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
          scene.current?.zoomer(ecart / g.ecart, nx, ny);
        }
        g.ecart = ecart;
        g.bouge += 99;
      }
      return;
    }
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    g.bouge += Math.abs(dx) + Math.abs(dy);
    g.x = e.clientX;
    g.y = e.clientY;
    dire(null);
    scene.current?.glisser(dx, dy);
  };
  const surRelache = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = geste.current;
    pointeurs.current.delete(e.pointerId);
    if (pointeurs.current.size > 0) return;
    geste.current = null;
    // Nothing to explore before the 3D is there: a tap then leaves the page's scroll alone.
    if (!g || g.bord || etat !== "pret") return;
    scene.current?.lacher();
    if (g.bouge < 8 && performance.now() - g.t < 600) {
      const { nx, ny } = position(e);
      // A finger is less exact than a mouse: a wider reach.
      const code = scene.current?.trouver(nx, ny, g.type === "touch" ? 30 : 14) ?? null;
      if (g.type === "touch" && !actifRef.current) setActif(true);
      else if (code) {
        if (g.type === "touch") ouvrirRef.current(code);
        else {
          window.clearTimeout(minuterieClic);
          minuterieClic = window.setTimeout(() => ouvrirRef.current(code), DELAI_DOUBLE_CLIC);
        }
      }
    }
  };
  const surAnnulation = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    pointeurs.current.delete(e.pointerId);
    geste.current = null;
    scene.current?.lacher();
  };
  const surDoubleClic = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    window.clearTimeout(minuterieClic);
    const s = scene.current;
    if (!s) return;
    const { nx, ny } = position(e);
    if (s.etat().zoom > 2.2) s.recentrer();
    else s.zoomer(2, nx, ny);
  };
  const surTouche = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const s = scene.current;
    if (!s || e.target !== e.currentTarget) return;
    const pas = 6;
    const tourner = (dx: number, dy: number) => {
      s.calme();
      s.glisser(dx, dy);
      s.lacher();
    };
    switch (e.key) {
      case "ArrowLeft":
        tourner(-pas * 3, 0);
        break;
      case "ArrowRight":
        tourner(pas * 3, 0);
        break;
      case "ArrowUp":
        tourner(0, -pas * 3);
        break;
      case "ArrowDown":
        tourner(0, pas * 3);
        break;
      case "+":
      case "=":
        s.calme();
        s.zoomer(1.4);
        break;
      case "-":
      case "_":
        s.calme();
        s.zoomer(1 / 1.4);
        break;
      case "Home":
      case "0":
        s.recentrer();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  const repli = etat === "repli";
  return (
    <>
      <div
        ref={boite}
        className="scene"
        data-actif={actif ? "oui" : "non"}
        data-etat={etat}
        data-reprise={imageReprise ? "oui" : "non"}
        data-repris={repris ? "oui" : "non"}
        role="group"
        aria-label={mots.titre}
        aria-describedby="scene-aide-clavier"
        tabIndex={0}
        onKeyDown={surTouche}
      >
        <p className="cache">{mots.descriptionScene}</p>
        <p id="scene-aide-clavier" className="cache">
          {mots.aideClavier}
        </p>
        <Poster fils={fils} origine={origine} poster={poster} pose={repos} distance={distanceRepos} />
        {/* eslint-disable-next-line @next/next/no-img-element -- the globe as the previous page left it, a blob address */}
        {imageReprise ? <img className="scene-instantane" src={imageReprise} alt="" /> : null}
        {repli ? null : (
          <canvas
            ref={toile}
            aria-hidden="true"
            onPointerDown={surAppui}
            onPointerMove={surMouvement}
            onPointerUp={surRelache}
            onPointerCancel={surAnnulation}
            onPointerLeave={() => dire(null)}
            onDoubleClick={surDoubleClic}
          />
        )}
        <svg className="filets" aria-hidden="true">
          {tous.map((f) => (
            <g key={f.code}>
              <line className="filet-halo" data-code={f.code} style={{ opacity: 0 }} />
              <line data-code={f.code} style={{ opacity: 0 }} />
            </g>
          ))}
        </svg>
        <nav className="etiquettes" aria-label={mots.etiquettes}>
          <ul role="list">
            {tous.map((f) => {
              const lien = liens[f.code];
              const contenu = (
                <>
                  {f.nom}
                  {mots.separateurPlaque}
                  <b>{nombre(f.sites)}</b>
                </>
              );
              const commun = {
                className: "etiquette-pays",
                style: { opacity: 0 },
                "data-code": f.code,
                "data-hors-ue": f.horsUE ? "oui" : "non",
                "aria-label": mots.etiquette(f.nom, nombre(f.sites)),
                onPointerEnter: () => scene.current?.survoler(f.code),
                onPointerLeave: () => scene.current?.survoler(null),
                onFocus: () => {
                  scene.current?.survoler(f.code);
                  if (boite.current?.querySelector<HTMLElement>(`.etiquette-pays[data-code="${f.code}"]`)?.dataset["visible"] !== "oui") scene.current?.centrer(f.code);
                  majRef.current(true);
                },
                onBlur: () => {
                  scene.current?.survoler(null);
                  majRef.current(true);
                },
              };
              return (
                <li key={f.code} role="listitem">
                  {lien === undefined ? (
                    <span className="etiquette-pays" style={{ opacity: 0 }} data-code={f.code} data-hors-ue={f.horsUE ? "oui" : "non"}>
                      {contenu}
                    </span>
                  ) : (
                    <a {...commun} href={lien}>
                      {contenu}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div ref={bulle} className="scene-bulle" data-visible="non" aria-hidden="true" />
        {/* The controls are there from the first image with the rest of the globe (nothing arrives later); they do nothing until the 3D is ready. */}
        {etat !== "repli" ? (
          <div className="scene-outils">
            {/* In the server's page, shown on a touch screen only (globals.css): nothing is added once the script runs. */}
            <button type="button" className="bouton bouton-explorer" aria-disabled={etat === "pret" ? undefined : true} aria-pressed={actif} onClick={() => etat === "pret" && setActif((a) => !a)}>
              {actif ? mots.terminer : mots.explorer}
            </button>
            <button type="button" className="bouton bouton-zoom" aria-disabled={etat === "pret" ? undefined : true} aria-label={mots.zoomMoins} onClick={() => scene.current?.zoomer(1 / 1.5)}>
              {mots.signeZoomMoins}
            </button>
            <button type="button" className="bouton bouton-zoom" aria-disabled={etat === "pret" ? undefined : true} aria-label={mots.zoomPlus} onClick={() => scene.current?.zoomer(1.5)}>
              {mots.signeZoomPlus}
            </button>
            <button type="button" className="bouton" aria-disabled={etat === "pret" ? undefined : true} onClick={() => scene.current?.recentrer()}>
              {mots.recentrer}
            </button>
          </div>
        ) : null}
      </div>
      {repli ? <p className="scene-aide">{mots.repli}</p> : null}
      {etat === "pret" && tactile && actif ? <p className="scene-aide">{mots.aideTactile}</p> : null}
    </>
  );
}
