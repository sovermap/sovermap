"use client";

// The one 3D scene of the site (DESIGN.md §8), proposal A of the globe: a static first image drawn by the
// server (the poster: the sphere, the land, the threads), the live WebGL scene that takes over, plates with the country
// and its figure placed so that they never overlap, the zoom (wheel, pinch, buttons, double click), the click that opens
// the country's page. The view of the session is kept for the next page (the language switch): the same globe, at once.
import { useRouter } from "next/navigation";
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { JETONS } from "@/lib/design/tokens";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { NAVIGATEUR } from "@/lib/i18n/navigateur";
import { enregistrer, lire, memoriser } from "@/lib/etat-page";
import { IMAGE_MAX, longitudeRamenee, urlDeImage, validerReprise } from "./reprise";
import type { Etat, Scene } from "./commun";
import { prendreLaCarte, sceneFixe } from "./carte";
import { lireCarte, surSphere, type Fil } from "./geo";
import { creerGlobe } from "./moteur";
import type { PosterGlobe } from "./poster";
import { nouvelleMemoire, type Place, type Point } from "./placement";
import { poserLePoster } from "./pose-precoce";
import { POSE_PRECOCE } from "./pose-precoce.gen";
import { calculerPlaques, echantillonsDe, ecrirePlaques, plaquesDe, type PlaqueDom } from "./plaques";
import { arc, cachePar, DISTANCE_MIN, distanceDeRepos, molettePourLaPage, poseDeRepos, projeter, rayonFil, sitesMax, tangente, type Pose } from "./vue";
// Its styles live in app/globals.css, at the end (D.4: one stylesheet fewer on the Atlas's first view).

type Props = { fils: Fil[]; origine: Fil; liens: Record<string, string>; poster: PosterGlobe; langue: Langue };

/** Exposed for the measures (scripts/design): frame rate, pixel density, the plates as placed. */
type Mesure = {
  fps: number[];
  dpr: number;
  pret: boolean;
  places?: Place[];
  fils?: Point[][];
  etat?: () => Etat & { distance: number; aspect: number };
};
declare global {
  interface Window {
    __sovermap3d?: Mesure;
    /** Set by the filming script only: a steady quality, whatever the frame rate. */
    __sovermapQualiteFixe?: boolean;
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
  const maximum = sitesMax(fils);
  const fil = (f: Fil) => {
    const pts = arc(origine, f, 64, 1 + rayonFil(f.sites, maximum) + 0.0015);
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
    return { devant: devant.join(""), derriere: derriere.join(""), largeur: largeurA(2 * rayonFil(f.sites, maximum), milieu), couleur: f.horsUE ? c.fils.horsUE : c.fils.ue };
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
      <g className="poster-corps">
        <circle cx={500} cy={500} r={poster.halo.r} fill={`url(#${id}-halo)`} />
        <circle cx={500} cy={500} r={rayon} fill={`url(#${id}-mer)`} />
        <g clipPath={`url(#${id}-disque)`}>
          <path className="poster-terre" d={poster.terre} fill={`url(#${id}-sol)`} />
        </g>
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
/** If the page is not on the screen, its plates placed, within this time (ms), the 3D begins all the same. */
const DELAI_POSE_MAX = 4000;
/** How long nothing has been drawn when a move is over (s): between two images of a move there is much less. */
const FIN_DU_GESTE = 0.1;
/** How long the globe waits for a graphics card that the browser took back (s), before the static scene takes its place. */
const SANS_CARTE_MAX = 3;
const attendre = (ms: number) => new Promise<void>((fin) => setTimeout(fin, ms));

/**
 * Settled once the first image of the visit is on the screen. The graphics card prepares it until then, and a canvas asked
 * for sooner holds the page while it does (0.1 s on a first visit, measured on a computer).
 */
const premiereImage = () =>
  new Promise<void>((fin) => {
    if (!PerformanceObserver.supportedEntryTypes.includes("paint")) return fin();
    new PerformanceObserver((vues, guet) => {
      if (vues.getEntriesByName("first-contentful-paint").length === 0) return;
      guet.disconnect();
      fin();
    }).observe({ type: "paint", buffered: true });
  });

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
  // The image of the previous page, as a blob: address made of its checked bytes (reprise.ts): no string that came from the
  // history goes into the page.
  const [imageReprise, setImageReprise] = useState<string | null>(null);
  const [repris, setRepris] = useState(false);
  const majRef = useRef<(force?: boolean) => void>(() => {});
  const tous = useMemo(() => [origine, ...fils], [origine, fils]);
  /** What the early pose needs to place the plates before the scripts have run (pose-precoce.ts). */
  const donneesPose = useMemo(() => JSON.stringify({ origine, fils }), [origine, fils]);
  const parCode = useMemo(() => new Map(tous.map((f) => [f.code, f])), [tous]);
  const repos = useMemo(() => poseDeRepos(origine), [origine]);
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

  // After a click in the site the inline script does not run: the resting plates are placed here, before the first
  // paint, and the page arrives whole.
  useLayoutEffect(() => {
    const conteneur = boite.current;
    if (conteneur && conteneur.dataset["pose"] !== "oui") poserLePoster(conteneur);
  }, []);

  useEffect(() => {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    let poses = new Map<string, PlaqueDom>();
    let derniere = "";
    // The box the plates were placed in: in the same box, while the globe is at rest, they only follow their points.
    let placeesDans = "";
    // « Recentrer » has landed: the plates take back the places of the arrival, as placed afresh on the resting view.
    const oublier = () => {
      memoire.clear();
      derniere = "";
      placeesDans = "";
    };
    // The static scene is the poster, a square drawn whole in the middle of the box (« meet »): the box may not be square
    // (a computer's screen limits its height), and the plates follow the box as the live scene does.
    const sourceStatique = (w: number, h: number) => ({ pose: repos, distance: distanceRepos, aspect: w / h });
    let source: (w: number, h: number) => { pose: Pose; distance: number; aspect: number } = sourceStatique;
    const echantillons = echantillonsDe(origine, fils);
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
        poses = plaquesDe(conteneur);
        for (const { el } of poses.values()) {
          const taille = tailles.get(el) ?? { l: el.offsetWidth, h: el.offsetHeight };
          if (taille.l > 0) tailles.set(el, taille);
        }
      }
      const codeActif =
        document.activeElement instanceof HTMLElement && document.activeElement.classList.contains("etiquette-pays")
          ? document.activeElement.dataset["code"]
          : undefined;
      const { places, filsEcran, visibilite } = calculerPlaques({
        w,
        h,
        pose,
        distance,
        aspect,
        distanceRepos,
        origine,
        tous,
        echantillons,
        taille: (code) => {
          const p = poses.get(code);
          return p ? tailles.get(p.el) : undefined;
        },
        codeActif,
        memoire,
        fige: placeesDans === `${w}|${h}` && scene.current?.enRepos() === true,
      });
      placeesDans = `${w}|${h}`;
      // The plate that has the focus stays: the keyboard brings its country into view, and it must be read there.
      ecrirePlaques(poses, { places, visibilite, filsEcran });
      const mesure = window.__sovermap3d;
      if (mesure) {
        mesure.places = places;
        mesure.fils = filsEcran;
      }
    };
    majRef.current = mettreAJour;
    // The plates are measured again once the fonts are there (a plate measured before them would be too narrow).
    const remesurer = () => {
      if (annule || !conteneur) return;
      for (const el of conteneur.querySelectorAll<HTMLElement>(".etiquette-pays")) tailles.delete(el);
      poses = new Map();
      placeesDans = "";
      // Places held from the fallback font's sizes are not kept: placed afresh, as the early script does.
      memoire.clear();
      mettreAJour(true);
    };
    // `fonts.ready` may settle before the fonts are asked for: the page is also measured at the very moment it is
    // unveiled (its fonts are there then, components/design/PageEntiere.tsx), as the early script does.
    const racinePage = document.documentElement;
    const guetPolices = racinePage.hasAttribute("data-polices")
      ? new MutationObserver(() => {
          if (racinePage.hasAttribute("data-polices")) return;
          guetPolices?.disconnect();
          remesurer();
        })
      : null;
    guetPolices?.observe(racinePage, { attributes: true, attributeFilter: ["data-polices"] });
    void document.fonts?.ready.then(() => {
      if (annule || !conteneur) return;
      remesurer();
      // The poster, the threads and the plates are placed: the globe shows itself, whole, at once (globals.css, « .scene »).
      // The layout is read first, so that the style written above is settled while no transition is allowed: the plates and their
      // lines are then already at their opacity when the globe shows, none fades in.
      void conteneur.offsetWidth;
      // One frame later: what the script decides at its start (the static scene, a kept view) is on the page by then.
      requestAnimationFrame(() => {
        if (!annule) conteneur.dataset["pose"] = "oui";
        poseFaite();
      });
    });

    // Settled once the plates are placed (the page is then whole): the 3D waits for it (see `demarrer`).
    let poseFaite = () => {};
    const posee = new Promise<void>((fin) => {
      poseFaite = fin;
    });

    /** Whatever failed (the map, the shaders, the card), the scene already built is given back and the static one stays. */
    const abandonner = () => {
      nettoyer();
      nettoyer = () => {};
      creee?.liberer();
      if (scene.current === creee) scene.current = null;
      creee = null;
      // Unless this run was cancelled (the page went, or the effect runs again: the next run decides).
      if (annule) return;
      source = sourceStatique;
      poserImage(null);
      setEtat("repli");
    };

    async function demarrer() {
      // After the first paint and the load of the page: its map comes then, at the lowest priority (carte.ts).
      await new Promise<void>((fin) => (document.readyState === "complete" ? fin() : window.addEventListener("load", () => fin(), { once: true })));
      // (the page may have gone meanwhile: no listener is put after the clean-up)
      if (annule) return;
      const reponse = await prendreLaCarte();
      // Checked when it is read: a missing or malformed file shows the static scene, never a broken globe.
      const lue = reponse.ok ? lireCarte(await reponse.json()) : null;
      if (lue === null) throw new Error("carte.json");
      // The 3D is built once the page is whole and on the screen, its plates placed (a safety delay if they never are), and its
      // main thread free.
      await Promise.race([Promise.all([posee, premiereImage()]), attendre(DELAI_POSE_MAX)]);
      await new Promise<void>((fin) => {
        if ("requestIdleCallback" in window) window.requestIdleCallback(() => fin(), { timeout: 1200 });
        else setTimeout(fin, 120);
      });
      const canvas = toile.current;
      if (annule || !canvas || !conteneur) return;
      // The scene is built in steps, the main thread given back between them (no task of the start holds the page). Whether the
      // browser can really create a WebGL context is known only now: one that cannot keeps the static scene.
      const s = await creerGlobe({
        canvas,
        carte: lue,
        fils,
        origine,
        jetons: JETONS,
        reduit: reduit,
        reprise: reprise ? { lat: reprise.lat, lon: reprise.lon, zoom: reprise.zoom } : null,
        surMouvement: () => (conteneur.dataset["mouvement"] = "oui"),
        surRetour: oublier,
      });
      if (annule) {
        s.liberer();
        return;
      }
      scene.current = s;
      creee = s;
      const plafond = Math.min(2, window.devicePixelRatio || 1);
      // The density of the moves, which follows the frame rate, and the one in use: at rest nothing is drawn any more, and
      // the image that stays is always the sharpest.
      let dpr = plafond;
      let densite = plafond;
      const mesure: Mesure = { fps: [], dpr, pret: false };
      mesure.etat = () => s.etat();
      window.__sovermap3d = mesure;
      // When the first image of the live scene was drawn (s), then the last one (a resized canvas is drawn again).
      let t0 = -1;
      let dernier = -1;
      let pris = false;
      // The live scene takes the poster's place in the very frame of its first image (globals.css, data-dessin): the two
      // are the same picture, nothing is seen to change.
      const prendreLaPlace = () => {
        pris = true;
        canvas.dataset.pret = "oui";
        conteneur.dataset["dessin"] = "oui";
        mesure.pret = true;
        setEtat("pret");
        // The image the previous page left (the kept view) goes at once: kept, it would show a second globe.
        poserImage(null);
      };
      const dessiner = (dt: number, encore = false) => {
        const dessinee = s.dessiner(dernier, dt, encore);
        if (dessinee && !pris) prendreLaPlace();
        return dessinee;
      };
      const redimensionner = () => {
        s.taille(conteneur.clientWidth, conteneur.clientHeight, densite);
        // A resized canvas is empty: drawn again in the same task, no frame shows the page through it.
        if (dernier >= 0) dessiner(0);
        mettreAJour(true);
      };
      const passerA = (d: number) => {
        if (d === densite) return;
        densite = d;
        redimensionner();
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
      let calme = 0;
      let sansCarte = 0;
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
        dernier = t - t0;
        // A card taken back is given again as soon as the page is seen; one that is not leaves the static scene.
        sansCarte = s.prete() ? 0 : sansCarte + dt;
        if (sansCarte > SANS_CARTE_MAX) return abandonner();
        const dessinee = dessiner(dt);
        mettreAJour();
        calme = dessinee ? 0 : calme + dt;
        if (calme > FIN_DU_GESTE) {
          compte = 0;
          duree = 0;
          passerA(plafond);
        } else {
          compte += 1;
          duree += dt;
          if (dessinee) passerA(dpr);
        }
        // The frame rate, which sets the quality, is that of the moves alone.
        if (duree >= 1) {
          const fps = compte / duree;
          mesure.fps.push(Math.round(fps));
          if (mesure.fps.length > 300) mesure.fps.shift();
          // Quality follows the frame rate: fewer pixels when it drops, back up when it is comfortable.
          if (!window.__sovermapQualiteFixe) {
            if (fps < 45) dpr = Math.max(1, dpr - 0.25);
            else if (fps > 58) dpr = Math.min(plafond, dpr + 0.25);
            passerA(dpr);
          }
          mesure.dpr = dpr;
          compte = 0;
          duree = 0;
        }
        image = requestAnimationFrame(boucle);
      };
      const relancer = () => {
        if (!image && visible && !document.hidden) {
          avant = performance.now() / 1000;
          image = requestAnimationFrame(boucle);
        }
      };
      // Back on the page: drawn again whatever became of the canvas meanwhile (a phone may empty it).
      const revenir = () => {
        if (!document.hidden && dernier >= 0) dessiner(0, true);
        relancer();
      };
      const io = new IntersectionObserver(
        ([entree]) => {
          visible = entree?.isIntersecting ?? true;
          relancer();
        },
        { threshold: 0.01 },
      );
      io.observe(conteneur);
      document.addEventListener("visibilitychange", revenir);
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
        delete conteneur.dataset["mouvement"];
        arreter();
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", revenir);
        cancelAnimationFrame(image);
        s.liberer();
        scene.current = null;
      };
    }

    // The static scene: no WebGL, or the visitor asked for a light page. Its plates are placed once, and again when it is resized.
    const id = window.setTimeout(() => {
      poserImage(reprise?.image ? urlDeImage(reprise.image) : null);
      if (reprise) setRepris(true);
      if (sceneFixe()) {
        poserImage(null);
        setEtat("repli");
        return;
      }
      void demarrer().catch(abandonner);
    }, 0);
    return () => {
      annule = true;
      guetPolices?.disconnect();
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
      s.zoomer(Math.exp(-e.deltaY * 0.0022), ((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    t.addEventListener("wheel", roue, { passive: false });
    return () => t.removeEventListener("wheel", roue);
  }, [etat]);

  // The pointers on the globe: a drag turns it, two fingers zoom it, a short touch chooses a country, hovering says its figure.
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());

  /** `sens`: what a finger does, decided by its first move: across turns the globe, up or down scrolls the page. */
  const geste = useRef<{ x: number; y: number; t: number; bouge: number; type: string; bord: boolean; ecart: number; sens: "tourne" | "defile" | null; plaque: boolean } | null>(null);
  /** A drag that began on a plate and turned the globe: the click the browser might still send to the plate's link is dropped. */
  const clicAbandonne = useRef(false);
  const minuterieAbandon = useRef(0);
  /** When the page last scrolled: a touch that stops a scroll is not a choice (F.2). */
  const dernierDefilement = useRef(-Infinity);
  useEffect(() => {
    const noter = () => (dernierDefilement.current = performance.now());
    window.addEventListener("scroll", noter, { passive: true });
    return () => window.removeEventListener("scroll", noter);
  }, []);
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
  /**
   * `plaque`: the finger landed on a country's plate, not on the globe. A plate never captures the gesture (G.1): a drag that
   * begins on it turns the globe from its first to its last pixel, like one that begins on the disc; only a short touch
   * is the plate's own (its link opens the country's page).
   */
  const surAppui = (e: ReactPointerEvent<HTMLElement>, plaque = false) => {
    window.clearTimeout(minuterieAbandon.current);
    clicAbandonne.current = false;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // A touch that starts at the very edge of the screen belongs to the « back » gesture of the system.
    const bord = e.pointerType === "touch" && (e.clientX < 24 || e.clientX > window.innerWidth - 24);
    const sens = e.pointerType === "touch" ? null : "tourne";
    geste.current = { x: e.clientX, y: e.clientY, t: performance.now(), bouge: 0, type: e.pointerType, bord, ecart: 0, sens, plaque };
    if (bord) return;
    // A finger is captured by the browser itself; the page may still take it back to scroll (touch-action: pan-y).
    if (e.pointerType !== "touch") e.currentTarget.setPointerCapture(e.pointerId);
    if (pointeurs.current.size === 2) {
      const [a, b] = [...pointeurs.current.values()];
      if (a && b && geste.current) geste.current.ecart = Math.hypot(a.x - b.x, a.y - b.y);
      // Two fingers never choose a country, even without moving.
      if (geste.current) geste.current.bouge = 99;
    }
  };
  const surMouvement = (e: ReactPointerEvent<HTMLElement>) => {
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
        g.sens = "tourne";
      }
      return;
    }
    if (g.sens === null) {
      const tx = e.clientX - g.x;
      const ty = e.clientY - g.y;
      if (Math.hypot(tx, ty) < 8) return;
      g.sens = Math.abs(tx) >= Math.abs(ty) ? "tourne" : "defile";
      // The turn starts from here: the globe never jumps by the distance it took to decide.
      g.x = e.clientX;
      g.y = e.clientY;
      g.bouge += 99;
    }
    if (g.sens === "defile") return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    g.bouge += Math.abs(dx) + Math.abs(dy);
    g.x = e.clientX;
    g.y = e.clientY;
    dire(null);
    scene.current?.glisser(dx, dy);
  };
  /** After one of two fingers leaves, the turn goes on from where the other one is: never a jump by the gap. */
  const reprendreDuDoigt = () => {
    const g = geste.current;
    const reste = [...pointeurs.current.values()][0];
    if (!g || !reste) return;
    g.x = reste.x;
    g.y = reste.y;
    g.ecart = 0;
  };
  const surRelache = (e: ReactPointerEvent<HTMLElement>) => {
    const g = geste.current;
    pointeurs.current.delete(e.pointerId);
    if (pointeurs.current.size > 0) return reprendreDuDoigt();
    geste.current = null;
    // Nothing to choose before the 3D is there.
    if (!g || g.bord || etat !== "pret") return;
    scene.current?.lacher();
    // On a plate: a turn is the globe's (and the plate's click is dropped), a short touch is the plate's own, its link's.
    // Before the 3D is there (or without it) nothing turns: the guard above lets the link win, on purpose.
    if (g.plaque) {
      if (g.bouge >= 8) {
        clicAbandonne.current = true;
        minuterieAbandon.current = window.setTimeout(() => (clicAbandonne.current = false), 400);
      }
      return;
    }
    const arretDeDefilement = g.type === "touch" && g.t - dernierDefilement.current < 150;
    if (g.bouge < 8 && performance.now() - g.t < 600 && !arretDeDefilement) {
      const { nx, ny } = position(e);
      // A finger is less exact than a mouse: a wider reach.
      const code = scene.current?.trouver(nx, ny, g.type === "touch" ? 30 : 14) ?? null;
      if (code) {
        if (g.type === "touch") ouvrirRef.current(code);
        else {
          window.clearTimeout(minuterieClic);
          minuterieClic = window.setTimeout(() => ouvrirRef.current(code), DELAI_DOUBLE_CLIC);
        }
      }
    }
  };
  const surAnnulation = (e: ReactPointerEvent<HTMLElement>) => {
    pointeurs.current.delete(e.pointerId);
    if (pointeurs.current.size > 0) return reprendreDuDoigt();
    geste.current = null;
    scene.current?.lacher();
  };
  const surDoubleClic = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    window.clearTimeout(minuterieClic);
    const s = scene.current;
    if (!s) return;
    const { nx, ny } = position(e);
    // Close to the nearest the camera comes (a fixed 2.2 was out of reach once the threads got lower: the zoom's limit is 2.19).
    if (s.etat().zoom > s.zoomMax * 0.9) s.recentrer();
    else s.zoomer(2, nx, ny);
  };
  const surTouche = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const s = scene.current;
    if (!s || e.target !== e.currentTarget) return;
    const pas = 6;
    const tourner = (dx: number, dy: number) => {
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
        s.zoomer(1.4);
        break;
      case "-":
      case "_":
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
  // The sphere's share of the window's width, for the glow behind it (globals.css, « .scene::before »): the poster's own radius.
  const partSphere = { "--sphere": (1 / (Math.sqrt(distanceRepos * distanceRepos - 1) * tangente(1))).toFixed(4) } as CSSProperties;
  return (
    <>
      <div
        ref={boite}
        className="scene"
        style={partSphere}
        data-fils={donneesPose}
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
        {/* The poster's light, painted before the first paint (lumiere.ts); the live canvas; the poster's lines over
            both, until the globe moves. */}
        <canvas className="poster-lumiere" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the globe as the previous page left it, a blob address */}
        {imageReprise ? <img className="scene-instantane" src={imageReprise} alt="" /> : null}
        {repli ? null : (
          <canvas
            ref={toile}
            className="scene-toile"
            aria-hidden="true"
            onPointerDown={surAppui}
            onPointerMove={surMouvement}
            onPointerUp={surRelache}
            onPointerCancel={surAnnulation}
            onPointerLeave={() => dire(null)}
            onDoubleClick={surDoubleClic}
          />
        )}
        <Poster fils={fils} origine={origine} poster={poster} pose={repos} distance={distanceRepos} />
        <svg className="filets" aria-hidden="true">
          {tous.map((f) => (
            <g key={f.code}>
              <line className="filet-halo" data-code={f.code} style={{ opacity: 0 }} />
              <line data-code={f.code} style={{ opacity: 0 }} />
            </g>
          ))}
        </svg>
        <nav
          className="etiquettes"
          aria-label={mots.etiquettes}
          onPointerDown={(e) => e.pointerType === "touch" && surAppui(e, true)}
          onPointerMove={(e) => e.pointerType === "touch" && surMouvement(e)}
          onPointerUp={(e) => e.pointerType === "touch" && surRelache(e)}
          onPointerCancel={(e) => e.pointerType === "touch" && surAnnulation(e)}
          onClickCapture={(e) => {
            if (!clicAbandonne.current) return;
            clicAbandonne.current = false;
            // A key's click (Enter on a focused plate) has no position: it is never the end of a drag.
            if (e.detail === 0) return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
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
                    // The page keeps the globe's view before the link is followed, as for a country clicked on the sphere.
                    <a {...commun} href={lien} onClick={memoriser}>
                      {contenu}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div ref={bulle} className="scene-bulle" data-visible="non" aria-hidden="true" />
        {/* The controls are there from the first image with the rest of the globe (nothing arrives later); they do nothing until the
            3D is ready. In the static scene its sentence takes their place: nothing under the globe moves. */}
        {repli ? (
          <p className="scene-aide">{mots.repli}</p>
        ) : (
          <div className="scene-outils">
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
        )}
        {/* The plates are placed here, as soon as the box is laid out and the fonts are there, not when the scripts have run (pose-precoce.ts). */}
        <script dangerouslySetInnerHTML={{ __html: POSE_PRECOCE }} />
      </div>
    </>
  );
}
