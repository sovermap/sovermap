"use client";

// The globe of the home page (DESIGN.md §8): the still image and the names, written by the server, then the live scene that
// takes the image's place without a change to be seen. A drag turns it, the wheel, two fingers and the keys zoom it, a click
// opens the country's page. The view of the session is kept for the next page (the language switch): the same globe, at once.
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { CommentLireGlobe } from "@/components/atlas/CommentLireGlobe";
import { enregistrer, lire, memoriser } from "@/lib/etat-page";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";
import { NAVIGATEUR } from "@/lib/i18n/navigateur";
import { DEMANDE, prendreLaCarte, sceneFixe } from "./carte";
import { coinDe, type Scene } from "./commun";
import { creerEtiquettes } from "./etiquettes";
import { lireCarte, type Fil } from "./geo";
import { creerScene } from "./moteur";
import type { NomEcrit } from "./noms";
import { IMAGE_MAX, longitudeRamenee, urlDeImage, validerReprise } from "./reprise";
import { molettePourLaPage, REPOS, ZOOM_MAX } from "./vue";

type Props = {
  fils: Fil[];
  origine: Fil;
  liens: Record<string, string>;
  /** The still image (affiche.ts) and the names in the sky (noms.ts), written by the server. */
  affiche: string;
  noms: NomEcrit[];
  langue: Langue;
};

/** From this width the globe stands behind the text, on the right (app/globals.css, « .scene »). */
const GRAND_ECRAN = "(min-width: 62rem)";
/** How long a click waits for a second one (ms): a double click, usually quicker than 300 ms, zooms and never opens a page. */
const DELAI_DOUBLE_CLIC = 350;
/** If the first image of the page is not on the screen within this time (ms), the live scene begins all the same. */
const DELAI_IMAGE_MAX = 4000;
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
const inactif = () =>
  new Promise<void>((fin) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => fin(), { timeout: 1200 });
    else setTimeout(fin, 120);
  });

/**
 * The one 3D scene of the site: begun as soon as the page is loaded and idle (the still image is the same picture until then),
 * never drawn at rest, never a trap for the scroll of a phone.
 */
export function Globe({ fils, origine, liens, affiche, noms, langue }: Props) {
  const mots = NAVIGATEUR[langue].globe;
  const motsAtlas = NAVIGATEUR[langue].atlas;
  const { nombre } = formats(langue);
  const routeur = useRouter();
  const boite = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const bulle = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [etat, setEtat] = useState<"attente" | "pret" | "repli">("attente");
  /** Counts the canvases: one whose card was given back is never used again. */
  const [serie, setSerie] = useState(0);
  // The image of the previous page, as a blob: address made of its checked bytes (reprise.ts): no string that came from the
  // history goes into the page.
  const [imageReprise, setImageReprise] = useState<string | null>(null);
  const parCode = useMemo(() => new Map([origine, ...fils].map((f) => [f.code, f])), [origine, fils]);
  const auCiel = useMemo(() => new Set(noms.map((n) => n.code)), [noms]);
  const image = useMemo(() => ({ __html: affiche }), [affiche]);
  const ouvrir = (code: string) => {
    const lien = liens[code];
    if (lien === undefined) return;
    // The page is still the history entry's: what it keeps goes into it before it is left.
    memoriser();
    routeur.push(lien);
  };

  useEffect(() => {
    const conteneur = boite.current;
    const canvas = toile.current;
    if (conteneur === null || canvas === null) return;
    const reprise = lire("globe", (v, d) => validerReprise(v, d, ZOOM_MAX));
    const grand = window.matchMedia(GRAND_ECRAN);
    let annule = false;
    let nettoyer = () => {};
    let adresseImage: string | null = null;
    const poserImage = (adresse: string | null) => {
      if (adresseImage !== null) URL.revokeObjectURL(adresseImage);
      adresseImage = adresse;
      setImageReprise(adresse);
    };
    /** Whatever failed (the map, the card), the scene is given back and the still image stays. */
    const abandonner = () => {
      nettoyer();
      nettoyer = () => {};
      if (annule) return;
      poserImage(null);
      setEtat("repli");
    };

    async function demarrer(boite: HTMLElement, canvas: HTMLCanvasElement) {
      if (document.readyState !== "complete")
        await new Promise<void>((fin) => window.addEventListener("load", () => fin(), { once: true }));
      if (annule) return;
      const reponse = await prendreLaCarte();
      // Checked when it is read: a missing or malformed file leaves the still image, never a broken globe.
      const carte = reponse.ok ? lireCarte(await reponse.json()) : null;
      if (carte === null) throw new Error("carte.json");
      await Promise.race([premiereImage(), attendre(DELAI_IMAGE_MAX)]);
      await inactif();
      if (annule) return;
      const s = await creerScene({
        boite,
        toile: canvas,
        carte,
        origine,
        fils,
        // The stylesheet places the still image: it is measured, never worked out twice.
        repos: () => {
          const [b, a] = [coinDe(boite), (boite.querySelector(".affiche") ?? boite).getBoundingClientRect()];
          const r = a.width / 2;
          // Where the still image is painted: a browser puts a drawing on whole pixels of the screen. Half a pixel aside,
          // every line would be seen to move when the live scene comes.
          const k = window.devicePixelRatio || 1;
          const poser = (n: number, de: number) => Math.round((n + de) * k) / k - de;
          const [x, y] = [poser(a.left, 0), poser(a.top, window.scrollY)];
          return { cx: x - b.left + r, cy: y - b.top + r, r, large: grand.matches };
        },
        etiquettes: creerEtiquettes(boite, origine, fils),
        reduit: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        reprise: reprise && { lat: reprise.lat, lon: reprise.lon, zoom: reprise.zoom },
        // In the very image that is drawn: no frame without a globe between the two.
        surImage: (dessinee) => {
          boite.dataset["dessin"] = dessinee ? "oui" : "non";
        },
        surEchec: abandonner,
      });
      canvas.dataset["pris"] = "oui";
      if (annule) return s.liberer();
      scene.current = s;
      setEtat("pret");
      poserImage(null);
      // What the page keeps for the next one, asked when it leaves or when the language switch is used.
      const arreter = enregistrer("globe", (plein) => {
        const e = s.etat();
        const vue = { lat: e.lat, lon: longitudeRamenee(e.lon), zoom: e.zoom };
        // At rest there is nothing to keep: the still image of the next page is the same picture.
        const auRepos = vue.zoom === 1 && vue.lat === REPOS.lat && vue.lon === REPOS.lon;
        const image = plein && !auRepos ? s.instantane(640) : null;
        return image !== null && image.length <= IMAGE_MAX ? { ...vue, image } : vue;
      });
      nettoyer = () => {
        delete boite.dataset["dessin"];
        arreter();
        s.liberer();
        scene.current = null;
      };
    }
    const id = window.setTimeout(() => {
      if (canvas.dataset["pris"] === "oui") return setSerie((n) => n + 1);
      if (sceneFixe()) return setEtat("repli");
      poserImage(reprise?.image ? urlDeImage(reprise.image) : null);
      demarrer(conteneur, canvas).catch(abandonner);
    }, 0);
    return () => {
      annule = true;
      window.clearTimeout(id);
      nettoyer();
      if (adresseImage !== null) URL.revokeObjectURL(adresseImage);
    };
  }, [fils, origine, serie]);

  const position = (e: { clientX: number; clientY: number }): [x: number, y: number] => {
    const coin = boite.current && coinDe(boite.current);
    return [e.clientX - (coin?.left ?? 0), e.clientY - (coin?.top ?? 0)];
  };

  // The wheel zooms the globe under it; a turn that cannot zoom further (the whole globe is in view and the wheel goes down, or
  // the globe is at its nearest and the wheel goes up) and one beside the planet are left to the page, which keeps its scroll.
  // Pinching on the pad (ctrl + wheel) zooms the page.
  useEffect(() => {
    const t = boite.current;
    if (t === null) return;
    const roue = (e: WheelEvent) => {
      const s = scene.current;
      if (s === null || e.ctrlKey || molettePourLaPage(e.deltaY, s.etat().zoom)) return;
      const [x, y] = position(e);
      if (!s.surLaTerre(x, y)) return;
      e.preventDefault();
      s.zoomer(Math.exp(-e.deltaY * 0.0022), x, y);
    };
    t.addEventListener("wheel", roue, { passive: false });
    return () => t.removeEventListener("wheel", roue);
  }, []);

  // The pointers on the globe: a drag turns it, two fingers zoom it, a short touch chooses a country, hovering says its figure.
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  /** `sens`: what a finger does, decided by its first move: across turns the globe, up or down scrolls the page. */
  const geste = useRef<{
    x: number;
    y: number;
    t: number;
    bouge: number;
    type: string;
    ecart: number;
    sens: "tourne" | "defile" | null;
    nom: boolean;
  } | null>(null);
  /** A click on a country waits a moment for a possible second click: a double click zooms, it never opens a page. */
  const minuterieClic = useRef(0);
  /** A drag that began on a name and turned the globe: the click the browser might still send to its link is dropped. */
  const clicAbandonne = useRef(false);
  const minuterieAbandon = useRef(0);
  /** When the page last scrolled: a touch that stops a scroll is not a choice. */
  const dernierDefilement = useRef(-Infinity);
  useEffect(() => {
    const noter = () => (dernierDefilement.current = performance.now());
    window.addEventListener("scroll", noter, { passive: true });
    // The page keeps the globe's view before any of its links is followed (a name, a country of the table): coming back, the
    // globe is as it was left.
    const quitter = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("a[href]")) memoriser();
    };
    document.addEventListener("click", quitter, true);
    return () => {
      document.removeEventListener("click", quitter, true);
      window.removeEventListener("scroll", noter);
      window.clearTimeout(minuterieClic.current);
    };
  }, []);

  // The names that come with the live scene are measured once they are on the page.
  useEffect(() => {
    if (etat === "pret") scene.current?.remesurer();
  }, [etat]);

  const dire = (code: string | null, e?: { clientX: number; clientY: number }) => {
    scene.current?.survoler(code);
    const b = bulle.current;
    const r = boite.current;
    if (toile.current) toile.current.style.cursor = code === null ? "" : "pointer";
    if (b === null || r === null) return;
    const f = code === null ? undefined : parCode.get(code);
    // A name that is already written beside its country is lit, never said twice.
    const li = f && r.querySelector<HTMLElement>(`[data-pays="${f.code}"]`);
    if (!f || !e || (li && li.dataset["sur"] !== "rien")) {
      b.dataset["visible"] = "non";
      return;
    }
    b.textContent = mots.survol(f.nom, nombre(f.sites), f.horsUE ? motsAtlas.horsUE : motsAtlas.dansUE);
    b.dataset["hors"] = f.horsUE ? "oui" : "non";
    b.dataset["visible"] = "oui";
    const [px, py] = position(e);
    const x = Math.min(r.clientWidth - b.offsetWidth - 16, Math.max(4, px + 14));
    const y = Math.max(4, py - b.offsetHeight - 12);
    b.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
  };
  /**
   * `nom`: the finger landed on a country's name, not on the globe. A name never captures the gesture: a drag that begins on
   * it turns the globe from its first to its last pixel, like one that begins on the disc; only a short touch is the name's own
   * (its link opens the country's page).
   */
  const surAppui = (e: ReactPointerEvent<HTMLElement>, nom = false) => {
    window.clearTimeout(minuterieAbandon.current);
    clicAbandonne.current = false;
    // The other buttons are the browser's own (its menu, a new tab).
    if (e.button !== 0) return;
    const doigt = e.pointerType === "touch";
    // Beside the planet, or at the very edge of the screen (the « back » gesture of the system): nothing turns, and nothing is
    // kept, since the release may happen anywhere else on the page.
    const bord = doigt && (e.clientX < 24 || e.clientX > window.innerWidth - 24);
    if (bord || (!nom && scene.current?.surLaTerre(...position(e)) !== true)) return;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    geste.current = {
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      bouge: 0,
      type: e.pointerType,
      ecart: 0,
      sens: doigt ? null : "tourne",
      nom,
    };
    // A finger is captured by the browser itself; the page may still take it back to scroll (touch-action: pan-y).
    if (!doigt) e.currentTarget.setPointerCapture(e.pointerId);
    const [a, b] = [...pointeurs.current.values()];
    if (a && b) {
      geste.current.ecart = Math.hypot(a.x - b.x, a.y - b.y);
      // Two fingers never choose a country, even without moving.
      geste.current.bouge = 99;
    }
  };
  const surMouvement = (e: ReactPointerEvent<HTMLElement>) => {
    const g = geste.current;
    if (g === null) {
      if (e.pointerType === "mouse" && e.buttons === 0) dire(scene.current?.trouver(...position(e), 14) ?? null, e);
      return;
    }
    if (pointeurs.current.has(e.pointerId)) pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pointeurs.current.values()];
    if (a && b) {
      // Two fingers: the distance between them zooms the globe.
      const ecart = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.ecart > 0 && ecart > 0)
        scene.current?.zoomer(ecart / g.ecart, ...position({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }));
      g.ecart = ecart;
      g.bouge += 99;
      g.sens = "tourne";
      return;
    }
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
    if (g.sens === null) {
      if (Math.hypot(dx, dy) < 8) return;
      g.sens = Math.abs(dx) >= Math.abs(dy) ? "tourne" : "defile";
      // The turn starts from here: the globe never jumps by the distance it took to decide.
      Object.assign(g, { x: e.clientX, y: e.clientY, bouge: g.bouge + 99 });
    }
    if (g.sens === "defile") return;
    g.bouge += Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y);
    const [tx, ty] = [e.clientX - g.x, e.clientY - g.y];
    Object.assign(g, { x: e.clientX, y: e.clientY });
    dire(null);
    scene.current?.glisser(tx, ty);
  };
  /** After one of two fingers leaves, the turn goes on from where the other one is: never a jump by the gap. */
  const unDeMoins = (e: ReactPointerEvent<HTMLElement>): boolean => {
    pointeurs.current.delete(e.pointerId);
    const [reste] = pointeurs.current.values();
    if (reste === undefined) return false;
    if (geste.current) Object.assign(geste.current, { x: reste.x, y: reste.y, ecart: 0 });
    return true;
  };
  const surRelache = (e: ReactPointerEvent<HTMLElement>) => {
    if (unDeMoins(e)) return;
    const g = geste.current;
    const s = scene.current;
    geste.current = null;
    // Nothing turns before the live scene is there (or without it): a name's link is then the browser's own.
    if (g === null || s === null) return;
    s.lacher();
    if (g.nom) {
      if (g.bouge < 8) return;
      clicAbandonne.current = true;
      minuterieAbandon.current = window.setTimeout(() => (clicAbandonne.current = false), 400);
      return;
    }
    const doigt = g.type === "touch";
    const arretDeDefilement = doigt && g.t - dernierDefilement.current < 150;
    if (g.bouge >= 8 || e.timeStamp - g.t >= 600 || arretDeDefilement) return;
    // A finger is less exact than a mouse: a wider reach.
    const code = s.trouver(...position(e), doigt ? 30 : 14);
    if (code === null) return;
    if (doigt) return ouvrir(code);
    window.clearTimeout(minuterieClic.current);
    minuterieClic.current = window.setTimeout(() => ouvrir(code), DELAI_DOUBLE_CLIC);
  };
  const surAnnulation = (e: ReactPointerEvent<HTMLElement>) => {
    if (unDeMoins(e)) return;
    geste.current = null;
    scene.current?.lacher();
  };
  const surDoubleClic = (e: ReactMouseEvent<HTMLElement>) => {
    window.clearTimeout(minuterieClic.current);
    const s = scene.current;
    const [x, y] = position(e);
    if (s === null || !s.surLaTerre(x, y)) return;
    // At its nearest, it comes back.
    if (s.etat().zoom > ZOOM_MAX * 0.9) s.recentrer();
    else s.zoomer(2, x, y);
  };
  const surTouche = (e: ReactKeyboardEvent<HTMLElement>) => {
    const s = scene.current;
    // With another key held, it is the browser's own (its zoom, the previous page).
    if (s === null || e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const fleche = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[e.key];
    if (fleche !== undefined) {
      s.glisser(fleche[0]!, fleche[1]!);
      s.lacher();
    } else if (e.key === "+" || e.key === "=") s.zoomer(1.4);
    else if (e.key === "-" || e.key === "_") s.zoomer(1 / 1.4);
    else if (e.key === "Home" || e.key === "0") s.recentrer();
    else return;
    e.preventDefault();
  };

  const etiquette = (f: Fil) => {
    const lien = liens[f.code];
    const contenu = (
      <>
        <span>{f.nom}</span> <b>{nombre(f.sites)}</b>
        <i> {mots.unite(nombre(f.sites))}</i>
      </>
    );
    if (lien === undefined) return <span className="etiquette-pays">{contenu}</span>;
    return (
      <a
        className="etiquette-pays"
        href={lien}
        aria-label={mots.etiquette(f.nom, nombre(f.sites))}
        onPointerEnter={() => scene.current?.survoler(f.code)}
        onPointerLeave={() => scene.current?.survoler(null)}
        onFocus={() => scene.current?.survoler(f.code)}
        onBlur={() => scene.current?.survoler(null)}
      >
        {contenu}
      </a>
    );
  };
  const inerte = etat === "pret" ? undefined : true;
  return (
    <>
      <div
        ref={boite}
        className="scene"
        data-etat={etat}
        data-reprise={imageReprise === null ? "non" : "oui"}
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
        <div className="affiche" dangerouslySetInnerHTML={image} />
        {/* eslint-disable-next-line @next/next/no-img-element -- the globe as the previous page left it, a blob address */}
        {imageReprise === null ? null : <img className="scene-instantane" src={imageReprise} alt="" />}
        <canvas
          key={serie}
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
        <nav
          className="etiquettes"
          aria-label={mots.etiquettes}
          onPointerDown={(e) => e.pointerType === "touch" && surAppui(e, true)}
          onPointerMove={(e) => e.pointerType === "touch" && surMouvement(e)}
          onPointerUp={(e) => e.pointerType === "touch" && surRelache(e)}
          onPointerCancel={(e) => e.pointerType === "touch" && surAnnulation(e)}
          onClickCapture={(e) => {
            // A key's click (Enter on a name) has no position: it is never the end of a drag.
            if (!clicAbandonne.current || e.detail === 0) return;
            clicAbandonne.current = false;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <ul role="list">
            {noms.map(({ code, style, unite }) => {
              const f = parCode.get(code);
              if (f === undefined) return null;
              return (
                <li
                  key={code}
                  role="listitem"
                  data-pays={code}
                  data-hors-ue={f.horsUE ? "oui" : "non"}
                  data-unite={unite}
                  style={style as CSSProperties}
                >
                  {/* The line of the name: dark on the page, under the planet; light on it, cut by its outline. */}
                  <i className="filet" aria-hidden="true" />
                  {etiquette(f)}
                  <span className="sur-terre" aria-hidden="true">
                    <i className="filet" />
                    <i className="filet-pied" />
                  </span>
                </li>
              );
            })}
            {/* The other countries, named on the globe when it is zoomed: they have no place before the live scene. */}
            {etat !== "pret"
              ? null
              : [origine, ...fils]
                  .filter((f) => !auCiel.has(f.code))
                  .map((f) => (
                    <li
                      key={f.code}
                      role="listitem"
                      data-pays={f.code}
                      data-hors-ue={f.horsUE ? "oui" : "non"}
                      data-sur="rien"
                    >
                      {etiquette(f)}
                    </li>
                  ))}
          </ul>
        </nav>
        <div ref={bulle} className="scene-bulle" data-visible="non" aria-hidden="true" />
        <script dangerouslySetInnerHTML={{ __html: DEMANDE }} />
      </div>
      <p className="releve-note">{mots.honnetete}</p>
      <div className="scene-pied">
        <CommentLireGlobe titre={mots.lireTitre} texte={mots.lire} />
        {/* The keys are there from the first image (nothing arrives later); they do nothing until the live scene is ready. When
            it never comes, a sentence takes their place, and nothing moves. */}
        {etat === "repli" ? (
          <p className="scene-aide">{mots.repli}</p>
        ) : (
          <div className="scene-outils">
            <button
              type="button"
              className="bouton bouton-zoom"
              aria-disabled={inerte}
              aria-label={mots.zoomMoins}
              onClick={() => scene.current?.zoomer(1 / 1.5)}
            >
              {mots.signeZoomMoins}
            </button>
            <button
              type="button"
              className="bouton bouton-zoom"
              aria-disabled={inerte}
              aria-label={mots.zoomPlus}
              onClick={() => scene.current?.zoomer(1.5)}
            >
              {mots.signeZoomPlus}
            </button>
            <button type="button" className="bouton" aria-disabled={inerte} onClick={() => scene.current?.recentrer()}>
              {mots.recentrer}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
