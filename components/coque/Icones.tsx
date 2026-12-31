import type { ReactNode } from "react";

/**
 * The signs of the header, of its menu and of a file to download, drawn for the site in one stroke (1.5 px, square ends,
 * the colour of the text around them): never an icon set, never a letter or a plus standing for a picture. Decorative: the
 * word of the button that holds them is what is read.
 */
function Dessin({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icone"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** The menu: three bars. */
export const IconeMenu = () => (
  <Dessin>
    <path d="M3 6h18M3 12h18M3 18h18" />
  </Dessin>
);

/** Close: a cross. */
export const IconeFermer = () => (
  <Dessin>
    <path d="M5 5l14 14M19 5L5 19" />
  </Dessin>
);

/** The search: a lens and its handle. */
export const IconeRecherche = () => (
  <Dessin>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L21 21" />
  </Dessin>
);

/** A file to download: an arrow down to a line. */
export const IconeTelecharger = () => (
  <Dessin>
    <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
  </Dessin>
);
