// Lengths that follow the screen: a sum of the globe's own measures (its centre, its radius), of the width of the window
// and of pixels, and the greatest or the least of several such sums. The server writes them as CSS (« calc », « max »,
// « min »): the names of the globe find their place at every size of the screen without a script. The same lengths
// are worked out here as numbers, for the server to choose the places and for the tests to check them.

/** What the lengths are made of: the centre and the radius of the globe, the width of the window, in pixels. */
export type Ecran = { cx: number; cy: number; r: number; l: number };
type Somme = { [K in keyof Ecran]?: number } & { px?: number };
export type Mesure = Somme | { de: "max" | "min"; choix: readonly Mesure[]; plus?: Somme };

const CLES = ["cx", "cy", "r", "l"] as const;
const VARIABLES = { cx: "var(--cx)", cy: "var(--cy)", r: "var(--r)", l: "100vw" } as const;

const sommer = (a: Somme, b: Somme): Somme => {
  const s: Somme = {};
  for (const k of [...CLES, "px"] as const) {
    const n = (a[k] ?? 0) + (b[k] ?? 0);
    if (n !== 0) s[k] = n;
  }
  return s;
};
export const plus = (m: Mesure, s: Somme): Mesure =>
  "de" in m ? { ...m, plus: sommer(m.plus ?? {}, s) } : sommer(m, s);
export const leMax = (...choix: Mesure[]): Mesure => ({ de: "max", choix });
export const leMin = (...choix: Mesure[]): Mesure => ({ de: "min", choix });

export function enPixels(m: Mesure, e: Ecran): number {
  if ("de" in m) return Math[m.de](...m.choix.map((c) => enPixels(c, e))) + enPixels(m.plus ?? {}, e);
  return CLES.reduce((n, k) => n + (m[k] ?? 0) * e[k], m.px ?? 0);
}

const arrondi = (n: number) => +n.toFixed(4);
/** The terms of a sum, as « calc » takes them: « var(--cx) - 0.25 * var(--r) + 12px ». */
function termes(s: Somme): string {
  const t = CLES.flatMap((k) => {
    const n = arrondi(s[k] ?? 0);
    return n === 0 ? [] : [[n, Math.abs(n) === 1 ? VARIABLES[k] : `${Math.abs(n)} * ${VARIABLES[k]}`] as const];
  });
  const px = arrondi(s.px ?? 0);
  if (px !== 0 || t.length === 0) t.push([px, `${Math.abs(px)}px`]);
  return t.map(([n, mot], i) => (i === 0 ? `${n < 0 ? "-1 * " : ""}${mot}` : `${n < 0 ? "-" : "+"} ${mot}`)).join(" ");
}
/** The length as an expression that « calc », « max » and « min » take. */
function expression(m: Mesure): string {
  if (!("de" in m)) return termes(m);
  const dedans = `${m.de}(${m.choix.map(expression).join(", ")})`;
  const reste = m.plus === undefined ? {} : sommer(m.plus, {});
  if (Object.keys(reste).length === 0) return dedans;
  const t = termes(reste);
  return `${dedans} ${t.startsWith("-1 * ") ? `- ${t.slice(5)}` : `+ ${t}`}`;
}
export const enCss = (m: Mesure) => `calc(${expression(m)})`;
