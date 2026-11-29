// The site's security.txt (RFC 9116; brief of chantier 3, C.8), written at build time. It holds no data, so it answers
// behind a closed door too (lib/porte.ts). Its Expires date is the build's date plus 360 days: the monthly check
// deploys at least once a month (E.7), so the date is never passed. Pure, with no import: the route, probe:prod and the
// tests share it. No `@/` alias here: scripts read this file too.

/** The address that receives security reports (routed by Cloudflare to the publisher's mailbox). */
export const CONTACT_SECURITE = "security@sovermap.com";

/** The file's own canonical address (RFC 9116, § 2.5.2). */
export const CANONIQUE_SECURITY_TXT = "https://sovermap.com/.well-known/security.txt";

/** The security policy: SECURITY.md of the public repository. */
export const POLITIQUE_SECURITE = "https://github.com/sovermap/sovermap/blob/main/SECURITY.md";

/** Days between the build and the Expires date (RFC 9116 advises less than a year). */
export const DUREE_SECURITY_TXT_JOURS = 360;

/** The content of security.txt for a build made at `maintenant`. */
export function securityTxt(maintenant: Date): string {
  const expire = new Date(maintenant.getTime() + DUREE_SECURITY_TXT_JOURS * 86_400_000);
  return [
    `Contact: mailto:${CONTACT_SECURITE}`,
    // RFC 9116, § 2.5.5: an Internet date and time (RFC 3339), here in UTC to the second.
    `Expires: ${expire.toISOString().replace(/\.\d{3}Z$/, "Z")}`,
    "Preferred-Languages: fr, en",
    `Canonical: ${CANONIQUE_SECURITY_TXT}`,
    `Policy: ${POLITIQUE_SECURITE}`,
    "",
  ].join("\n");
}
