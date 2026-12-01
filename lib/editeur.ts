// Who publishes Sovermap (brief of chantier 3, F.1; decision C3-1, changed by the owner on 01/12/2026, point 05): a
// private individual, publishing as a non-professional, named on the legal notices only (lib/editeur-nom.ts), whose
// address and telephone stay private (LCEN, article 1-1, II): his full identity is held by the host (C.11, done).
// Nothing personal is ever in the repository.

/** The host the law asks to name when the publisher's address and telephone are not published (LCEN, art. 1-1, II). */
export const HEBERGEUR = {
  nom: "Vercel Inc.",
  adresse: "440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis",
} as const;

/** The site's address for every message (routed by Cloudflare to the publisher's mailbox). */
export const CONTACT = "contact@sovermap.com";

/** The address for security reports (security.txt, SECURITY.md). */
export const CONTACT_SECURITE = "security@sovermap.com";
