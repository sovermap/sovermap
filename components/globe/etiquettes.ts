// The names over the live globe. The names in the sky have the places that the server gave them, and never move: only the foot
// of their line follows their country, and a name gives way when the planet comes up to it. Zoomed in, the other countries
// are named beside their own points, the greatest first, never one name on another; and the sentence above the names turns light
// where the planet comes under it.
import { coinDe, type Etiquettes } from "./commun";
import { axe, bout, SOL } from "./fils";
import type { Fil } from "./geo";
import { matrice, projeter, REPOS, surSphere, traverse, type Boite, type Point, type Vue } from "./vue";

/** From this zoom on, the countries that the sky does not name are named on the globe. */
export const ZOOM_DES_NOMS = 1.3;
/** Where a name may stand beside its point: the gap, and the side that its text goes to. */
const ESSAIS = [
  [8, 0, 1],
  [-8, 0, -1],
  [6, -14, 1],
  [6, 14, 1],
  [-6, -14, -1],
  [-6, 14, -1],
] as const;

type Nom = {
  f: Fil;
  ligne: ReturnType<typeof axe> | null;
  li: HTMLElement;
  a: HTMLElement;
  /** The box of a name in the sky, the place that its line starts from; null for a name that has no place there. */
  ciel: { boite: Boite; tete: { x: number; y: number } } | null;
  w: number;
  h: number;
};

/** Written only when it changes: the browser has nothing to work out again for a name that stays as it is. */
const dire = (el: HTMLElement, cle: string, valeur: string) => {
  if (el.dataset[cle] !== valeur) el.dataset[cle] = valeur;
};

export function creerEtiquettes(boite: HTMLElement, origine: Fil, fils: readonly Fil[]): Etiquettes {
  let noms: Nom[] = [];
  const memoire = new Map<string, number>();
  /** The sentence over the scene (Globe.tsx), and its place in it. */
  const legende = boite.nextElementSibling as HTMLElement | null;
  let phrase: Boite = { x: 0, y: 0, w: 0, h: 0 };
  const px = (n: number) => `${n.toFixed(2)}px`;

  function lire() {
    const cadre = coinDe(boite);
    const l = legende?.getBoundingClientRect();
    if (l) phrase = { x: l.left - cadre.left, y: l.top - cadre.top, w: l.width, h: l.height };
    const deja = new Map(noms.map((n) => [n.f.code, n.ligne]));
    const els = new Map([...boite.querySelectorAll<HTMLElement>("[data-pays]")].map((li) => [li.dataset["pays"], li]));
    noms = [origine, ...fils]
      .sort((x, y) => y.sites - x.sites)
      .flatMap((f): Nom[] => {
        const li = els.get(f.code);
        const a = li?.querySelector<HTMLElement>(".etiquette-pays");
        if (!li || !a) return [];
        const ligne = f.code === origine.code ? null : (deja.get(f.code) ?? axe(origine, f));
        // Read where the stylesheet puts it, not where the last view did.
        li.removeAttribute("data-sur");
        for (const v of ["--x", "--y", "--c", "--px", "--py", "--dy"]) li.style.removeProperty(v);
        const r = a.getBoundingClientRect();
        const b = { x: r.left - cadre.left, y: r.top - cadre.top, w: r.width, h: r.height };
        const filet = li.querySelector(".filet");
        const haut = filet && getComputedStyle(filet);
        const ciel = haut && { boite: b, tete: { x: parseFloat(haut.left) + 0.5, y: parseFloat(haut.top) } };
        return [{ f, ligne, li, a, ciel, w: r.width, h: r.height }];
      });
  }

  return {
    mesurer: lire,
    placer(v: Vue, zoom, allume) {
      if (noms.length === 0) lire();
      const m = matrice(v);
      const [large, haut] = [boite.clientWidth, boite.clientHeight];
      const auRepos = v.lat === REPOS.lat && v.lon === REPOS.lon && zoom === 1;
      const surTerre = (x: number, y: number, r = v.r) => Math.hypot(x - v.cx, y - v.cy) < r;
      boite.style.setProperty("--vx", px(v.cx));
      boite.style.setProperty("--vy", px(v.cy));
      boite.style.setProperty("--vr", px(v.r));
      const poses: Boite[] = [];
      const libre = (b: Boite) =>
        b.x > 4 &&
        b.y > 4 &&
        b.x + b.w < large - 4 &&
        b.y + b.h < haut - 4 &&
        !poses.some((q) => b.x < q.x + q.w + 6 && q.x < b.x + b.w + 6 && b.y < q.y + q.h && q.y < b.y + b.h);
      if (legende !== null) {
        const { x, y, w, h } = phrase;
        // The nearest point of the sentence to the middle of the planet; under the scene (a phone), it is on the page.
        const dessous = y < haut && surTerre(Math.min(x + w, Math.max(x, v.cx)), Math.min(y + h, Math.max(y, v.cy)));
        dire(legende, "sur", dessous ? "terre" : "ciel");
        if (dessous) {
          poses.push(phrase);
          for (const [c, n] of [
            ["--vx", v.cx - x],
            ["--vy", v.cy - y],
            ["--vr", v.r],
          ] as const)
            legende.style.setProperty(c, px(n));
        }
      }
      const places = new Set<string>();
      const [lignes, duCiel]: [{ n: Nom; p: Point }[], Boite[]] = [[], []];
      for (const n of noms) {
        dire(n.a, "allume", n.f.code === allume ? "oui" : "non");
        if (n.ciel === null) continue;
        const b = n.ciel.boite;
        if (surTerre(b.x, b.y + b.h - 2) || surTerre(b.x + b.w, b.y + b.h - 2)) continue;
        places.add(n.f.code);
        poses.push(b);
        duCiel.push(b);
        dire(n.li, "sur", "ciel");
        for (const c of ["--x", "--y", "--c"]) n.li.style.removeProperty(c);
        if (auRepos) {
          // The very lengths of the server: nothing moves when the live globe comes.
          for (const c of ["--px", "--py", "--dy"]) n.li.style.removeProperty(c);
          dire(n.li, "ligne", "oui");
          continue;
        }
        const p = bout(n.f, n.ligne, v, m);
        n.li.style.setProperty("--px", px(p.x));
        n.li.style.setProperty("--py", px(p.y));
        if (p.devant) lignes.push({ n, p });
        else dire(n.li, "ligne", "non");
      }
      for (const { n, p } of lignes) {
        const { boite: b, tete } = n.ciel!;
        // A line that leans under its own name starts lower, so as not to go through its letters.
        const pente = (p.x - tete.x) / Math.max(1, p.y - tete.y);
        const vers = b.x > tete.x ? pente : b.x + b.w < tete.x ? -pente : 0;
        const y = tete.y + 12 * Math.min(1, Math.max(0, (vers - 0.2) * 5));
        n.li.style.setProperty("--dy", px(y - tete.y));
        // No line to a place that is not seen, nor through another name.
        const tenue =
          p.y > y + 14 &&
          p.x > 0 &&
          p.x < large &&
          p.y < haut &&
          !duCiel.some((q) => q !== b && traverse({ x: tete.x, y }, p, q, 2));
        dire(n.li, "ligne", tenue ? "oui" : "non");
      }
      for (const n of noms) {
        if (places.has(n.f.code)) continue;
        const p = projeter(surSphere(n.f.lat, n.f.lon, SOL), v, m);
        let place: { b: Boite; x: number; y: number; cote: 1 | -1 } | null = null;
        if (zoom > ZOOM_DES_NOMS && p.devant && surTerre(p.x, p.y, v.r * 0.97)) {
          // The side it had, first: a name does not hop from one side to the other while the globe turns.
          const tete = memoire.get(n.f.code);
          for (const k of [...(tete === undefined ? [] : [tete]), ...ESSAIS.keys()]) {
            const [dx, dy, cote] = ESSAIS[k]!;
            const [x, y] = [p.x + dx, p.y + dy];
            const b = { x: cote > 0 ? x : x - n.w, y: y - n.h / 2, w: n.w, h: n.h };
            if (!libre(b) || !surTerre(b.x - 4, y) || !surTerre(b.x + b.w + 4, y)) continue;
            memoire.set(n.f.code, k);
            place = { b, x, y, cote };
            break;
          }
        }
        dire(n.li, "sur", place === null ? "rien" : "terre");
        if (place === null) continue;
        poses.push(place.b);
        n.li.style.setProperty("--x", px(place.x));
        n.li.style.setProperty("--y", px(place.y));
        n.li.style.setProperty("--c", place.cote > 0 ? "0%" : "-100%");
      }
      return poses;
    },
  };
}
