// The light of the poster, painted pixel by pixel with the formulas of the live scene's shaders (eclairage.ts, scene.ts)
// on a canvas under the poster's lines, before the first paint: the 3D then takes its place without a tint changing
// (chantier 7, E.1). The sea, the land and the halo are smooth: computed on a small grid, then drawn at the screen's size,
// clipped to the sphere's edge and to the land's outline. No allocation in the loop: it runs before the page is shown.
import { JETONS } from "../../lib/design/tokens";
import { BORD_CLAIR, HALO, LUMIERE } from "./eclairage";
import { tangente } from "./vue";

/** The grid the light is computed on. */
export const GRILLE = 256;
/** The canvas is never larger than this, in device pixels. */
const COTE_MAX = 1080;

/** Linear light (0 to 1) to the byte shown (sRGB), by a table: fine enough for the near-black of the sphere. */
const PAS = 4096;
function table(): Uint8ClampedArray {
  const t = new Uint8ClampedArray(PAS + 1);
  for (let i = 0; i <= PAS; i += 1) {
    const c = i / PAS;
    t[i] = Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
  }
  return t;
}

const lineaire = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const octets = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const enLineaire = (hex: string): [number, number, number] => {
  const [r, g, b] = octets(hex);
  return [lineaire(r / 255), lineaire(g / 255), lineaire(b / 255)];
};
const lisser = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Lumieres = { halo: Uint8ClampedArray; mer: Uint8ClampedArray; sol: Uint8ClampedArray };

/**
 * Three RGBA grids of side `n` for the resting view at the camera's `distance`: the halo (with its transparency), the sea
 * and the land (both opaque, extended past the sphere's edge with the colour of the edge, for the clipping to cut).
 */
export function peindreGrilles(distance: number, n = GRILLE): Lumieres {
  const j = JETONS;
  const m = j.matiere;
  const globe = enLineaire(j.scene.globe);
  const terre = enLineaire(j.scene.terre);
  const limbe = enLineaire(j.scene.limbe);
  const reflet = enLineaire(j.scene.cote);
  const teinte = octets(j.scene.halo ?? j.scene.limbe);
  const force = j.clair ? HALO.force.clair : HALO.force.sombre;
  const bordClair = j.clair ? BORD_CLAIR.clair : BORD_CLAIR.sombre;
  const [lx, ly, lz] = LUMIERE;
  const demiL = Math.hypot(lx, ly, lz + 1);
  const hx = lx / demiL;
  const hy = ly / demiL;
  const hz = (lz + 1) / demiL;
  const vers = table();
  const halo = new Uint8ClampedArray(n * n * 4);
  const mer = new Uint8ClampedArray(n * n * 4);
  const sol = new Uint8ClampedArray(n * n * 4);
  const tan = tangente(1);
  const d = distance;
  const R = HALO.rayon;
  // The sphere's edge as the camera sees it: its normal leans towards the eye by 1 / distance.
  const zBord = 1 / d;
  const plat = Math.sqrt(1 - zBord * zBord);
  for (let j2 = 0; j2 < n; j2 += 1) {
    const dy = (1 - (2 * (j2 + 0.5)) / n) * tan;
    for (let i = 0; i < n; i += 1) {
      const dx = ((2 * (i + 0.5)) / n - 1) * tan;
      const o = (j2 * n + i) * 4;
      const a = dx * dx + dy * dy + 1;
      // The halo: the far side of a shell a little larger than the sphere.
      const dh = d * d - a * (d * d - R * R);
      if (dh >= 0) {
        const t = (d + Math.sqrt(dh)) / a;
        const x = (dx * t) / R;
        const y = (dy * t) / R;
        const z = (d - t) / R;
        const i2 = Math.max(0, 0.7 - z) ** 3;
        const cote = 0.55 + 0.45 * lisser(-0.6, 0.8, -(x * lx + y * ly + z * lz));
        halo[o] = teinte[0];
        halo[o + 1] = teinte[1];
        halo[o + 2] = teinte[2];
        halo[o + 3] = Math.round(Math.max(0, Math.min(1, i2 * force * cote)) * 255);
      }
      // The sphere: the near meeting of the ray, or the edge in the same direction.
      const ds = d * d - a * (d * d - 1);
      let x: number;
      let y: number;
      let z: number;
      if (ds >= 0) {
        const t = (d - Math.sqrt(ds)) / a;
        x = dx * t;
        y = dy * t;
        z = d - t;
      } else {
        const r = Math.hypot(dx, dy);
        x = (dx / r) * plat;
        y = (dy / r) * plat;
        z = zBord;
      }
      const eclaire = lisser(-0.35, 0.9, x * lx + y * ly + z * lz);
      const ombre = 1 - m.ombre + m.ombre * eclaire;
      const eclat = m.brillance * Math.max(0, x * hx + y * hy + z * hz) ** m.exposant * 0.35;
      const bord = (1 - Math.max(0, z)) ** 3 * bordClair * (0.45 + 0.55 * eclaire);
      for (let c = 0; c < 3; c += 1) {
        const k = c as 0 | 1 | 2;
        const plus = reflet[k] * eclat + limbe[k] * bord;
        const v = globe[k] * ombre + plus;
        const w = (globe[k] + (terre[k] - globe[k]) * 0.9) * ombre + plus;
        mer[o + c] = vers[Math.round(Math.min(1, v) * PAS)] ?? 0;
        sol[o + c] = vers[Math.round(Math.min(1, w) * PAS)] ?? 0;
      }
      mer[o + 3] = 255;
      sol[o + 3] = 255;
    }
  }
  return { halo, mer, sol };
}

/**
 * Paints the box's `.poster-lumiere` canvas for the resting view, then marks the box (`data-lumiere`): the poster's own
 * gradients, kept for a page without scripts, give way to it.
 */
export function peindreLumiere(conteneur: HTMLElement, distance: number): void {
  const toile = conteneur.querySelector<HTMLCanvasElement>("canvas.poster-lumiere");
  const terre = conteneur.querySelector(".poster-terre")?.getAttribute("d");
  const cote = Math.min(COTE_MAX, Math.round(conteneur.clientWidth * (window.devicePixelRatio || 1)));
  if (!toile || !terre || cote < 1) return;
  const ctx = toile.getContext("2d");
  const petite = document.createElement("canvas");
  petite.width = GRILLE;
  petite.height = GRILLE;
  const c = petite.getContext("2d");
  if (!ctx || !c) return;
  const g = peindreGrilles(distance);
  toile.width = cote;
  toile.height = cote;
  const poser = (pixels: Uint8ClampedArray) => {
    const image = c.createImageData(GRILLE, GRILLE);
    image.data.set(pixels);
    c.putImageData(image, 0, 0);
    ctx.drawImage(petite, 0, 0, cote, cote);
  };
  poser(g.halo);
  ctx.save();
  // The sphere's silhouette, the poster's own radius.
  ctx.beginPath();
  ctx.arc(cote / 2, cote / 2, cote / 2 / (Math.sqrt(distance * distance - 1) * tangente(1)), 0, 2 * Math.PI);
  ctx.clip();
  poser(g.mer);
  ctx.scale(cote / 1000, cote / 1000);
  ctx.clip(new Path2D(terre));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  poser(g.sol);
  ctx.restore();
  conteneur.dataset["lumiere"] = "oui";
}
