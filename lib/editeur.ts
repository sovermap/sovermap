// Who publishes Sovermap (brief of chantier 3, F.1; decision C3-1 of the owner): a private individual, publishing as a
// non-professional, who chose to stay anonymous (LCEN, article 1-1, II), on the condition of having given his identity
// to the host (C.11). The options that published an identity (B and C of chantier 2) are gone: to bring one back, read
// lib/editeur.ts and the legal notices of the repository's first commit. Nothing personal is ever in the repository.

/** The host the law asks to name: in the anonymous case, its name and address (LCEN, article 1-1, II). */
export const HEBERGEUR = {
  nom: "Vercel Inc.",
  adresse: "440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis",
} as const;

/** The site's address for every message (routed by Cloudflare to the publisher's mailbox). */
export const CONTACT = "contact@sovermap.com";

/** The address for security reports (security.txt, SECURITY.md). */
export const CONTACT_SECURITE = "security@sovermap.com";
