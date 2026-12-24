// The light of the globe as numbers, the same as the shaders of dessin.ts: the server paints the static first image
// (the poster) with these formulas, so that the live scene takes its place without changing a tint. Colours are mixed in
// linear light and shown in sRGB.
import type { Jetons } from "@/lib/design/tokens";

export type V = readonly [number, number, number];

const normaliser = (v: V): V => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const produit = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The light, in view space: from the upper left, slightly in front. */
export const LUMIERE: V = normaliser([-0.5, 0.45, 0.74]);
/** The halo: a shell of this radius, a tint of this strength on the light page. */
export const HALO = { rayon: 1.06, force: 0.16 } as const;
/** How much of the atmosphere the edge of the sphere catches. */
export const BORD_CLAIR = 0.34;

const lineaire = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const ecran = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
/** The three parts of a colour, as it shows on the screen (0 to 1). */
export const enEcran = (hex: string): V => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
/** The same in linear light. */
export const enLineaire = (hex: string): V => {
  const [r, g, b] = enEcran(hex);
  return [lineaire(r), lineaire(g), lineaire(b)];
};
const octet = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
export const lisser = (a: number, b: number, x: number) => {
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
  const demi = normaliser([LUMIERE[0], LUMIERE[1], LUMIERE[2] + 1]);
  return (n, terre) => {
    const eclaire = lisser(-0.35, 0.9, produit(n, LUMIERE));
    const ombre = 1 - m.ombre + m.ombre * eclaire;
    const eclat = m.brillance * Math.max(0, produit(n, demi)) ** m.exposant * 0.35;
    const bord = (1 - Math.max(0, n[2])) ** 3 * BORD_CLAIR * (0.45 + 0.55 * eclaire);
    const canal = (i: 0 | 1 | 2) => {
      const base = terre ? globe[i] + (sol[i] - globe[i]) * 0.9 : globe[i];
      return octet(ecran(base * ombre + reflet[i] * eclat + limbe[i] * bord));
    };
    return [canal(0), canal(1), canal(2)];
  };
}

/** The halo's colour and its transparency (0 to 1) where the far side of the shell has the normal `n`, in view space. */
export function opaciteHalo(j: Jetons, n: V): number {
  const i = Math.max(0, 0.7 - n[2]) ** 3;
  const cote = 0.55 + 0.45 * lisser(-0.6, 0.8, -produit(n, LUMIERE));
  return Math.max(0, Math.min(1, i * HALO.force * cote));
}

export const couleurHalo = (j: Jetons): V => {
  const [r, g, b] = enEcran(j.scene.halo);
  return [octet(r), octet(g), octet(b)];
};
