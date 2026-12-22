import { formesDuLogo, LOGO_FIDELE, LOGO_PETIT } from "@/lib/design/logo";

/** The two drawings of the logo (lib/design/logo.ts): the faithful one, and the tab icon's, thicker, for small sizes. */
const FORMES = { fidele: formesDuLogo(LOGO_FIDELE), petit: formesDuLogo(LOGO_PETIT) } as const;

export type FormeDuLogo = keyof typeof FORMES;

/** From this size (px) the faithful drawing; below it the tab icon's, thicker, whose points still show (DESIGN.md §5). */
export const TAILLE_DU_DESSIN_FIDELE = 40;

/**
 * The logo, drawn in the page (no request, no image file): one colour, the one of the text around it (currentColor),
 * a square of fixed size so that nothing moves when the page loads. Decorative: the title or the link that goes with it
 * carries the name, so a screen reader never reads it twice. With `fil`, the arc takes the accent (DESIGN.md: the
 * accent means « outside the European Union »): the page speaks of a thread that leaves the Union, and says so in words
 * next to it. The drawing follows the size: the tab icon's under 40 px, the faithful one from 40 px, unless `forme` says.
 */
export function Logo({
  taille,
  forme = taille < TAILLE_DU_DESSIN_FIDELE ? "petit" : "fidele",
  className,
  fil,
}: {
  taille: number;
  forme?: FormeDuLogo;
  className?: string;
  fil?: "hors-ue" | undefined;
}) {
  const f = FORMES[forme];
  return (
    <svg
      className={className === undefined ? "signe" : `signe ${className}`}
      viewBox={f.vue}
      width={taille}
      height={taille}
      data-fil={fil}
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

/**
 * The landmark beside the title of every page: the logo at the height of the title's first line, the arc in the accent
 * when the page speaks of a thread outside the European Union. Always the tab icon's drawing: the landmark is 26 to 42 px
 * wide (0.8 em of the title), and keeps the same weight at every width of the screen. Only components/coque/TitrePage.tsx
 * draws it: a page writes its title there, never the landmark by itself.
 */
export function MarqueDeTitre({ horsUE = false }: { horsUE?: boolean }) {
  return <Logo taille={34} forme="petit" className="signe-titre" fil={horsUE ? "hors-ue" : undefined} />;
}
