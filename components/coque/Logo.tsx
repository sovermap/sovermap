import { formesDuLogo, LOGO_FIDELE, LOGO_PETIT } from "@/lib/design/logo";

/** The two drawings of the logo (lib/design/logo.ts): the faithful one, and the tab icon's, thicker, for small sizes. */
const FORMES = { fidele: formesDuLogo(LOGO_FIDELE), petit: formesDuLogo(LOGO_PETIT) } as const;

export type FormeDuLogo = keyof typeof FORMES;

/**
 * The logo, drawn in the page (no request, no image file): one colour, the one of the text around it (currentColor),
 * a square of fixed size so that nothing moves when the page loads. Decorative: the link or the word that goes with it
 * carries the name, so a screen reader never reads it twice.
 */
export function Logo({ taille, forme = "petit", className }: { taille: number; forme?: FormeDuLogo; className?: string }) {
  const f = FORMES[forme];
  return (
    <svg
      className={className === undefined ? "signe" : `signe ${className}`}
      viewBox={f.vue}
      width={taille}
      height={taille}
      aria-hidden="true"
      focusable="false"
    >
      <circle r="1" fill="none" stroke="currentColor" strokeWidth={f.trait} />
      <path className="signe-arc" d={f.arc} fill="none" stroke="currentColor" strokeWidth={f.trait} />
      <circle cx={-f.px} cy={f.py} r={f.point} fill="currentColor" />
      <circle cx={f.px} cy={f.py} r={f.point} fill="currentColor" />
    </svg>
  );
}
