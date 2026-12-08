// three.js pieces of the scene. Loaded only after the first paint (dynamic import).
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  GreaterDepth,
  Float32BufferAttribute,
  LessEqualDepth,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  RepeatWrapping,
  RingGeometry,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
  type Texture,
} from "three";
import type { Jetons } from "@/lib/design/tokens";
import type { Fil, Monde } from "./geo";

export type { Jetons };
export type Etat = { lat: number; lon: number; zoom: number };

/** What the page asks of a scene; the page owns the loop, the pointer and the labels. */
export type Scene = {
  /** Compiles the shaders without holding the main thread (KHR_parallel_shader_compile), before the first frame. */
  preparer(): Promise<void>;
  dessiner(t: number, dt: number): void;
  taille(largeur: number, hauteur: number, dpr: number): void;
  glisser(dx: number, dy: number): void;
  lacher(): void;
  /** The country under a pointer position (normalised, -1 to 1): a point or a thread within `tolerance` pixels first, then the land. */
  trouver(nx: number, ny: number, tolerance?: number): string | null;
  /** Lights the thread of a country (null: none). */
  survoler(code: string | null): void;
  centrer(code: string | null): void;
  recentrer(): void;
  /** Zooms by a factor (more than 1 comes closer), towards a pointer position when given. */
  zoomer(facteur: number, nx?: number, ny?: number): void;
  /** The view (the zoom is its target) and what the labels need to place themselves. */
  etat(): Etat & { distance: number; aspect: number };
  /** The greatest zoom: the camera at its nearest (the round window on a region). */
  zoomMax: number;
  /** Is the globe at rest, swinging by itself? */
  enRepos(): boolean;
  /** How much of the threads is drawn, the least drawn one (1: all whole, as on the poster). */
  avancementFils(): number;
  /** A small image of the globe as drawn now (a data address), for the next page to show at once. */
  instantane(largeurMax: number): string | null;
  calme(): void;
  liberer(): void;
};
export type Options = {
  canvas: HTMLCanvasElement;
  monde: Monde;
  fils: Fil[];
  origine: Fil;
  jetons: Jetons;
  reduit: boolean;
  /** No swing at rest (set by the measures only: scripts/design). */
  fixe?: boolean;
  /** The view of the previous page of the session (the language switch keeps it), or null. */
  reprise: Etat | null;
};
/** The scene is built in steps (the main thread is given back between two of them): the page has to wait for it. */
export type Fabrique = (o: Options) => Promise<Scene>;

/**
 * Gives the main thread back, so that the page can paint and answer between two steps of a long construction: no task of
 * the scene's start holds the page for more than a few milliseconds (a task of more than 50 ms counts as blocking time).
 */
export function respirer(): Promise<void> {
  const planificateur = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return planificateur?.yield ? planificateur.yield() : new Promise<void>((fin) => setTimeout(fin, 0));
}

/** Polylines of [lon, lat, lon, lat…] turned into the vertex pairs of LineSegments. */
export function segments(lignes: number[][], projeter: (lat: number, lon: number) => [number, number, number]): BufferGeometry {
  const positions: number[] = [];
  for (const l of lignes) {
    for (let i = 0; i + 3 < l.length; i += 2) {
      const a = projeter(l[i + 1] ?? 0, l[i] ?? 0);
      const b = projeter(l[i + 3] ?? 0, l[i + 2] ?? 0);
      positions.push(...a, ...b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return g;
}

/** A thread as a tube, so that its thickness says the number of sites. */
export function tube(points: [number, number, number][], rayon: number): TubeGeometry {
  const courbe = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  return new TubeGeometry(courbe, Math.max(64, points.length), rayon, 8, false);
}

/**
 * The uniforms of a thread, shared by its two drawings: the front one, opaque and above the map (the coasts and the
 * graticule never show through it), and the ghost one, which shows only what the globe hides, in transparency: a thread
 * that goes behind the Earth is never cut, it is seen through it.
 */
export const uniformesFil = (couleur: string, rayon: number) => ({
  couleur: { value: new Color(couleur) },
  progres: { value: 0 },
  pointe: { value: 0 },
  eclat: { value: 0 },
  // The tube's radius, and the share of it that is drawn: zoomed in, a thread slims down instead of swelling over the globe.
  rayon: { value: rayon },
  echelle: { value: 1 },
});
type UniformesFil = ReturnType<typeof uniformesFil>;

/** The colour shows as written (conversion to the screen); the light at the tip and the glow mix it towards white on screen. */
export function materiauFil(u: UniformesFil, fantome: boolean): ShaderMaterial {
  return new ShaderMaterial({
    transparent: fantome,
    depthWrite: !fantome,
    depthFunc: fantome ? GreaterDepth : LessEqualDepth,
    blending: NormalBlending,
    uniforms: { ...u, opacite: { value: fantome ? 0.34 : 1 } },
    vertexShader: /* glsl */ `
      uniform float rayon;
      uniform float echelle;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // The tube's own normal points away from its axis: pulling the vertex back along it slims the tube.
        vec3 p = position - normal * rayon * (1.0 - echelle);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 couleur;
      uniform float opacite;
      uniform float progres;
      uniform float pointe;
      uniform float eclat;
      varying vec2 vUv;
      void main() {
        if (vUv.x > progres) discard;
        float lueur = pointe * exp(-pow((progres - vUv.x) * 14.0, 2.0));
        vec3 vu = mix(sRGBTransferOETF(vec4(couleur, 1.0)).rgb, vec3(1.0), min(1.0, lueur * 0.75 + eclat * 0.4));
        gl_FragColor = vec4(sRGBTransferEOTF(vec4(vu, 1.0)).rgb, opacite);
        #include <colorspace_fragment>
      }`,
  });
}

/** A thin ring lying on the sphere at a point (unit normal), for France and for the countries of arrival. */
export function anneau(normale: Vector3, rayon: number, epaisseur: number, couleur: string, opacite: number): Mesh {
  // One pass: a transparent two-sided material is otherwise drawn twice, and three.js rebuilds its program parameters
  // at each pass (measured: a tenth of the main thread on a phone). A flat ring needs no second pass.
  const m = new Mesh(new RingGeometry(rayon, rayon + epaisseur, 72), new MeshBasicMaterial({ color: couleur, transparent: true, opacity: opacite, side: DoubleSide, depthWrite: false, forceSinglePass: true }));
  m.position.copy(normale.clone().multiplyScalar(1.0025));
  m.lookAt(normale.clone().multiplyScalar(2));
  return m;
}

/** Land mask in an equirectangular canvas: white land on black sea, for the globe shader. */
export function textureTerre(monde: Monde, largeur = 2048): Texture {
  const toile = document.createElement("canvas");
  toile.width = largeur;
  toile.height = largeur / 2;
  const ctx = toile.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.fillStyle = "white";
    const x = (lon: number) => ((lon + 180) / 360) * toile.width;
    const y = (lat: number) => ((90 - lat) / 180) * toile.height;
    for (const p of monde.pays) {
      for (const contour of p.p) {
        ctx.beginPath();
        for (let i = 0; i < contour.length; i += 2) {
          const px = x(contour[i] ?? 0);
          const py = y(contour[i + 1] ?? 0);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  const t = new CanvasTexture(toile);
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  t.wrapS = RepeatWrapping;
  return t;
}

/** Easing used by the threads and the centring. */
export const adoucir = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
/** 0 behind, 1 in front, with a short fade just before the edge. */
export const devant = (face: number) => {
  const t = Math.min(1, Math.max(0, (face - 0.04) / 0.2));
  return t * t * (3 - 2 * t);
};
