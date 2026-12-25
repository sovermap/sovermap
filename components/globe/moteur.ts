// The live globe: its view (turned with momentum, zoomed around the pointer, brought back to rest), what is under the
// pointer, its size and its loop. An image is drawn only when the view has changed: at rest, nothing runs.
import { coinDe, type Mesure, type Options, type Scene } from "./commun";
import { axe, SOL } from "./fils";
import { indexPays, lignesDe } from "./geo";
import { creerRendu, respirer, type Rendu } from "./rendu";
import { terresDe } from "./terres";
import {
  cadreAuZoom,
  DISTANCE,
  matrice,
  projeter,
  REPOS,
  surSphere,
  viser,
  ZOOM_MAX,
  type Boite,
  type Lieu,
  type Vue,
} from "./vue";

/** How long the globe waits for a graphics card that the browser took back (ms), the page being seen. */
const SANS_CARTE_MAX = 3000;
/** « Recentrer »: how long the globe takes to come back (ms). */
const RETOUR = 1100;
const borner = (n: number, bas: number, haut: number) => Math.min(haut, Math.max(bas, n));
/** The shortest way round, in degrees. */
const tour = (d: number) => d - 360 * Math.round(d / 360);
/**
 * The momentum of a turn: what is left of it after a sixtieth of a second. Counted in time, not in images: a slow card and
 * a screen at 144 Hz bring the globe to rest in the same place, at the same moment.
 */
const ELAN = 0.92;

/** The scene, built in steps (the main thread is given back between two of them): settled when it is drawn. */
export async function creerScene(o: Options): Promise<Scene> {
  const { boite, toile, origine, fils, etiquettes } = o;
  const tous = [origine, ...fils];
  const codes = new Set(tous.map((f) => f.code));
  const pays = o.carte.pays.map(([code, anneaux]) => [code, lignesDe(anneaux)] as const);
  await respirer();
  const terres = terresDe({ pays, cotes: lignesDe(o.carte.cotes), frontieres: lignesDe(o.carte.frontieres) });
  await respirer();
  let rendu: Rendu | null = await creerRendu(toile, terres, origine, fils);
  // Read when they are first asked for: the start does not wait for them.
  let axes: Map<string, ReturnType<typeof axe>> | null = null;
  let index: ReturnType<typeof indexPays> | null = null;

  let [large, haut] = [1, 1];
  let cadre = o.repos();
  let { lat, lon } = o.reprise ?? REPOS;
  let zoom = borner(o.reprise?.zoom ?? 1, 1, ZOOM_MAX);
  let zoomCible = zoom;
  let [vLat, vLon] = [0, 0];
  let tenu = false;
  let allume: string | null = null;
  let vol: { de: Lieu & { zoom: number }; t0: number } | null = null;
  /** The place of the globe that a zoom keeps where it is: the one under the pointer. */
  let ancre: { x: number; y: number; l: Lieu } | null = null;
  let [image, avant] = [0, 0];
  let derniere = "";
  let poses: Boite[] = [];
  // A phone has more pixels in less room: its lines stay as sharp as those of the still image.
  const plafond = () => Math.min(cadre.large ? 2 : 3, window.devicePixelRatio || 1);
  // The density of the moves, which follows the frame rate, and the one in use: the image that stays is always the sharpest.
  let [dpr, densite] = [Math.min(2, plafond()), plafond()];
  let [compte, duree] = [0, 0];
  /** Where the canvas starts in the scene. */
  let [dx, dy] = [0, 0];

  const vue = (): Vue => ({ lat, lon, d: DISTANCE / zoom, ...cadreAuZoom(cadre, zoom, cadre.large) });
  const mesure: Mesure = {
    pret: true,
    images: 0,
    dpr,
    fps: [],
    vue: () => ({ ...vue(), zoom }),
    noms: () => poses,
  };
  window.__sovermap3d = mesure;
  /** At rest, nothing lit: what the still image shows. */
  const auRepos = () => zoom === 1 && lat === REPOS.lat && lon === REPOS.lon;
  /** The still image stays on the screen until the first change: the arrival of the live scene is seen by nobody. */
  let montree = false;

  function dessiner(force = false) {
    if (rendu === null) return;
    const cle = [lat.toFixed(4), lon.toFixed(4), zoom.toFixed(4), auRepos(), allume, large, haut, densite].join();
    if (cle === derniere && !force) return;
    derniere = cle;
    const v = vue();
    poses = etiquettes.placer(v, zoom, allume);
    // The canvas has its own corner: what is placed in the scene is placed in it from there.
    const { cx, cy } = v;
    const noms = poses.map((b) => ({ ...b, x: b.x - dx, y: b.y - dy }));
    rendu.peindre({ ...v, cx: cx - dx, cy: cy - dy }, densite, zoom, allume, noms);
    mesure.images += 1;
    if (montree || (auRepos() && allume === null)) return;
    montree = true;
    o.surImage(true);
  }
  function avancer(ms: number) {
    const dt = borner((ms - avant) / 1000, 0, 0.1);
    avant = ms;
    if (vol !== null) {
      const k = o.reduit ? 1 : 1 - (1 - Math.min(1, (ms - vol.t0) / RETOUR)) ** 3;
      lat = vol.de.lat + (REPOS.lat - vol.de.lat) * k;
      lon = vol.de.lon + tour(REPOS.lon - vol.de.lon) * k;
      zoom = zoomCible = vol.de.zoom + (1 - vol.de.zoom) * k;
      if (k >= 1) {
        // The very view of the arrival, not one whole turn away from it.
        ({ lat, lon } = REPOS);
        zoom = zoomCible = 1;
        vol = null;
      }
      return;
    }
    const proche = Math.abs(zoomCible - zoom) < 1e-3;
    zoom = proche || o.reduit ? zoomCible : zoom + (zoomCible - zoom) * (1 - Math.exp(-dt * 12));
    if (ancre !== null) {
      // Two steps are enough: the globe turns by what it takes for the place to stay under the pointer.
      for (let i = 0; i < 2; i += 1) {
        const l = viser(ancre.x, ancre.y, vue());
        if (l === null) break;
        lon += tour(ancre.l.lon - l.lon);
        lat = borner(lat + ancre.l.lat - l.lat, -60, 72);
      }
      if (zoom === zoomCible) ancre = null;
    }
    if (tenu) return;
    const reste = o.reduit ? 0 : ELAN ** (dt * 60);
    const parcouru = o.reduit ? 1 : (1 - reste) / (1 - ELAN);
    lon += vLon * parcouru;
    lat = borner(lat + vLat * parcouru, -60, 72);
    // What nobody sees any more is over.
    [vLon, vLat] = [vLon, vLat].map((v) => (Math.abs(v) < 0.002 ? 0 : v * reste)) as [number, number];
  }
  /** Quality follows the frame rate of the moves: fewer pixels when it drops, back up when it is comfortable. */
  function regler(dt: number) {
    compte += 1;
    duree += dt;
    if (duree < 1) return;
    const fps = compte / duree;
    mesure.fps.push(Math.round(fps));
    if (mesure.fps.length > 300) mesure.fps.shift();
    if (!window.__sovermapQualiteFixe) {
      if (fps < 45) dpr = Math.max(1, dpr - 0.25);
      else if (fps > 58) dpr = Math.min(plafond(), dpr + 0.25);
    }
    [compte, duree] = [0, 0];
  }
  const boucle = (ms: number) => {
    image = 0;
    if (document.hidden) return;
    regler(Math.min(0.1, (ms - avant) / 1000));
    avancer(ms);
    const enMouvement = vol !== null || tenu || vLon !== 0 || vLat !== 0 || zoom !== zoomCible;
    passerA(enMouvement ? dpr : plafond());
    dessiner();
    if (enMouvement) relancer();
    else [compte, duree] = [0, 0];
  };
  function relancer() {
    if (image !== 0 || rendu === null) return;
    if (performance.now() - avant > 200) avant = performance.now();
    image = requestAnimationFrame(boucle);
  }

  /** A resized canvas is empty: it is always drawn again in the same task, and no frame shows the page through it. */
  function dimensionner() {
    const [w, h] = [Math.ceil((large - dx) * densite), Math.ceil((haut - dy) * densite)];
    if (toile.width !== w) toile.width = w;
    if (toile.height !== h) toile.height = h;
    // As many pixels as the screen has there: neither shrunk nor stretched, the drawing falls where the still image has it.
    Object.assign(toile.style, {
      left: `${dx}px`,
      top: `${dy}px`,
      width: `${w / densite}px`,
      height: `${h / densite}px`,
    });
    mesure.dpr = densite;
  }
  function passerA(d: number) {
    if (d === densite) return;
    densite = d;
    dimensionner();
  }
  function tailler() {
    [large, haut] = [boite.clientWidth, boite.clientHeight];
    if (large === 0 || haut === 0) return;
    cadre = o.repos();
    densite = plafond();
    // On a computer it starts where the planet does, its nearest view included: beside it, the words of the page do not
    // lie over a live canvas, which would change the drawing of their letters. And it starts on a pixel of the screen, where
    // the browser would put it; the scene may start between two of them.
    const [k, coin] = [window.devicePixelRatio || 1, coinDe(boite)];
    const debut = cadre.large ? Math.max(0, cadre.cx - 1.03 * cadre.r) : 0;
    const caler = (n: number, de: number) => Math.round((n + de) * k) / k - de;
    [dx, dy] = [caler(debut, coin.left), caler(0, coin.top + window.scrollY)];
    dimensionner();
    etiquettes.mesurer();
    dessiner(true);
  }

  const parti = new AbortController();
  // A browser may take the card back (a phone, in the background): everything is put on it again when it is given back.
  let attente = 0;
  const compter = () => {
    window.clearTimeout(attente);
    if (rendu === null && !document.hidden) attente = window.setTimeout(o.surEchec, SANS_CARTE_MAX);
  };
  toile.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      rendu = null;
      montree = false;
      // The still image returns, and the names with it: the globe at rest.
      etiquettes.placer({ ...REPOS, d: DISTANCE, ...cadre }, 1, null);
      o.surImage(false);
      compter();
    },
    { signal: parti.signal },
  );
  toile.addEventListener(
    "webglcontextrestored",
    () => {
      creerRendu(toile, terres, origine, fils).then(
        (r) => {
          if (parti.signal.aborted) return r.liberer();
          window.clearTimeout(attente);
          rendu = r;
          tailler();
        },
        () => undefined,
      );
    },
    { signal: parti.signal },
  );
  // Back on the page: drawn again whatever became of the canvas meanwhile (a phone may empty it).
  document.addEventListener(
    "visibilitychange",
    () => {
      compter();
      if (document.hidden) return;
      dessiner(true);
      relancer();
    },
    { signal: parti.signal },
  );
  const guet = new ResizeObserver(tailler);
  tailler();
  guet.observe(boite);
  // Its names are measured again with their own font, if the page did not wait for it.
  if (document.fonts.status !== "loaded")
    void document.fonts.ready.then(() => {
      if (!parti.signal.aborted) tailler();
    });

  return {
    glisser(dx, dy) {
      [vol, ancre, tenu] = [null, null, true];
      // A finger covers the same stretch of ground at any size of the globe.
      const k = 54 / vue().r;
      [vLon, vLat] = [-dx * k, dy * k];
      lon += vLon;
      lat = borner(lat + vLat, -60, 72);
      relancer();
    },
    lacher() {
      tenu = false;
      relancer();
    },
    zoomer(facteur, x, y) {
      vol = null;
      zoomCible = borner(zoomCible * facteur, 1, ZOOM_MAX);
      const v = vue();
      // The buttons zoom on France's place in the scene at rest: the middle of the planet may be out of the window.
      const ici = projeter(surSphere(origine.lat, origine.lon), { ...REPOS, d: DISTANCE, ...cadre });
      const [ax, ay] = [x ?? ici.x, y ?? ici.y];
      const l = viser(ax, ay, v);
      ancre = l && { x: ax, y: ay, l };
      relancer();
    },
    recentrer() {
      [vLat, vLon, ancre] = [0, 0, null];
      vol = { de: { lat, lon, zoom }, t0: performance.now() };
      relancer();
    },
    surLaTerre(x, y) {
      const v = vue();
      return Math.hypot(x - v.cx, y - v.cy) < v.r;
    },
    trouver(x, y, tolerance) {
      const v = vue();
      const m = matrice(v);
      let [code, dmin]: [string | null, number] = [null, tolerance];
      for (const f of tous) {
        const p = projeter(surSphere(f.lat, f.lon, SOL), v, m);
        const d = Math.hypot(p.x - x, p.y - y);
        if (p.devant && d < dmin) [code, dmin] = [f.code, d];
      }
      axes ??= new Map(fils.map((f) => [f.code, axe(origine, f)]));
      for (const [c, ligne] of axes) {
        let a: { x: number; y: number } | null = null;
        for (const q of ligne) {
          const e = projeter(q, v, m);
          const b = e.devant ? e : null;
          if (a !== null && b !== null) {
            const [dx, dy] = [b.x - a.x, b.y - a.y];
            const t = borner(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
            // A thread counts for 4 pixels more than a point: they all start at France's, and the pointer on it says France.
            const d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy) + 4;
            if (d < dmin) [code, dmin] = [c, d];
          }
          a = b;
        }
      }
      if (code !== null) return code;
      const l = viser(x, y, v);
      index ??= indexPays({ pays: o.carte.pays.map(([c, anneaux]) => ({ c, p: lignesDe(anneaux) })) });
      const ici = l && index(l.lat, l.lon);
      return ici !== null && codes.has(ici) ? ici : null;
    },
    survoler(code) {
      if (code === allume) return;
      allume = code;
      relancer();
    },
    remesurer() {
      etiquettes.mesurer();
      dessiner(true);
    },
    etat: () => ({ lat, lon, zoom: zoomCible }),
    instantane(largeurMax) {
      if (rendu === null || toile.width < 2) return null;
      // Drawn at once: its pixels are taken in the same task (the buffer is not kept between two images).
      try {
        dessiner(true);
        const k = Math.min(densite, largeurMax / large);
        const copie = document.createElement("canvas");
        [copie.width, copie.height] = [Math.round(large * k), Math.round(haut * k)];
        const ctx = copie.getContext("2d");
        if (ctx === null) return null;
        ctx.drawImage(toile, dx * k, dy * k, (toile.width / densite) * k, (toile.height / densite) * k);
        // A PNG: the globe stands on a transparent ground, which a JPEG would paint black.
        return copie.toDataURL("image/png");
      } catch {
        return null;
      }
    },
    liberer() {
      parti.abort();
      guet.disconnect();
      window.clearTimeout(attente);
      cancelAnimationFrame(image);
      rendu?.liberer();
      rendu = null;
      delete window.__sovermap3d;
    },
  };
}
