// The globe: camera that frames the threads, rotation with inertia, zoom (wheel, pinch, buttons),
// centring, picking (the threads and the points first, then the land). The direction dresses it (matter, lines, threads)
// through `habiller`. Proposal A of the globe (rule 0.4).
import { Group, Mesh, PerspectiveCamera, Raycaster, Scene as Scene3, SphereGeometry, Vector2, Vector3, WebGLRenderer, type Material } from "three";
import { adoucir, respirer, type Options, type Scene } from "./commun";
import { indexPays, surSphere, versLatLon } from "./geo";
import { arc, cachePar, DISTANCE_MIN, distanceDeRepos, FOV, garderEnVue, poseDeRepos, projeter, RAD, tangente, zoomPourFil, type Pose } from "./vue";


/** What the dressing may ask: how much a point of the globe faces the camera now (1 in front, below 0 behind). */
export type Regard = { face(local: Vector3): number; /** The zoom now (1: the whole globe). */ zoom: number };
export type Habit = {
  globe: Material;
  animer?: (t: number, dt: number, regard: Regard) => void;
  /** The globe's diameter on screen, in CSS pixels, and the pixel ratio: fine details follow the size of the globe. */
  redimensionner?: (diametre: number, dpr: number) => void;
  /** Lights the thread of a country (null: none). */
  eclat?: (code: string | null) => void;
  /** How much of the threads is drawn, the least drawn one (1: all whole). */
  avancementFils?: () => number;
  /** Shows or hides the lines (coasts, borders, graticule, France, threads): the poster's stand in until a movement. */
  traits?: (visibles: boolean) => void;
  liberer?: () => void;
};

export async function creerGlobe(o: Options, habiller: (groupe: Group, scene: Scene3) => Promise<Habit>): Promise<Scene> {
  const rendu = new WebGLRenderer({ canvas: o.canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
  // A step that fails after the context was made gives it back before the error goes on (the static scene then stays).
  try {
    return await construire(o, habiller, rendu);
  } catch (erreur) {
    rendu.dispose();
    rendu.forceContextLoss();
    throw erreur;
  }
}

async function construire(o: Options, habiller: (groupe: Group, scene: Scene3) => Promise<Habit>, rendu: WebGLRenderer): Promise<Scene> {
  rendu.setClearColor(0x000000, 0);
  await respirer();
  const scene = new Scene3();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  const distanceRepos = distanceDeRepos(o.origine, o.fils);
  const zoomMax = distanceRepos / DISTANCE_MIN;
  const groupe = new Group();
  scene.add(groupe);
  const habit = await habiller(groupe, scene);
  await respirer();
  const sphere = new Mesh(new SphereGeometry(1, 160, 120), habit.globe);
  sphere.renderOrder = -1;
  groupe.add(sphere);
  await respirer();

  const trouverPays = indexPays(o.monde);
  const rayon = new Raycaster();
  const ndc = new Vector2();
  const repos: Pose = poseDeRepos(o.origine);
  let lat = o.reprise?.lat ?? repos.lat;
  let lon = o.reprise?.lon ?? repos.lon;
  let zoom = Math.min(zoomMax, Math.max(1, o.reprise?.zoom ?? 1));
  let zoomCible = zoom;
  let vLon = 0;
  let vLat = 0;
  let tenu = false;
  // At rest the globe does not move at all (chantier 8, D.1). It used to breathe around its resting view by 1.5 degrees, but
  // the poster's lines cannot follow even that: the live lines (a pixel wide, drawn by the GPU) take over from the poster's
  // (strokes drawn by the browser) at the first movement, and the two differ on one pixel of the disc in eight, so the
  // picture stepped by itself two seconds after the page showed (measured at 60 images a second). No step beats a swing.
  // `auRepos`: nothing has been asked of the globe yet (no turn, zoom, flight or recentring); a hover is not a gesture.
  let auRepos = !o.reduit && o.reprise === null;
  // `retour`: the flight of « Recentrer », whose landing is told to the page.
  let cible: { lat: number; lon: number; zoom: number; t0: number; de: { lat: number; lon: number; zoom: number }; retour?: true } | null = null;
  let maintenant = 0;
  let largeur = 1;
  let hauteur = 1;
  let aspect = 1;

  const distance = () => distanceRepos / zoom;
  const orienter = () => {
    groupe.rotation.set(lat * RAD, -lon * RAD, 0);
    camera.position.set(0, 0, distance());
  };
  orienter();

  const monde = new Vector3();
  const versCamera = new Vector3();
  const regard: Regard = {
    zoom: 1,
    face(local) {
      monde.copy(local).applyMatrix4(groupe.matrixWorld);
      versCamera.copy(camera.position).sub(monde).normalize();
      return monde.normalize().dot(versCamera);
    },
  };
  // The points a click may choose (France and the countries of arrival) and the samples of each thread, for the picking.
  const cibles = [o.origine, ...o.fils].map((f) => ({ code: f.code, p: surSphere(f.lat, f.lon, 1) }));
  const echantillons = o.fils.map((f) => ({ code: f.code, points: arc(o.origine, f, 40, 1.006) }));
  const pose = (): Pose => ({ lat, lon });
  // At the resting view the poster's own lines stay over the live sphere, so that nothing changes when the 3D starts
  // (chantier 7, E.1); the live lines take over at the first movement, or at once on a kept view.
  let bouge = o.reprise !== null;
  habit.traits?.(bouge);
  if (bouge) o.surMouvement?.();
  const marquerMouvement = () => {
    if (bouge) return;
    bouge = true;
    habit.traits?.(true);
    o.surMouvement?.();
  };
  /** The picking: the nearest point or thread within a few pixels (more for a finger), otherwise the country under the pointer. */
  function trouver(nx: number, ny: number, tolerance: number): string | null {
    const px = ((nx + 1) / 2) * largeur;
    const py = ((1 - ny) / 2) * hauteur;
    const d = distance();
    const sx = (p: [number, number, number]) => {
      const q = projeter(p, pose(), d, aspect);
      return { x: q.x * largeur, y: q.y * hauteur, face: q.face };
    };
    let meilleur: string | null = null;
    let dmin = tolerance;
    for (const c of cibles) {
      const q = sx(c.p);
      if (q.face < 0.05) continue;
      const l = Math.hypot(q.x - px, q.y - py);
      if (l < dmin) [dmin, meilleur] = [l, c.code];
    }
    for (const e of echantillons) {
      let a: { x: number; y: number } | null = null;
      for (const p of e.points) {
        const q = projeter(p, pose(), d, aspect);
        const b = cachePar(p, pose(), d) ? null : { x: q.x * largeur, y: q.y * hauteur };
        if (a && b) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const l2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
          // A thread counts for 4 pixels more than a point: every thread starts at France's point, and the pointer on France says
          // France, not whichever thread runs a hair nearer (chantier 6, D.1: France is now at the centre, where they all meet).
          const l = Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy)) + 4;
          if (l < dmin) [dmin, meilleur] = [l, e.code];
        }
        a = b;
      }
    }
    if (meilleur) return meilleur;
    ndc.set(nx, ny);
    rayon.setFromCamera(ndc, camera);
    const touche = rayon.intersectObject(sphere, false)[0];
    if (!touche) return null;
    const local = groupe.worldToLocal(touche.point.clone());
    const p = versLatLon(local.x, local.y, local.z);
    const code = trouverPays(p.lat, p.lon);
    return code !== null && cibles.some((c) => c.code === code) ? code : null;
  }

  return {
    zoomMax,
    dessiner(t, dt) {
      maintenant = t;
      if (cible) {
        const k = o.reduit ? 1 : adoucir((t - cible.t0) / 1.2);
        let dLon = cible.lon - cible.de.lon;
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;
        lon = cible.de.lon + dLon * k;
        lat = cible.de.lat + (cible.lat - cible.de.lat) * k;
        zoom = cible.de.zoom + (cible.zoom - cible.de.zoom) * k;
        zoomCible = zoom;
        if (k >= 1) {
          if (cible.retour) o.surRetour?.();
          cible = null;
        }
      } else {
        // The zoom eases towards its target: a wheel turn or a pinch never jumps.
        zoom += (zoomCible - zoom) * (o.reduit ? 1 : 1 - Math.exp(-dt * 12));
        if (!tenu) {
          lon += vLon;
          lat = Math.max(-60, Math.min(70, lat + vLat));
          vLon *= 0.92;
          vLat *= 0.92;
        }
      }
      // Zoomed in, France stays in the round window: never a screen of empty ocean (vue.ts).
      ({ lat, lon } = garderEnVue({ lat, lon }, o.origine, distance(), zoom));
      orienter();
      groupe.updateMatrixWorld(true);
      // A quarter of a pixel or so: from there the live lines are drawn, the poster's can no longer follow.
      if (Math.abs(lat - repos.lat) > 0.05 || Math.abs(lon - repos.lon) > 0.05 || Math.abs(zoom - 1) > 0.001) marquerMouvement();
      regard.zoom = zoom;
      habit.animer?.(t, dt, regard);
      rendu.render(scene, camera);
    },
    taille(w, h, dpr) {
      largeur = w;
      hauteur = h;
      aspect = w / h;
      rendu.setPixelRatio(dpr);
      rendu.setSize(w, h, false);
      camera.aspect = aspect;
      // Keep the whole globe and its threads in view on narrow screens.
      camera.fov = 2 * Math.atan(tangente(aspect)) / RAD;
      camera.updateProjectionMatrix();
      habit.redimensionner?.(Math.min(w, h) * (1 / Math.sqrt(distanceRepos * distanceRepos - 1) / Math.tan((FOV / 2) * RAD)), dpr);
    },
    glisser(dx, dy) {
      auRepos = false;
      cible = null;
      tenu = true;
      // Slower when the globe is larger on the screen: a finger covers the same stretch of ground at any zoom.
      const k = 0.25 / Math.pow(zoom, 0.9);
      vLon = -dx * k;
      vLat = dy * k;
      lon += vLon;
      lat = Math.max(-60, Math.min(70, lat + vLat));
    },
    lacher() {
      tenu = false;
    },
    trouver: (nx, ny, tolerance = 14) => trouver(nx, ny, tolerance),
    survoler(code) {
      // A lit thread is a live one.
      if (code !== null) marquerMouvement();
      habit.eclat?.(code);
    },
    centrer(code) {
      const f = code === o.origine.code ? o.origine : o.fils.find((x) => x.code === code);
      if (!f) return;
      auRepos = false;
      // The globe turns no more by its own momentum: it would carry on past the end of the move.
      vLon = 0;
      vLat = 0;
      // Between France and the country, so that the thread stays in view; the zoom comes down only as far as it must
      // for both ends to stay in the round window (a hidden plate that gets the focus is back on the screen).
      const milieu = { lat: (f.lat + o.origine.lat) / 2, lon: f.code === o.origine.code ? o.origine.lon : (f.lon + o.origine.lon) / 2 };
      const zoomVoulu = f.code === o.origine.code ? Math.max(zoomCible, 1) : zoomPourFil(o.origine, f, distanceRepos, zoomCible);
      cible = { lat: Math.max(-50, Math.min(60, milieu.lat)), lon: milieu.lon, zoom: zoomVoulu, t0: maintenant, de: { lat, lon, zoom } };
    },
    recentrer() {
      auRepos = false;
      // « Recentrer » ends on France, not on France plus the momentum of a turn that was still running (chantier 6, D.1).
      vLon = 0;
      vLat = 0;
      cible = { ...repos, zoom: 1, t0: maintenant, de: { lat, lon, zoom }, retour: true };
    },
    zoomer(facteur, nx, ny) {
      auRepos = false;
      const avant = zoomCible;
      zoomCible = Math.min(zoomMax, Math.max(1, zoomCible * facteur));
      // Zooming in brings the spot under the pointer a little nearer to the centre of the view.
      if (nx !== undefined && ny !== undefined && zoomCible > avant && !cible) {
        ndc.set(nx, ny);
        rayon.setFromCamera(ndc, camera);
        const touche = rayon.intersectObject(sphere, false)[0];
        if (touche) {
          const l = groupe.worldToLocal(touche.point.clone());
          const p = versLatLon(l.x, l.y, l.z);
          let dLon = p.lon - lon;
          if (dLon > 180) dLon -= 360;
          if (dLon < -180) dLon += 360;
          const part = Math.min(0.95, (1 - avant / zoomCible) * 1.8);
          lon += dLon * part;
          lat = Math.max(-60, Math.min(70, lat + (p.lat - lat) * part));
        }
      }
    },
    etat: () => ({ lat, lon, zoom: zoomCible, distance: distance(), aspect }),
    enRepos: () => auRepos && !cible,
    avancementFils: () => habit.avancementFils?.() ?? 1,
    instantane(largeurMax) {
      // The next image, drawn at once: its pixels are taken in the same task (the buffer is not kept between frames).
      const c = o.canvas;
      if (c.width < 2 || c.height < 2) return null;
      // The zoom's range: 1 shows the whole globe and its highest thread, the most is a camera DISTANCE_MIN radii from its centre.
      try {
        // The kept image has its lines, even before any movement.
        if (!bouge) habit.traits?.(true);
        rendu.render(scene, camera);
        if (!bouge) habit.traits?.(false);
        const k = Math.min(1, largeurMax / c.width);
        const copie = document.createElement("canvas");
        copie.width = Math.max(1, Math.round(c.width * k));
        copie.height = Math.max(1, Math.round(c.height * k));
        const ctx = copie.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(c, 0, 0, copie.width, copie.height);
        // A PNG: the globe stands on a transparent ground, which a JPEG would paint black.
        return copie.toDataURL("image/png");
      } catch {
        return null;
      }
    },
    async preparer() {
      await rendu.compileAsync(scene, camera);
    },
    liberer() {
      habit.liberer?.();
      scene.traverse((objet) => {
        const m = objet as Partial<Mesh>;
        m.geometry?.dispose();
        const materiaux = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
        for (const materiau of materiaux) materiau.dispose();
      });
      rendu.dispose();
    },
  };
}
