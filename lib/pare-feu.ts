// The rules of Vercel's firewall that are not the training robots' one: the challenge of the stale Chromes, always on,
// and the emergency rule (b) (brief of chantier 3, E.7 and I.4), ready and disabled until an emergency: (b) refuse everything but the waiting
// page and its files (lib/porte.ts), then, in the case I.4 names, the whole site. A request the firewall refuses costs
// nothing (decision 1 of the owner's advisor); a 404 of the door does. With the training robots' rule (lib/robots-ia.ts),
// they are the three custom rules of the Hobby plan. Their copies are in docs/referencement.md (a test keeps them equal).
// Pure: no `@/` alias, scripts read this file too.
import { LISTE_BLANCHE } from "./porte";
import { CONDITION_SANS_MOTEURS } from "./robots-ia";

/** The waiting page's addresses: the root, then the white list of the closed door (each entry ends with $ or /). */
export const MOTIF_PAGE_D_ATTENTE = `^/$|^/(?:${LISTE_BLANCHE.join("|")})`;

/** A Windows, Mac or Linux desktop agent that claims a Chrome from 140 to 154, in the reduced form of Chrome's own agent. */
export const MOTIF_CHROME_PERIME = "(Windows NT|Macintosh|X11).*Chrome/(14[0-9]|15[0-4])\\.0\\.0\\.0";

/** The pages not prepared at the build: each one is computed on its first visit after a publication. */
export const MOTIF_PAGES_A_LA_DEMANDE =
  "^/(en/)?((radiographie|communes|groupements|societes|regions|departements)/|ministeres/comparer)";

/**
 * The challenge of the stale Chromes on those pages (chantier 7, B.1). A fleet claiming Chrome 140 to 154 asked about
 * 15,000 different pages in twelve hours (14/12/2026), each one computed for it alone. A challenge lets a person
 * through, with the technical cookie the privacy page names, and stops a program that does not run it. It replaces the
 * former emergency rule (a) in its slot: against a flood, Vercel's Attack Mode answers (docs/urgence.md, section 2).
 */
export const REGLE_DEFI_CHROME = {
  name: "Defi sur les fiches pour les Chrome perimes",
  description:
    "Quota : un Chrome 140 a 154 en forme reduite passe un defi sur les pages calculees a la premiere visite.",
  conditionGroup: [
    {
      conditions: [
        { type: "path", op: "re", value: MOTIF_PAGES_A_LA_DEMANDE },
        { type: "user_agent", op: "re", value: MOTIF_CHROME_PERIME },
        // Googlebot has a rare agent form with « X11 » and a Chrome version: it never meets a challenge (chantier 8, B.2).
        CONDITION_SANS_MOTEURS,
      ],
    },
  ],
  action: { mitigate: { action: "challenge" } },
} as const;

/** (b) Everything refused but the waiting page and its files: past 80 % of a limit of the team, or I.4. */
export const REGLE_URGENCE_PORTE = {
  name: "Urgence (b) : seulement la page d'attente",
  description: "E.7 et I.4 : tout est refuse sauf la page d'attente et ses fichiers ; desactivee hors urgence.",
  // The search engines' robots pass here too: a refusal of days would take pages out of the index (chantier 8, B.2).
  conditionGroup: [
    { conditions: [{ type: "path", op: "re", value: MOTIF_PAGE_D_ATTENTE, neg: true }, CONDITION_SANS_MOTEURS] },
  ],
  action: { mitigate: { action: "deny" } },
} as const;
