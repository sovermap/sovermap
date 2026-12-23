// The drawing of the globe on the graphics card, in plain WebGL 2: a sphere, a halo, lines, dots and tubes ask for three
// short programs and no library. It is the picture of the poster (eclairage.ts holds the light of both): a fine light from
// the upper left with a soft shadow on the far side, a discreet atmospheric halo, hairline coasts, a dotted graticule, and
// the threads, whole, opaque in front of the globe and seen through it where it hides them. The colours and the matter come
// from the tokens (lib/design/tokens.ts).
import type { Jetons } from "@/lib/design/tokens";
import { BORD_CLAIR, enEcran, enLineaire, HALO, LUMIERE, type V } from "./eclairage";
import { graticule, lignesDe, surSphere, type CarteEcrite, type Fil } from "./geo";
import { arc, matrice, rayonFil, sitesMax, tangente, type Pose } from "./vue";

export type Dessin = {
  /** Draws the view if it is not the one already drawn (or in any case, with `encore`): true when an image was drawn. */
  peindre(vue: Pose & { distance: number; zoom: number }, dt: number, encore?: boolean): boolean;
  /** The size of the window in CSS pixels, the pixel ratio, and the globe's diameter in the window: fine details follow it. */
  taille(largeur: number, hauteur: number, dpr: number, diametre: number): void;
  /** Lights the thread of a country (null: none). */
  eclairer(code: string | null): void;
  /** Shows or hides the lines (coasts, borders, graticule, France, threads): the poster's stand in until a movement. */
  montrerTraits(visibles: boolean): void;
  /** Is everything on the card? No while the browser has taken it back. */
  pret(): boolean;
  liberer(): void;
};

/** The points of a shape, in the order they are drawn, on the card. */
type Forme = { sommets: WebGLVertexArrayObject; mode: number; nombre: number };
type Programme = { programme: WebGLProgram; lieu: (nom: string) => WebGLUniformLocation | null };
type Trace = { code: string; forme: Forme; couleur: V; eclat: number };
type Pieces = {
  programmes: Record<"globe" | "halo" | "uni", Programme>;
  sphere: Forme;
  france: Forme;
  cotes: Forme;
  frontieres: Forme;
  graticule: Forme;
  traces: Trace[];
};

/** The nearest and the farthest distance the camera sees: the globe and its threads always lie between them. */
const [PRES, LOIN] = [0.1, 50];
/** The points of a thread, and the sides of its tube. */
const [POINTS, COTES] = [141, 8];
/** The lines lie just above the surface, the threads just above the lines. */
const SUR_LA_SPHERE = 1.0015;

/** Gives the main thread back, so that the page can paint and answer between two steps of the start (none of over 50 ms). */
function respirer(): Promise<void> {
  const planificateur = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return planificateur?.yield ? planificateur.yield() : new Promise<void>((fin) => setTimeout(fin, 0));
}

const nombre = (n: number) => n.toFixed(8);
const vec3 = (v: V) => `vec3(${v.map(nombre).join(", ")})`;

const TETE = `#version 300 es
precision highp float;
uniform mat3 rotation;`;

/** One vertex program for every shape: `ecart` is what goes from the axis of a thread to its surface (nothing elsewhere). */
const SOMMETS = `${TETE}
layout(location = 0) in vec3 sommet;
layout(location = 1) in vec3 ecart;
uniform vec2 focale;
uniform float recul, rayon, echelle, taille;
out vec3 local;
void main() {
  local = sommet;
  vec3 p = rotation * (sommet * rayon + ecart * echelle);
  p.z -= recul;
  gl_Position = vec4(p.xy * focale, p.z * ${nombre((LOIN + PRES) / (PRES - LOIN))} + ${nombre((2 * LOIN * PRES) / (PRES - LOIN))}, -p.z);
  gl_PointSize = taille;
}`;

/** The lines, the dots and the threads: one flat colour, as it shows on the screen. */
const UNI = `${TETE}
uniform vec4 teinte;
out vec4 couleur;
void main() {
  couleur = teinte;
}`;

/** The sphere: its colours are mixed in linear light, then converted to the screen. */
const globe = ({ scene: c, matiere: m }: Jetons) => `${TETE}
uniform sampler2D terre;
in vec3 local;
out vec4 couleur;
const vec3 LUMIERE = ${vec3(LUMIERE)};
void main() {
  vec3 p = normalize(local);
  vec3 n = rotation * p;
  vec2 uv = vec2(atan(p.x, p.z) / 6.2831853 + 0.5, asin(p.y) / 3.1415927 + 0.5);
  float sol = texture(terre, vec2(uv.x, 1.0 - uv.y)).r;
  // A soft shadow on the side away from the light, never black.
  float eclaire = smoothstep(-0.35, 0.9, dot(n, LUMIERE));
  vec3 c = mix(${vec3(enLineaire(c.globe))}, ${vec3(enLineaire(c.terre))}, sol * 0.9) * mix(${nombre(1 - m.ombre)}, 1.0, eclaire);
  // Satin: a soft highlight.
  float eclat = pow(max(dot(n, normalize(LUMIERE + vec3(0.0, 0.0, 1.0))), 0.0), ${nombre(m.exposant)});
  c += ${vec3(enLineaire(c.cote))} * ${nombre(m.brillance * 0.35)} * eclat;
  // Stone grain, fixed to the surface.
  c += (fract(sin(dot(floor(uv * vec2(2048.0, 1024.0)), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * ${nombre(m.grain)};
  // The edge catches a little of the atmosphere, more on the lit side.
  float bord = pow(1.0 - max(n.z, 0.0), 3.0);
  c += ${vec3(enLineaire(c.limbe))} * bord * ${nombre(BORD_CLAIR)} * (0.45 + 0.55 * eclaire);
  couleur = vec4(mix(pow(max(c, 0.0), vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))), 1.0);
}`;

/** The halo: the far side of a slightly larger sphere, a faint tint on the light page, stronger on the lit side. */
const halo = ({ scene: c }: Jetons) => `${TETE}
in vec3 local;
out vec4 couleur;
void main() {
  vec3 n = rotation * normalize(local);
  float bord = pow(max(0.0, 0.7 - n.z), 3.0);
  float cote = 0.55 + 0.45 * smoothstep(-0.6, 0.8, dot(-n, ${vec3(LUMIERE)}));
  couleur = vec4(${vec3(enEcran(c.halo))}, bord * ${nombre(HALO.force)} * cote);
}`;

/** Some points (three numbers each, or six with the way from the axis of a thread to its surface) and the order they are joined in. */
type Maille = { points: Float32Array; ordre: Uint32Array };

/** A sphere of radius `rayon` around `centre`, as triangles seen from outside. */
function boule(meridiens: number, paralleles: number, centre: V = ZERO, rayon = 1): Maille {
  const points = new Float32Array(3 * (meridiens + 1) * (paralleles + 1));
  const ordre = new Uint32Array(6 * meridiens * paralleles);
  let [p, o] = [0, 0];
  for (let i = 0; i <= paralleles; i += 1) {
    const theta = (i / paralleles) * Math.PI;
    for (let k = 0; k <= meridiens; k += 1) {
      const phi = (k / meridiens) * 2 * Math.PI;
      const a = p / 3;
      points[p++] = centre[0] - rayon * Math.cos(phi) * Math.sin(theta);
      points[p++] = centre[1] + rayon * Math.cos(theta);
      points[p++] = centre[2] + rayon * Math.sin(phi) * Math.sin(theta);
      if (i === paralleles || k === meridiens) continue;
      const c = a + meridiens + 1;
      ordre.set([a + 1, a, c + 1, a, c, c + 1], o);
      o += 6;
    }
  }
  return { points, ordre };
}

/** Some lines (longitude, latitude, …) laid on the sphere: the pairs of points to join. */
function traits(lignes: number[][]): Maille {
  const n = lignes.reduce((somme, ligne) => somme + ligne.length / 2, 0);
  const points = new Float32Array(3 * n);
  const ordre = new Uint32Array(2 * (n - lignes.length));
  let [p, o] = [0, 0];
  for (const ligne of lignes)
    for (let i = 0; i < ligne.length; i += 2) {
      points.set(surSphere(ligne[i + 1] ?? 0, ligne[i] ?? 0), 3 * p);
      if (i > 0) ordre.set([p - 1, p], o++ * 2);
      p += 1;
    }
  return { points, ordre };
}

/** A thread as a tube, so that its thickness says the number of sites: each point of its axis, then the way to the surface. */
function tube(origine: Fil, f: Fil, rayon: number): Float32Array {
  // The ends of the axis sit just above the surface: a short thread lies flat on the map, never sinks into it.
  const axe = arc(origine, f, POINTS - 1, SUR_LA_SPHERE + rayon);
  // The whole thread lies in one plane, which holds the centre of the globe: `n` is the same all along.
  const n = unite(croix(axe[0] ?? ZERO, axe[POINTS >> 1] ?? ZERO));
  const points = new Float32Array(6 * COTES * POINTS);
  axe.forEach((p, i) => {
    const avant = axe[Math.max(0, i - 1)] ?? p;
    const apres = axe[Math.min(POINTS - 1, i + 1)] ?? p;
    const b = croix(unite([apres[0] - avant[0], apres[1] - avant[1], apres[2] - avant[2]]), n);
    TOUR.forEach(([c, s], k) => {
      const [u, v] = [rayon * c, rayon * s];
      points.set([...p, u * n[0] + v * b[0], u * n[1] + v * b[1], u * n[2] + v * b[2]], 6 * (COTES * i + k));
    });
  });
  return points;
}
/** The sides of a tube, around its axis. */
const TOUR = Array.from({ length: COTES }, (_, k) => {
  const a = (k / COTES) * 2 * Math.PI;
  return [Math.cos(a), Math.sin(a)] as const;
});
const ZERO: V = [0, 0, 0];
const croix = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (v: V): V => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** The triangles of a tube, the same for every thread. */
const FACES = Array.from({ length: (POINTS - 1) * COTES }, (_, a) => {
  const b = a - (a % COTES) + ((a + 1) % COTES);
  return [a, b, a + COTES, b, b + COTES, a + COTES];
}).flat();

export async function creerDessin(
  canvas: HTMLCanvasElement,
  { carte, fils, origine, jetons }: { carte: CarteEcrite; fils: Fil[]; origine: Fil; jetons: Jetons },
): Promise<Dessin> {
  const contexte = canvas.getContext("webgl2", { antialias: true });
  if (contexte === null) throw new Error("webgl2");
  const gl = contexte;
  const maximum = sitesMax(fils);
  const couleurs = jetons.scene;

  /** What was put on the card, to be taken off it. */
  let aEnlever: (() => void)[] = [];
  function programme(fragments: string): Programme {
    const p = gl.createProgram();
    aEnlever.push(() => gl.deleteProgram(p));
    for (const [genre, source] of [
      [gl.VERTEX_SHADER, SOMMETS],
      [gl.FRAGMENT_SHADER, fragments],
    ] as const) {
      const s = gl.createShader(genre);
      if (s === null) throw new Error("webgl2");
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
      // Freed with its program.
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    const lieux = new Map<string, WebGLUniformLocation | null>();
    return {
      programme: p,
      lieu(nom) {
        if (!lieux.has(nom)) lieux.set(nom, gl.getUniformLocation(p, nom));
        return lieux.get(nom) ?? null;
      },
    };
  }
  /** The browser compiles on its side (KHR_parallel_shader_compile): the page is not held while it does. */
  async function compiles(programmes: Programme[]) {
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    while (
      ext &&
      !gl.isContextLost() &&
      !programmes.every((p) => gl.getProgramParameter(p.programme, ext.COMPLETION_STATUS_KHR))
    )
      await new Promise((fin) => setTimeout(fin, 8));
    if (!programmes.every((p) => gl.getProgramParameter(p.programme, gl.LINK_STATUS))) throw new Error("webgl2");
  }
  function tampon(genre: number, valeurs: Float32Array | Uint32Array): WebGLBuffer {
    const t = gl.createBuffer();
    aEnlever.push(() => gl.deleteBuffer(t));
    gl.bindBuffer(genre, t);
    gl.bufferData(genre, valeurs, gl.STATIC_DRAW);
    return t;
  }
  /** `ordre`: the points in the order they are joined in, or the ones already on the card with their number (the threads). */
  function forme(
    mode: number,
    points: Float32Array,
    ordre: Uint32Array | { tampon: WebGLBuffer; nombre: number },
    pas = 3,
  ): Forme {
    const sommets = gl.createVertexArray();
    aEnlever.push(() => gl.deleteVertexArray(sommets));
    gl.bindVertexArray(sommets);
    tampon(gl.ARRAY_BUFFER, points);
    for (let i = 0; i < pas / 3; i += 1) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, pas * 4, i * 12);
    }
    if (ordre instanceof Uint32Array) tampon(gl.ELEMENT_ARRAY_BUFFER, ordre);
    else gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ordre.tampon);
    gl.bindVertexArray(null);
    return { sommets, mode, nombre: ordre instanceof Uint32Array ? ordre.length : ordre.nombre };
  }
  /** The land, white on black, longitudes across and latitudes down: what the sphere's program reads. */
  function terres() {
    const toile = document.createElement("canvas");
    toile.width = 2048;
    toile.height = 1024;
    const ctx = toile.getContext("2d");
    if (ctx === null) throw new Error("2d");
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.fillStyle = "white";
    // The map counts in tenths of a degree, the north up.
    ctx.setTransform(toile.width / 3600, 0, 0, -toile.height / 1800, toile.width / 2, toile.height / 2);
    for (const [, anneaux] of carte.pays) ctx.fill(new Path2D(anneaux));
    const t = gl.createTexture();
    aEnlever.push(() => gl.deleteTexture(t));
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, toile);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function enlever() {
    for (const f of aEnlever) f();
    aEnlever = [];
  }

  let pieces: Pieces | null = null;
  /** Everything is put on the card, in steps: the main thread is given back between two of them. */
  async function installer() {
    // The programs first: they are compiled while the shapes are made.
    const programmes = { globe: programme(globe(jetons)), halo: programme(halo(jetons)), uni: programme(UNI) };
    await respirer();
    terres();
    await respirer();
    const mettre = (mode: number, { points, ordre }: Maille) => forme(mode, points, ordre);
    const sphere = mettre(gl.TRIANGLES, boule(160, 120));
    // France, the point of origin: a dot in the luminous neutral.
    const france = mettre(gl.TRIANGLES, boule(16, 12, surSphere(origine.lat, origine.lon, 1.002), 0.011));
    await respirer();
    const cotes = mettre(gl.LINES, traits(lignesDe(carte.cotes)));
    const frontieres = mettre(gl.LINES, traits(lignesDe(carte.frontieres)));
    await respirer();
    // One dot every 1.5 degrees along the 15-degree lines: their points, not joined.
    const { points } = traits(graticule(15, 1.5));
    const quadrillage = forme(
      gl.POINTS,
      points,
      Uint32Array.from({ length: points.length / 3 }, (_, i) => i),
    );
    // Threads, thicker with more sites, raised above the map like a trajectory; the accent only for the countries
    // outside the EU, the luminous neutral for the others.
    const faces = { tampon: tampon(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(FACES)), nombre: FACES.length };
    const traces = [...fils]
      .sort((x, y) => y.sites - x.sites)
      .map((f): Trace => {
        const t = forme(gl.TRIANGLES, tube(origine, f, rayonFil(f.sites, maximum)), faces, 6);
        return {
          code: f.code,
          forme: t,
          couleur: enEcran(f.horsUE ? couleurs.fils.horsUE : couleurs.fils.ue),
          eclat: 0,
        };
      });
    await compiles(Object.values(programmes));
    pieces = { programmes, sphere, france, cotes, frontieres, graticule: quadrillage, traces };
  }

  /** The last image drawn, as what it was drawn from: to a hundred-thousandth, a gap that no pixel shows. */
  let derniere = "";
  const arrondi = (n: number) => Math.round(n * 1e5);
  // A browser may take the card back (a phone, in the background): everything is put on it again when it is given back.
  const perdre = (e: Event) => {
    e.preventDefault();
    pieces = null;
    aEnlever = [];
    derniere = "";
  };
  const retrouver = () => void installer().catch(() => undefined);
  canvas.addEventListener("webglcontextlost", perdre);
  canvas.addEventListener("webglcontextrestored", retrouver);
  const liberer = () => {
    canvas.removeEventListener("webglcontextlost", perdre);
    canvas.removeEventListener("webglcontextrestored", retrouver);
    pieces = null;
    enlever();
  };
  await installer().catch((erreur: unknown) => {
    liberer();
    throw erreur;
  });

  let [aspect, densite, finesse] = [1, 1, 0];
  let traitsVisibles = false;
  let allume: string | null = null;
  return {
    taille(largeur, hauteur, dpr, diametre) {
      const [l, h] = [Math.floor(largeur * dpr), Math.floor(hauteur * dpr)];
      // Written only when it changes: it empties the canvas.
      if (canvas.width !== l) canvas.width = l;
      if (canvas.height !== h) canvas.height = h;
      aspect = largeur / hauteur;
      densite = dpr;
      // The dots of the graticule are finer and fainter on a small globe, where they come closer together.
      finesse = Math.min(1, Math.max(0, (diametre - 300) / 300));
    },
    eclairer(code) {
      allume = code;
    },
    montrerTraits(visibles) {
      traitsVisibles = visibles;
    },
    pret: () => pieces !== null,
    peindre(vue, dt, encore = false) {
      if (pieces === null) return false;
      const { programmes, sphere, france, cotes, frontieres, graticule: quadrillage, traces } = pieces;
      for (const t of traces) {
        const vers = t.code === allume ? 1 : 0;
        t.eclat = Math.abs(vers - t.eclat) < 0.005 ? vers : t.eclat + (vers - t.eclat) * Math.min(1, dt * 14);
      }
      const image = [
        ...[vue.lat, vue.lon, vue.distance, vue.zoom].map(arrondi),
        canvas.width,
        canvas.height,
        densite,
        finesse,
        traitsVisibles,
        ...traces.map((t) => t.eclat),
      ].join();
      if (image === derniere && !encore) return false;
      derniere = image;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.lineWidth(densite);
      const rotation = matrice(vue);
      const t = tangente(aspect);
      for (const { programme: p, lieu } of Object.values(programmes)) {
        gl.useProgram(p);
        gl.uniformMatrix3fv(lieu("rotation"), false, rotation);
        gl.uniform2f(lieu("focale"), 1 / (t * aspect), 1 / t);
        gl.uniform1f(lieu("recul"), vue.distance);
        // Zoomed in, a thread slims down instead of swelling over the globe.
        gl.uniform1f(lieu("echelle"), 1 / Math.pow(Math.max(1, vue.zoom), 1.2));
        gl.uniform1f(lieu("taille"), densite * densite * (0.9 + 0.6 * finesse));
      }
      const tracer = (p: Programme, f: Forme, rayon: number) => {
        gl.useProgram(p.programme);
        gl.uniform1f(p.lieu("rayon"), rayon);
        gl.bindVertexArray(f.sommets);
        gl.drawElements(f.mode, f.nombre, gl.UNSIGNED_INT, 0);
      };
      const trait = (f: Forme, c: V, opacite: number, rayon = 1) => {
        gl.useProgram(programmes.uni.programme);
        gl.uniform4f(programmes.uni.lieu("teinte"), c[0], c[1], c[2], opacite);
        tracer(programmes.uni, f, rayon);
      };
      const lesFils = (opacite: number) => {
        // A thread that is lit goes towards white.
        for (const { forme: f, couleur: c, eclat } of traces) {
          const clair = (n: number) => n + (1 - n) * eclat * 0.4;
          trait(f, [clair(c[0]), clair(c[1]), clair(c[2])], opacite);
        }
      };

      // What hides what is behind it: the sphere, then France and the threads in front of it.
      gl.disable(gl.BLEND);
      gl.depthFunc(gl.LEQUAL);
      gl.cullFace(gl.BACK);
      tracer(programmes.globe, sphere, 1);
      if (traitsVisibles) {
        trait(france, enEcran(couleurs.filUE), 1);
        lesFils(1);
      }
      // What lets it be seen.
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (traitsVisibles) {
        trait(cotes, enEcran(couleurs.cote), 0.8, SUR_LA_SPHERE);
        trait(frontieres, enEcran(couleurs.frontiere), 0.55, SUR_LA_SPHERE);
        trait(quadrillage, enEcran(couleurs.graticule), 0.55 + 0.3 * finesse, 1.001);
      }
      gl.depthMask(false);
      gl.cullFace(gl.FRONT);
      tracer(programmes.halo, sphere, HALO.rayon);
      if (traitsVisibles) {
        // Where the globe hides a thread, it is seen through it.
        gl.cullFace(gl.BACK);
        gl.depthFunc(gl.GREATER);
        lesFils(0.34);
      }
      gl.bindVertexArray(null);
      return true;
    },
    liberer,
  };
}
