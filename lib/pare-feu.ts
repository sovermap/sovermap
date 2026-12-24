// The rules of Vercel's firewall that are not the training robots' one: the challenge of the stale Chromes, always on,
// and the emergency rule (b), ready and disabled until an emergency: (b) refuse everything but the waiting
// page and its files (lib/porte.ts), then, in an emergency, the whole site. A request the firewall refuses costs
// nothing; a 404 of the door does. With the training robots' rule (lib/robots-ia.ts),
// they are the three custom rules of the Hobby plan. Their copies are in docs/referencement.md (a test keeps them equal).
// Pure: no `@/` alias, scripts read this file too.
import { LISTE_BLANCHE } from "./porte";
import { AS_GOOGLE, MOTIF_ROBOTS_DE_GOOGLE } from "./robots-ia";

/** The waiting page's addresses: the root, then the white list of the closed door (each entry ends with $ or /). */
export const MOTIF_PAGE_D_ATTENTE = `^/$|^/(?:${LISTE_BLANCHE.join("|")})`;

/** A Windows, Mac or Linux desktop agent that claims a Chrome from 140 to 154, in the reduced form of Chrome's own agent. */
export const MOTIF_CHROME_PERIME = "(Windows NT|Macintosh|X11).*Chrome/(14[0-9]|15[0-4])\\.0\\.0\\.0";

/**
 * The record pages and the redirect of the comparison. Some record pages are prepared at the build and served by the CDN
 * (a company, a région, a département, the Radiographie of the domains that end in « .gouv.fr »: the challenge then saves
 * transfer, not a computation); the others (the other Radiographies, the communes, the groups of communes) are computed
 * on their first visit after a publication, as is the redirect of the comparison, whose pages (one per pair of
 * ministries) are prepared at the build.
 */
export const MOTIF_PAGES_A_LA_DEMANDE =
  "^/(en/)?((radiographie|communes|groupements|societes|regions|departements)/|ministeres/comparer/aller)";

/**
 * The challenge of the stale Chromes on those pages. A fleet claiming Chrome 140 to 154 asked about
 * 15,000 different pages in twelve hours (14/12/2026), each one computed for it alone. A challenge lets a person
 * through, with the technical cookie the privacy page names, and stops a program that does not run it. It replaces the
 * former emergency rule (a) in its slot: against a flood, Vercel's Attack Mode answers (docs/urgence.md, section 2).
 */
export const REGLE_DEFI_CHROME = {
  name: "Defi sur les fiches pour les Chrome perimes",
  description:
    "Quota : un Chrome 140 a 154 en forme reduite passe un defi sur les pages calculees a la premiere visite.",
  // Googlebot has a rare agent form with « X11 » and a Chrome version, which this pattern could catch: Google's robots never
  // meet a challenge. « Not (Google's agent AND Google's network) » is two groups: not Google's agent,
  // or not Google's network. A client that only copies the agent comes from another network and is challenged.
  conditionGroup: [
    {
      conditions: [
        { type: "path", op: "re", value: MOTIF_PAGES_A_LA_DEMANDE },
        { type: "user_agent", op: "re", value: MOTIF_CHROME_PERIME },
        { type: "user_agent", op: "re", value: MOTIF_ROBOTS_DE_GOOGLE, neg: true },
      ],
    },
    {
      conditions: [
        { type: "path", op: "re", value: MOTIF_PAGES_A_LA_DEMANDE },
        { type: "user_agent", op: "re", value: MOTIF_CHROME_PERIME },
        { type: "geo_as_number", op: "neq", value: AS_GOOGLE },
      ],
    },
  ],
  action: { mitigate: { action: "challenge" } },
} as const;

/** (b) Everything refused but the waiting page and its files: past 80 % of a limit of the team, or in a security emergency (docs/urgence.md). */
export const REGLE_URGENCE_PORTE = {
  name: "Urgence (b) : seulement la page d'attente",
  description: "E.7 et I.4 : tout est refuse sauf la page d'attente et ses fichiers ; desactivee hors urgence.",
  // Google's robots pass here too, by their agent AND their network: Google drops an indexed address that answers a 403,
  // and an agent is written by the client, while a network that Google runs also carries other clients (a script hosted
  // there). « Not (Google's agent AND Google's network) » is two groups. Known limit: the other engines
  // (Bing, Apple, DuckDuckGo, Yandex, Qwant) share their networks with other clients (Microsoft's, Amazon's), so they
  // wait out the hours of an emergency; Vercel's Attack Mode, which lets verified robots through, is the other answer
  // (docs/urgence.md, section 2). The widened form of docs/urgence.md, section 3.1 (every path refused), has no exception.
  conditionGroup: [
    {
      conditions: [
        { type: "path", op: "re", value: MOTIF_PAGE_D_ATTENTE, neg: true },
        { type: "user_agent", op: "re", value: MOTIF_ROBOTS_DE_GOOGLE, neg: true },
      ],
    },
    {
      conditions: [
        { type: "path", op: "re", value: MOTIF_PAGE_D_ATTENTE, neg: true },
        { type: "geo_as_number", op: "neq", value: AS_GOOGLE },
      ],
    },
  ],
  action: { mitigate: { action: "deny" } },
} as const;
