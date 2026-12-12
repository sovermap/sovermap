// The light of the globe as numbers, the same as the shaders of scene.ts: the server paints the static first image
// (the poster) with these formulas, so that the live scene takes its place without changing a tint (B.1 of chantier 5).
// No three.js here. Colours are mixed in linear light and shown in sRGB, as the renderer does.
import type { Jetons } from "@/lib/design/tokens";

export type V = readonly [number, number, number];

const normaliser = (v: V): V => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const produit = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The light, in view space: from the upper left, slightly in front. */
export const LUMIERE: V = normaliser([-0.5, 0.45, 0.74]);
/** The halo: a shell of this radius, and its strength on a light page and on a dark one (scene.ts). */
export const HALO = { rayon: 1.06, force: { clair: 0.16, sombre: 0.24 } } as const;
export const BORD_CLAIR = { clair: 0.34, sombre: 0.32 } as const;

const lineaire = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const ecran = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const composantes = (hex: string): V => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const enLineaire = (hex: string): V => {
  const [r, g, b] = composantes(hex);
  return [lineaire(r), lineaire(g), lineaire(b)];
};
const octet = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
const lisser = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The colour of the sphere (sRGB, 0 to 255) where its normal, in view space, is `n`: sea, or land. */
export function peintreSphere(j: Jetons): (n: V, terre: boolean) => V {
  const globe = enLineaire(j.scene.globe);
  const sol = enLineaire(j.scene.terre);
  const limbe = enLineaire(j.scene.limbe);
  const reflet = enLineaire(j.scene.cote);
  const m = j.matiere;
  const bordClair = j.clair ? BORD_CLAIR.clair : BORD_CLAIR.sombre;
  const demi = normaliser([LUMIERE[0], LUMIERE[1], LUMIERE[2] + 1]);
  return (n, terre) => {
    const eclaire = lisser(-0.35, 0.9, produit(n, LUMIERE));
    const ombre = 1 - m.ombre + m.ombre * eclaire;
    const eclat = m.brillance * Math.max(0, produit(n, demi)) ** m.exposant * 0.35;
    const bord = (1 - Math.max(0, n[2])) ** 3 * bordClair * (0.45 + 0.55 * eclaire);
    const canal = (i: 0 | 1 | 2) => {
      const base = terre ? globe[i] + (sol[i] - globe[i]) * 0.9 : globe[i];
      return octet(ecran(base * ombre + reflet[i] * eclat + limbe[i] * bord));
    };
    return [canal(0), canal(1), canal(2)];
  };
}

/** The halo's colour and its transparency (0 to 1) where the far side of the shell has the normal `n`, in view space. */
export function opaciteHalo(j: Jetons, n: V): number {
  const force = j.clair ? HALO.force.clair : HALO.force.sombre;
  const i = Math.max(0, 0.7 - n[2]) ** 3;
  const cote = 0.55 + 0.45 * lisser(-0.6, 0.8, -produit(n, LUMIERE));
  return Math.max(0, Math.min(1, i * force * cote));
}

export const couleurHalo = (j: Jetons): V => {
  const [r, g, b] = composantes(j.scene.halo);
  return [octet(r), octet(g), octet(b)];
};
