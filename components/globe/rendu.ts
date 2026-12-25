// The globe on the graphics card, in WebGL 2 without a library: a disc where each pixel looks for its place on the Earth,
// and thin lines whose edges are worked out (no mesh of a sphere, no depth buffer, no antialiasing by the card). The numbers
// are those of the still image (style.ts).
import { cache, epaisseur, fibres, SOL } from "./fils";
import type { Fil } from "./geo";
import { FONDU, STYLE, type Degrade, type Trait } from "./style";
import type { Lignes, Terres } from "./terres";
import { focale, matrice, surSphere, type Boite, type Vue } from "./vue";

export type Rendu = {
  /** Draws the globe: its threads stop around the names; the one of `allume` is lit. */
  peindre(v: Vue, densite: number, zoom: number, allume: string | null, noms: readonly Boite[]): void;
  liberer(): void;
};

const n8 = (n: number) => n.toFixed(6);
const enNombres = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const rvb = (hex: string) => `vec3(${enNombres(hex).map(n8).join(",")})`;

/** A radial gradient as an SVG understands it: mixes on the screen between two stops. */
const rampe = (genre: string, nom: string, g: { x: number; y: number; r: number }, arrets: [number, string][]) =>
  `${genre} ${nom}(vec2 p){float t=length(p-vec2(${n8(g.x)},${n8(g.y)}))/${n8(g.r)};${genre} c=${arrets[0]![1]};${arrets
    .slice(1)
    .map(([a, c], i) => `c=mix(c,${c},clamp((t-${n8(arrets[i]![0])})/${n8(a - arrets[i]![0])},0.,1.));`)
    .join("")}return c;}`;
const teinte = (nom: string, g: Degrade) =>
  rampe(
    "vec3",
    nom,
    g,
    g.arrets.map(([a, c]) => [a, rvb(c)]),
  );
const BORD = rampe(
  "float",
  "bord",
  STYLE.bord,
  STYLE.bord.arrets.map(([a, o]) => [a, n8(o)]),
);

/** `c`: the centre (pixels, y up), the radius of the outline, the focal length; `d`: the camera's distance. */
const TETE = `#version 300 es
precision highp float;precision highp int;
uniform mat3 m;uniform vec2 toile;uniform vec4 c;uniform float d;out vec4 s;
`;
/** The place under a pixel, then how much of it is land (red) and European Union (green). */
const LIEU = `uniform sampler2D terre;
vec2 lieu(vec2 e){float l=length(e);vec2 r=e*min(1.,(c.z-.01)/l)/c.w;float k=dot(r,r)+1.;float t=(d-sqrt(max(0.,d*d-k*(d*d-1.))))/k;
vec3 p=vec3(r*t,d-t)*m;vec2 f=texture(terre,vec2(atan(p.x,p.z)/6.2831853+.5,.5-asin(clamp(p.y,-1.,1.))/3.1415927)).rg;
return clamp((f-.5)/max(fwidth(f),vec2(.35))+.5,0.,1.);}
`;
/** The disc, on a square: each pixel sends its ray. */
const DISQUE_V = `#version 300 es
uniform vec2 toile;uniform vec4 c;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=vec4((c.xy+q*(c.z+2.))/toile*2.-1.,0.,1.);}`;
const DISQUE_F = `${TETE}${LIEU}${teinte("mer", STYLE.mer)}${teinte("sol", STYLE.sol)}${teinte("uni", STYLE.union)}${BORD}
void main(){
vec2 e=gl_FragCoord.xy-c.xy;float a=clamp(c.z-length(e)+.5,0.,1.);if(a<=0.)discard;
vec2 f=lieu(e),q=vec2(e.x,-e.y)/c.z;
s=vec4(mix(mix(mix(mer(q),sol(q),f.r),uni(q),f.g),${rvb(STYLE.bord.couleur)},bord(q))*a,a);}`;

/** A line: its points, widened on the screen, its corners shared (never twice the same ink at the same place). */
const TRAIT_V = `#version 300 es
layout(location=0) in vec4 avant;layout(location=1) in vec4 ici;layout(location=2) in vec4 apres;
uniform mat3 m;uniform vec2 toile;uniform vec4 c;uniform float d,large;
out vec3 v;out float k;
vec2 pro(vec3 p){return p.xy*c.w/(d-p.z);}
void main(){
v=m*ici.xyz;vec2 i=pro(v),a=pro(m*avant.xyz),b=pro(m*apres.xyz);
vec2 u=i-a,w=b-i;float lu=length(u),lw=length(w);
u=lu>1e-4?u/lu:w/max(lw,1e-4);w=lw>1e-4?w/lw:u;
vec2 n=vec2(-u.y,u.x),q=vec2(-u.y-w.y,u.x+w.x);float lq=length(q);q=lq>.2?q/lq:n;
float h=large*.5+1.;k=ici.w*h;
gl_Position=vec4((c.xy+i+q*k/max(dot(q,n),.5))/toile*2.-1.,0.,1.);}`;
/** How much of a pixel a line covers; the planet's outline cuts it. */
const COUVRE = `in vec3 v;in float k;uniform float large;
float couvre(){return max(0.,min(k+.5,large*.5)-max(k-.5,-large*.5));}
vec2 e;float dedans(){e=gl_FragCoord.xy-c.xy;return clamp(c.z-length(e)+.5,0.,1.);}
`;
/** A line of the map. */
const traitF = (t: Trait) => `${TETE}${COUVRE}${teinte("encre", t.couleur)}
void main(){float a=couvre()*dedans();float z=v.z-1./d;a*=clamp(z/max(fwidth(z),1e-6)+.5,0.,1.);if(a<=0.)discard;
s=vec4(encre(vec2(e.x,-e.y)/c.z)*a,a);}`;
/** The shallows: a wide line round every land, seen on the sea only, under the light of the edge. Its corners are round: each
    stretch of shore is a rectangle of its own, whose pixels look for their distance to it. */
const HAUTS_FONDS_V = `#version 300 es
layout(location=0) in vec3 ici;layout(location=1) in vec3 apres;
uniform mat3 m;uniform vec2 toile;uniform vec4 c;uniform float d,large;
out vec3 v;flat out vec4 bouts;
vec2 pro(vec3 p){return c.xy+p.xy*c.w/(d-p.z);}
void main(){
vec2 coin=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 a=m*ici,b=m*apres;bouts=vec4(pro(a),pro(b));
vec2 u=bouts.zw-bouts.xy;float l=length(u);u=l>1e-4?u/l:vec2(1.,0.);v=coin.y<0.?a:b;
gl_Position=vec4(((coin.y<0.?bouts.xy:bouts.zw)+(u*coin.y+vec2(-u.y,u.x)*coin.x)*(large*.5+1.))/toile*2.-1.,0.,1.);}`;
const HAUTS_FONDS_F = `${TETE}${LIEU}${teinte("encre", STYLE.lisere.couleur)}${BORD}in vec3 v;flat in vec4 bouts;uniform float large;
void main(){
vec2 w=gl_FragCoord.xy-bouts.xy,u=bouts.zw-bouts.xy,e=gl_FragCoord.xy-c.xy;
float a=clamp(large*.5+.5-length(w-u*clamp(dot(w,u)/max(dot(u,u),1e-6),0.,1.)),0.,1.)*clamp(c.z-length(e)+.5,0.,1.)*step(1./d,v.z);
if(a>0.)a*=1.-lieu(e).r;if(a<=0.)discard;
vec2 q=vec2(e.x,-e.y)/c.z;s=vec4(mix(encre(q),${rvb(STYLE.bord.couleur)},bord(q))*a,a);}`;
/** A thread: never beyond the edge; faded before it when its country is behind; stopped around the names. */
const NOMS = 24;
const FIL_F = `${TETE}${COUVRE}uniform vec3 dans;uniform float force,cache;uniform int n;uniform vec4 noms[${NOMS}];
void main(){float a=couvre()*force*dedans()*step(1./d,v.z);a*=1.-cache*clamp(1.-(1.-length(e)/c.z)/${n8(FONDU)},0.,1.);
for(int i=0;i<n;i++){vec2 q=abs(gl_FragCoord.xy-noms[i].xy)-noms[i].zw;a*=clamp(max(q.x,q.y)+.5,0.,1.);}
if(a<=0.)discard;s=vec4(dans*a,a);}`;
const POINT_V = `#version 300 es
layout(location=0) in vec4 ici;uniform mat3 m;uniform vec2 toile;uniform vec4 c;uniform float d,large;out vec3 v;
void main(){v=m*ici.xyz;gl_Position=vec4((c.xy+v.xy*c.w/(d-v.z))/toile*2.-1.,0.,1.);gl_PointSize=large+4.;}`;
const POINT_F = `${TETE}uniform vec3 dans;in vec3 v;uniform float large;
void main(){float a=clamp(large*.5+.5-length((gl_PointCoord-.5)*(large+4.)),0.,1.)*step(1./d,v.z);s=vec4(dans*a,a);}`;

type Forme = { sommets: WebGLVertexArrayObject; nombre: number };
type Programme = { p: WebGLProgram; lieu(nom: string): WebGLUniformLocation | null };

/** The main thread, given back to the page between two steps. */
export const respirer = () => new Promise<void>((fin) => setTimeout(fin, 0));

/** The size of the map of the lands on the card: a pixel of it is a twelfth of a degree. */
const CARTE = [4096, 2048] as const;

/** Everything is put on the card, in steps: the page is never held while it starts. */
export async function creerRendu(
  toile: HTMLCanvasElement,
  terres: Terres,
  origine: Fil,
  fils: readonly Fil[],
): Promise<Rendu> {
  const gl = toile.getContext("webgl2", { antialias: false, depth: false, alpha: true, premultipliedAlpha: true });
  if (gl === null || gl.isContextLost()) throw new Error("webgl2");

  const programme = (sommets: string, pixels: string): Programme => {
    const p = gl.createProgram();
    for (const [genre, source] of [
      [gl.VERTEX_SHADER, sommets],
      [gl.FRAGMENT_SHADER, pixels],
    ] as const) {
      const shader = gl.createShader(genre);
      if (shader === null) throw new Error("webgl2");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    const lieux = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      lieu(nom) {
        if (!lieux.has(nom)) lieux.set(nom, gl.getUniformLocation(p, nom));
        return lieux.get(nom) ?? null;
      },
    };
  };
  /** The browser compiles on its side (KHR_parallel_shader_compile): the page is not held while it does. */
  const compiles = async (programmes: readonly Programme[]) => {
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    while (
      ext !== null &&
      !gl.isContextLost() &&
      !programmes.every(({ p }) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))
    )
      await new Promise((fin) => setTimeout(fin, 8));
    if (!programmes.every(({ p }) => gl.getProgramParameter(p, gl.LINK_STATUS))) throw new Error("webgl2");
  };
  /** Lines of points (x, y, z): each point twice, one on each side; its neighbours are read in the same buffer. */
  const forme = (lignes: readonly (readonly number[])[]): Forme => {
    const points = lignes.reduce((n, l) => n + l.length / 3, 0);
    const valeurs = new Float32Array(8 * (points + 2 * lignes.length));
    const ordre = new Uint32Array(6 * (points - lignes.length));
    let [i, j] = [0, 0];
    const mettre = (l: readonly number[], k: number) => {
      for (const cote of [1, -1]) {
        for (let c = 0; c < 3; c += 1) valeurs[4 * i + c] = l[3 * k + c]!;
        valeurs[4 * i + 3] = cote;
        i += 1;
      }
    };
    for (const l of lignes) {
      const n = l.length / 3;
      // The first point and the last come twice more: the neighbours of the two ends.
      mettre(l, 0);
      for (let k = 0; k < n; k += 1) {
        // The corners are counted without the first point's copy: the attribute « ici » starts two corners later.
        const a = i - 2;
        mettre(l, k);
        if (k === n - 1) continue;
        for (const c of [0, 1, 2, 1, 3, 2]) {
          ordre[j] = a + c;
          j += 1;
        }
      }
      mettre(l, n - 1);
    }
    const sommets = gl.createVertexArray();
    gl.bindVertexArray(sommets);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, valeurs, gl.STATIC_DRAW);
    for (const lieu of [0, 1, 2]) {
      gl.enableVertexAttribArray(lieu);
      gl.vertexAttribPointer(lieu, 4, gl.FLOAT, false, 16, lieu * 32);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ordre, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { sommets, nombre: ordre.length };
  };
  const surTerre = (lignes: Lignes) =>
    lignes.map((l) => {
      const r: number[] = [];
      for (let i = 0; i < l.length; i += 2) r.push(...surSphere(l[i + 1]!, l[i]!));
      return r;
    });
  /** The stretches of lines, one by one: the two ends of each. */
  const troncons = (lignes: readonly (readonly number[])[]): Forme => {
    const nombre = lignes.reduce((n, l) => n + l.length / 3 - 1, 0);
    const valeurs = new Float32Array(6 * nombre);
    let i = 0;
    for (const l of lignes)
      for (let k = 0; k + 3 < l.length; k += 3) {
        for (let c = 0; c < 6; c += 1) valeurs[i + c] = l[k + c]!;
        i += 6;
      }
    const sommets = gl.createVertexArray();
    gl.bindVertexArray(sommets);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, valeurs, gl.STATIC_DRAW);
    for (const lieu of [0, 1]) {
      gl.enableVertexAttribArray(lieu);
      gl.vertexAttribPointer(lieu, 3, gl.FLOAT, false, 24, lieu * 12);
      gl.vertexAttribDivisor(lieu, 1);
    }
    gl.bindVertexArray(null);
    return { sommets, nombre };
  };
  /** The map of the lands: red for all of them, green too for the European Union. */
  const carte = () => {
    const image = document.createElement("canvas");
    [image.width, image.height] = CARTE;
    const ctx = image.getContext("2d");
    if (ctx === null) throw new Error("2d");
    ctx.fillRect(0, 0, ...CARTE);
    ctx.setTransform(CARTE[0] / 360, 0, 0, -CARTE[1] / 180, CARTE[0] / 2, CARTE[1] / 2);
    for (const [anneaux, couleur] of [
      [terres.rivages, "red"],
      [terres.union, "yellow"],
    ] as const) {
      const chemin = new Path2D();
      for (const a of anneaux) {
        chemin.moveTo(a[0]!, a[1]!);
        for (let i = 2; i < a.length; i += 2) chemin.lineTo(a[i]!, a[i + 1]!);
        chemin.closePath();
      }
      ctx.fillStyle = ctx.strokeStyle = couleur;
      ctx.fill(chemin, "evenodd");
      // Two neighbours touch: the seam between them is no sea.
      ctx.lineWidth = 0.05;
      ctx.stroke(chemin);
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // The programs first: they are compiled while the shapes are made.
  const disque = programme(DISQUE_V, DISQUE_F);
  const hautsFonds = programme(HAUTS_FONDS_V, HAUTS_FONDS_F);
  const [frontieres, europe, cotes] = [STYLE.frontieres, STYLE.frontieresEurope, STYLE.cotes].map((t) => ({
    ...programme(TRAIT_V, traitF(t)),
    largeur: t.largeur,
  })) as [Programme & { largeur: number }, Programme & { largeur: number }, Programme & { largeur: number }];
  const fil = programme(TRAIT_V, FIL_F);
  const point = programme(POINT_V, POINT_F);
  await respirer();
  carte();
  await respirer();
  const lignes = [
    { prog: frontieres, forme: forme(surTerre(terres.frontieres)) },
    { prog: europe, forme: forme(surTerre(terres.europe)) },
  ];
  await respirer();
  const rivages = surTerre(terres.rivages);
  lignes.push({ prog: cotes, forme: forme(rivages) });
  await respirer();
  const rives = troncons(rivages);
  await respirer();
  const traces = [...fils]
    .sort((a, b) => b.sites - a.sites)
    .map((f) => ({ f, forme: forme(fibres(origine, f).map((l) => l.flat())) }));
  const depart = surSphere(origine.lat, origine.lon, SOL);
  const france = forme([[...depart, ...depart]]);
  await compiles([disque, hautsFonds, frontieres, europe, cotes, fil, point]);

  return {
    peindre(v, densite, zoom, allume, noms) {
      const m = matrice(v);
      const [l, h] = [toile.width, toile.height];
      gl.viewport(0, 0, l, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const prendre = ({ p, lieu }: Programme) => {
        gl.useProgram(p);
        gl.uniformMatrix3fv(lieu("m"), false, m);
        gl.uniform2f(lieu("toile"), l, h);
        gl.uniform4f(lieu("c"), v.cx * densite, h - v.cy * densite, v.r * densite, focale(v) * densite);
        gl.uniform1f(lieu("d"), v.d);
      };
      const tracer = ({ lieu }: Programme, f: Forme, large: number) => {
        gl.uniform1f(lieu("large"), large * densite);
        gl.bindVertexArray(f.sommets);
        gl.drawElements(gl.TRIANGLES, f.nombre, gl.UNSIGNED_INT, 0);
      };
      prendre(disque);
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Zoomed in, a line grows a little, much less than the planet.
      const gros = zoom ** 0.35;
      prendre(hautsFonds);
      gl.uniform1f(hautsFonds.lieu("large"), STYLE.lisere.largeur * gros * densite);
      gl.bindVertexArray(rives.sommets);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rives.nombre);
      for (const { prog, forme: f } of lignes) {
        prendre(prog);
        tracer(prog, f, prog.largeur * gros);
      }
      prendre(fil);
      // The threads stop six pixels before a name and go on six pixels after.
      const boites = noms
        .slice(0, NOMS)
        .flatMap((b) => [
          (b.x + b.w / 2) * densite,
          h - (b.y + b.h / 2) * densite,
          (b.w / 2 + 6) * densite,
          (b.h / 2 + 2) * densite,
        ]);
      gl.uniform1i(fil.lieu("n"), boites.length / 4);
      if (boites.length > 0) gl.uniform4fv(fil.lieu("noms[0]"), boites);
      for (const { f, forme: g } of traces) {
        const lit = f.code === allume;
        const couleur = lit ? STYLE.fils.allume : f.horsUE ? STYLE.fils.hors : STYLE.fils.ue;
        gl.uniform3f(fil.lieu("dans"), ...enNombres(couleur));
        gl.uniform1f(fil.lieu("force"), lit ? 1 : STYLE.fils.opacite);
        gl.uniform1f(fil.lieu("cache"), cache(f, v.d, m));
        tracer(fil, g, epaisseur(f.sites) * gros);
      }
      prendre(point);
      gl.uniform3f(point.lieu("dans"), ...enNombres(STYLE.france.couleur));
      gl.uniform1f(point.lieu("large"), 2 * STYLE.france.rayon * densite * gros);
      gl.bindVertexArray(france.sommets);
      gl.drawArrays(gl.POINTS, 0, 1);
      gl.bindVertexArray(null);
    },
    // The card gives everything back at once. A canvas is never used again after that (Globe.tsx).
    liberer: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
