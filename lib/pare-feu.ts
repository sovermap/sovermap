// The two emergency rules of Vercel's firewall (brief of chantier 3, E.7 and I.4), ready and disabled until an
// emergency: (a) refuse every robot that says it is one on the radiographies; (b) refuse everything but the waiting
// page and its files (lib/porte.ts), then, in the case I.4 names, the whole site. A request the firewall refuses costs
// nothing (decision 1 of the owner's advisor); a 404 of the door does. With the training robots' rule (lib/robots-ia.ts),
// they are the three custom rules of the Hobby plan. Their copies are in docs/referencement.md (a test keeps them equal).
// Pure: no `@/` alias, scripts read this file too.
import { LISTE_BLANCHE } from "./porte";
import { CHEMINS_SANS_ENTRAINEMENT } from "./robots-ia";

/** A user agent that says it is a robot (Vercel's operators ignore letter case). */
export const MOTIF_ROBOTS_DECLARES = "bot|crawl|spider|slurp|fetcher|scraper|archiver";

/** The waiting page's addresses: the root, then the white list of the closed door (each entry ends with $ or /). */
export const MOTIF_PAGE_D_ATTENTE = `^/$|^/(?:${LISTE_BLANCHE.join("|")})`;

/**
 * (a) The declared robots kept out of the radiographies: past half of Sovermap's monthly target (I.4), read as a pace
 * (half of it before the 15th, or the whole of it at any time: plan.md § 11), never as a fixed line the expected month
 * would cross around the 20th.
 */
export const REGLE_URGENCE_ROBOTS = {
  name: "Urgence (a) : robots hors des radiographies",
  description: "E.7 : tous les robots declares refuses sur les radiographies ; desactivee hors urgence.",
  conditionGroup: CHEMINS_SANS_ENTRAINEMENT.map((chemin) => ({
    conditions: [
      { type: "path", op: "pre", value: chemin },
      { type: "user_agent", op: "re", value: MOTIF_ROBOTS_DECLARES },
    ],
  })),
  action: { mitigate: { action: "deny" } },
} as const;

/** (b) Everything refused but the waiting page and its files: past 80 % of a limit of the team, or I.4. */
export const REGLE_URGENCE_PORTE = {
  name: "Urgence (b) : seulement la page d'attente",
  description: "E.7 et I.4 : tout est refuse sauf la page d'attente et ses fichiers ; desactivee hors urgence.",
  conditionGroup: [{ conditions: [{ type: "path", op: "re", value: MOTIF_PAGE_D_ATTENTE, neg: true }] }],
  action: { mitigate: { action: "deny" } },
} as const;
