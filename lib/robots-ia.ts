// The robots policy (brief of chantier 3, C3-2 and E.4): the robots that collect pages to train AI models stay out of
// the radiographies; search engines, and the assistants that read a page because a person asked, stay welcome. Each
// entry comes from its company's own page, read on 29/11/2026 and read again on 11/12/2026 (docs/referencement.md, « Les robots »). Pure, with no
// import: robots.txt (app/robots.ts), the firewall rule of Vercel (its copy in docs/referencement.md) and the tests
// share it. No `@/` alias here: scripts read this file too.

/** A robot that collects pages to train AI models. */
export type RobotEntrainement = {
  /** Its token in robots.txt, written exactly as its company writes it. */
  jeton: string;
  /** A user agent seen in requests (the firewall rule refuses it); false for a token of robots.txt only. */
  agent: boolean;
};

export const ROBOTS_ENTRAINEMENT: readonly RobotEntrainement[] = [
  { jeton: "GPTBot", agent: true },
  { jeton: "ClaudeBot", agent: true },
  { jeton: "CCBot", agent: true },
  { jeton: "Bytespider", agent: true },
  { jeton: "meta-externalagent", agent: true },
  { jeton: "Amazonbot", agent: true },
  { jeton: "AI2Bot", agent: true },
  { jeton: "MistralAI-Training", agent: true },
  // ElevenLabs: « ElevenlabsCrawler » collects web content that may train its generative models (its page
  // https://elevenlabs.io/docs/bots, read on 12/12/2026); « ElevenlabsBot », which fetches the pages a customer adds to
  // an agent's knowledge base, is another robot and stays welcome.
  { jeton: "ElevenlabsCrawler", agent: true },
  // Tokens of robots.txt only: these companies read them to decide what their search robots may give to training.
  { jeton: "Google-Extended", agent: false },
  { jeton: "Applebot-Extended", agent: false },
];

/**
 * The robots of the AI assistants: they index for an assistant's search or read a page because a person asked
 * (« OAI-SearchBot », « ChatGPT-User »…). Welcome everywhere but on the legal notices (G.4 of chantier 4). Each token
 * is written as its company writes it: OpenAI (https://developers.openai.com/api/docs/bots), Anthropic (support.claude.com,
 * « Does Anthropic crawl data from the web »), Perplexity (https://docs.perplexity.ai/guides/bots), all three read on
 * 04/12/2026; Amazon, Meta and Mistral AI, read on 29/11/2026; « Claude-Agent » (Anthropic) and « DuckAssistBot »
 * (DuckDuckGo: it « is not used in any way to train AI models »), read on 10/12/2026 (docs/referencement.md, « Les robots »).
 */
export const ROBOTS_ASSISTANTS: readonly string[] = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Agent",
  "PerplexityBot",
  "Perplexity-User",
  "Amzn-SearchBot",
  "Amzn-User",
  "meta-webindexer",
  "meta-externalfetcher",
  "MistralAI-User",
  "MistralAI-Index",
  "DuckAssistBot",
];

/**
 * The legal notices, in French and in English: no AI robot reads them (the owner's decision, G.4 of chantier 4: they
 * carry his name, and these robots do not all respect a « noindex »). Search engines are not concerned.
 */
export const CHEMINS_SANS_IA: readonly string[] = ["/mentions-legales", "/en/mentions-legales"];

/** The policy of robots.txt, group by group: the tokens of a group, and the paths its robots never read. */
export const POLITIQUE_ROBOTS: readonly { jetons: readonly string[]; chemins: readonly string[] }[] = [
  {
    jetons: ROBOTS_ENTRAINEMENT.map((r) => r.jeton),
    chemins: ["/radiographie/", "/en/radiographie/", ...CHEMINS_SANS_IA],
  },
  { jetons: ROBOTS_ASSISTANTS, chemins: CHEMINS_SANS_IA },
];

/**
 * The pages training robots never read: the radiographies, in French and in English (plan K);
 * « /radiographie-de-sovermap » is another page.
 */
export const CHEMINS_SANS_ENTRAINEMENT: readonly string[] = ["/radiographie/", "/en/radiographie/"];

/**
 * The pattern of the training robots' user agents, each token bounded (neither a letter, a digit nor a hyphen on either
 * side): « ClaudeBot » never catches « Claude-User » or « Claude-SearchBot ». Without regard to letter case, like
 * robots.txt (RFC 9309, § 2.2.1).
 */
export const MOTIF_AGENTS_ENTRAINEMENT = `(?:^|[^A-Za-z0-9-])(?:${ROBOTS_ENTRAINEMENT.filter((r) => r.agent)
  .map((r) => r.jeton.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|")})(?:$|[^A-Za-z0-9-])`;

const AGENTS_ENTRAINEMENT = new RegExp(MOTIF_AGENTS_ENTRAINEMENT, "i");

/**
 * The search engines' own robots (chantier 8, B.2): no rule of Vercel's firewall refuses or challenges them. Google drops
 * an indexed address that answers a 4xx other than 429, 403 included, so a refusal or a challenge, even of the one
 * robot's rare agent form, can take a page out of the index. Each token is the one the engine's own page gives (Google:
 * developers.google.com/crawling/docs/crawlers-fetchers, Apple: support.apple.com/119829, DuckDuckGo, Yandex and Bing:
 * their webmaster pages, all read on 17/12/2026; « Applebot/ » keeps « Applebot-Extended », a token of robots.txt only,
 * out). The Hobby plan cannot tell a verified robot from a client that only names it (Vercel's `bot_name` is for the
 * Priority plan), so a rule that could catch one of these agents leaves them out by this pattern, and a rule that could not
 * (a method, a query key, a network) stays as it is: a name must never open a door that guards the quota
 * (tests/pare-feu-moteurs.test.ts reads every group against real requests of each engine).
 */
export const MOTIF_MOTEURS_DE_RECHERCHE =
  "Googlebot|Google-InspectionTool|Storebot-Google|bingbot|BingPreview|msnbot|Applebot/|DuckDuckBot|Qwantify|YandexBot";

/** The condition that leaves those robots out of a group. */
export const CONDITION_SANS_MOTEURS = {
  type: "user_agent",
  op: "re",
  value: MOTIF_MOTEURS_DE_RECHERCHE,
  neg: true,
} as const;

/** Whether a request's user agent is a training robot (what the firewall rule refuses on the radiographies). */
export function agentEntrainement(agent: string): boolean {
  return AGENTS_ENTRAINEMENT.test(agent);
}

/** Whether the firewall rule refuses a request: a training robot, on an address of CHEMINS_SANS_ENTRAINEMENT. */
export function refuseeParLePareFeu(chemin: string, agent: string): boolean {
  return CHEMINS_SANS_ENTRAINEMENT.some((c) => chemin.startsWith(c)) && agentEntrainement(agent);
}

/**
 * The named keys that Next.js takes away before a page or a route reads the query (specs/001-sovermap/pieges-connus.md,
 * 92): each new value would be a new entry of the CDN, the page rendered in full, and only the firewall sees them
 * (measured on the open preview of 30/11/2026, tasks.md I.0 bis). « _rsc » is refused unless it comes with the header
 * « RSC: 1 » that Next.js's own navigations send with it: Next.js 16.4.6 renders a request as RSC only for that exact
 * value (is-rsc-request.js), so « RSC: 0 » would render the page in full (the review of PR 10). An empty pair (« ?& »),
 * the prefixed keys (« nxtP… », « nxtI… ») and a made-up « _rsc » with « RSC: 1 » have no name or value to aim at:
 * they stay, said in plan.md (M4 bis), with the emergency rule (b) for an answer.
 */
export const GROUPES_ADRESSES_NETTOYEES = [
  { conditions: [{ type: "query", key: "__proto__", op: "ex" }] },
  { conditions: [{ type: "query", key: "nextInternalLocale", op: "ex" }] },
  {
    conditions: [
      { type: "query", key: "_rsc", op: "ex" },
      { type: "header", key: "rsc", op: "nex" },
    ],
  },
  {
    conditions: [
      { type: "query", key: "_rsc", op: "ex" },
      { type: "header", key: "rsc", op: "neq", value: "1" },
    ],
  },
] as const;

/**
 * The methods that the site never receives: it has no route that writes, no Server Action, no form sent by POST and no
 * report address (a test reads all the code that Git follows for them). Vercel's CDN keeps the answers to GET and HEAD
 * only (vercel.com/docs/caching/cdn-cache, updated on 14/09/2026, read on 30/11/2026): any other method would render
 * the page in full each time, and reach Next.js's handling of Server Actions (the simulated attack of 30/11/2026, on a
 * local build: POST, PUT and DELETE answered 200 with the page). Every method but GET and HEAD is refused, OPTIONS
 * included: the site asks nothing of another origin, and no other origin needs to ask it.
 */
export const GROUPES_METHODES = [
  {
    conditions: [
      { type: "method", op: "neq", value: "GET" },
      { type: "method", op: "neq", value: "HEAD" },
    ],
  },
] as const;

/** Meta's autonomous system (AS32934): the network that the quota rule refuses, but for the link previews below. */
export const AS_META = "32934";

/**
 * The only requests of Meta's network that the quota rule lets through: the previews of a link that a person shared
 * (« facebookexternalhit », « Facebot », « meta-externalhit », WhatsApp) and the two assistants that robots.txt welcomes
 * (« meta-webindexer », « meta-externalfetcher »: the owner's decision of 04/12/2026, kept). The robots.txt file stays
 * readable for all. What the quota measured was the same network under the ordinary names of browsers.
 */
export const MOTIF_EXCEPTIONS_META =
  "facebookexternalhit|Facebot|meta-externalhit|WhatsApp|meta-webindexer|meta-externalfetcher";

/**
 * The greedy crawlers that the quota rule refuses on every address (chantier 6, 12/12/2026: the team's active CPU of
 * Vercel's Hobby plan stood at 81 % of its 4 hours; read in the project's firewall traffic, the past day's 39,900
 * requests held 20,300 from Meta's network, with the ordinary names of browsers and almost none served from the CDN's
 * cache, and 6,400 from « ElevenlabsCrawler »; each page asked once was then a page rendered in full). A decision to
 * lift when the usage stays under half of the limit for seven days (docs/urgence.md, section 2); it does not change
 * what a visitor sees. Never a refusal of a browser's version: the one of the stale Chromes (13/12/2026) also refused
 * real people, and became a challenge on the pages still computed on their first visit (14/12/2026, lib/pare-feu.ts).
 */
export const GROUPES_ROBOTS_GOURMANDS = [
  {
    conditions: [
      { type: "geo_as_number", op: "eq", value: AS_META },
      { type: "path", op: "neq", value: "/robots.txt" },
      { type: "user_agent", op: "re", value: MOTIF_EXCEPTIONS_META, neg: true },
    ],
  },
  { conditions: [{ type: "user_agent", op: "sub", value: "ElevenlabsCrawler" }] },
  // Majestic's link-counting crawler: 251 requests an hour, each a page rendered in full, once Meta's network was
  // refused (read in the firewall traffic on 12/12/2026); it brings no visitor and no search ranking.
  { conditions: [{ type: "user_agent", op: "sub", value: "MJ12bot" }] },
  // Google's generic crawler, for its teams' research and one-off crawls (it is not Googlebot: it feeds no search result,
  // and its page says it relieves Googlebot's load): 208 requests an hour, read in the firewall traffic on 12/12/2026.
  { conditions: [{ type: "user_agent", op: "sub", value: "GoogleOther" }] },
] as const;

/**
 * The permanent custom rule of Vercel's firewall (`vercel firewall rules update --data`, then `vercel firewall
 * publish`): one group per path, each a path that starts with it AND a training robot's user agent; then the groups of
 * the addresses that Next.js cleans, of the methods that the CDN does not keep, and of the greedy crawlers of the
 * quota. Any group refuses the request, which then costs nothing (decision 1 of the owner's advisor). Vercel's
 * operators ignore letter case; its description holds 256 characters at most. Its copy is in docs/referencement.md (a
 * test keeps the two equal).
 */
export const REGLE_PARE_FEU_ENTRAINEMENT = {
  name: "Robots d'entrainement et adresses nettoyees",
  description:
    "C3-2 : robots d'entrainement des IA hors radiographies ; I.0 bis : refus des cles que Next.js retire (__proto__, nextInternalLocale, _rsc sans RSC: 1) et des methodes autres que GET et HEAD ; quota : Meta, ElevenLabs, MJ12bot, GoogleOther.",
  conditionGroup: [
    ...CHEMINS_SANS_ENTRAINEMENT.map((chemin) => ({
      conditions: [
        { type: "path", op: "pre", value: chemin },
        { type: "user_agent", op: "re", value: MOTIF_AGENTS_ENTRAINEMENT },
      ],
    })),
    ...GROUPES_ADRESSES_NETTOYEES,
    ...GROUPES_METHODES,
    ...GROUPES_ROBOTS_GOURMANDS,
  ],
  action: { mitigate: { action: "deny" } },
} as const;

/** A request that probe:prod and the browser script of the door's list send to the firewall. With no `methode`, a GET. */
export type DemandePareFeu = {
  readonly chemin: string;
  readonly entetes?: Readonly<Record<string, string>>;
  readonly methode?: string;
};

/**
 * One request of each form that the permanent rule refuses for its query or its method (GROUPES_ADRESSES_NETTOYEES,
 * GROUPES_METHODES; a test reads it against the groups themselves): probe:prod and the browser script of the door's
 * list ask them, and expect the firewall's refusal, 403 with « x-vercel-mitigated: deny » (the review of PR 11).
 */
export const REFUS_DU_PARE_FEU: readonly DemandePareFeu[] = [
  { chemin: "/?__proto__=sonde" },
  { chemin: "/?nextInternalLocale=sonde" },
  { chemin: "/?_rsc=sonde" },
  { chemin: "/?_rsc=sonde", entetes: { RSC: "0" } },
  // The same keys encoded: the firewall decodes a key before it compares it (measured at the rule's publication,
  // 30/11/2026); a change there would reopen the door to new entries of the CDN.
  { chemin: "/?%5F%5Fproto%5F%5F=sonde" },
  { chemin: "/?nextInternal%4Cocale=sonde" },
  { chemin: "/?%5Frsc=sonde" },
  // A method that the CDN does not keep: a POST, and the OPTIONS of another origin's preflight.
  { chemin: "/", methode: "POST" },
  { chemin: "/", methode: "OPTIONS" },
];

/**
 * The request that probe:prod alone sends, for a refusal that depends on the user agent, which a browser cannot set (the
 * browser script of the door's list does not ask it): the greedy crawler of the quota (GROUPES_ROBOTS_GOURMANDS).
 */
export const REFUS_DU_PARE_FEU_PAR_AGENT: readonly DemandePareFeu[] = [
  {
    chemin: "/",
    entetes: { "user-agent": "Mozilla/5.0 (compatible; ElevenlabsCrawler/1.0; +https://elevenlabs.io/docs/bots)" },
  },
];

/**
 * The site's own requests that the rule must let through, whatever the door: a navigation of Next.js (« _rsc » with
 * « RSC: 1 ») and a HEAD, which Next.js 16.4 sends to check the connection (next/dist/client/components/offline.js).
 * probe:prod and the browser script ask them in both states of the door: never the firewall's refusal (the fresh review
 * of PR 13: behind an open door, nothing else would see a rule that refuses them).
 */
export const PASSAGES_DU_PARE_FEU: readonly DemandePareFeu[] = [
  { chemin: "/?_rsc=sonde", entetes: { RSC: "1" } },
  { chemin: "/", methode: "HEAD" },
];
