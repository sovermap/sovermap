import type { Langue } from "@/lib/i18n/langue";

/**
 * The flag of a language's country, drawn inline (chantier 8, E.1, point 3): Windows does not draw the flag emoji, and an
 * image would be one more file. France for the French, the United Kingdom for the English, both in a box of the height of
 * the text next to them, a hairline round them so the white of each stays read on the page's grey. Decorative: the
 * language's name is said in words beside it. The colours are tokens (app/globals.css), kept in forced colours.
 */
export function Drapeau({ langue }: { langue: Langue }) {
  return langue === "fr" ? (
    <svg className="drapeau" viewBox="0 0 3 2" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect width="1" height="2" fill="var(--color-drapeau-bleu-fr)" />
      <rect x="1" width="1" height="2" fill="var(--color-drapeau-blanc)" />
      <rect x="2" width="1" height="2" fill="var(--color-drapeau-rouge-fr)" />
    </svg>
  ) : (
    <svg className="drapeau" viewBox="0 0 60 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect width="60" height="40" fill="var(--color-drapeau-bleu-uk)" />
      <path d="M0 0 60 40M60 0 0 40" stroke="var(--color-drapeau-blanc)" strokeWidth="8" />
      <path d="M0 0 60 40M60 0 0 40" stroke="var(--color-drapeau-rouge-uk)" strokeWidth="3" />
      <path d="M30 0V40M0 20H60" stroke="var(--color-drapeau-blanc)" strokeWidth="13" />
      <path d="M30 0V40M0 20H60" stroke="var(--color-drapeau-rouge-uk)" strokeWidth="8" />
    </svg>
  );
}
