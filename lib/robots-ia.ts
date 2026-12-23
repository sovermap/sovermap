// The robots policy: the robots that collect pages to train AI models stay out of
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
 * The robots of the AI assistants, each token written as its company writes it: OpenAI
 * (https://developers.openai.com/api/docs/bots), Anthropic (support.claude.com, « Does Anthropic crawl data from the
 * web »), Perplexity (https://docs.perplexity.ai/guides/bots), all three read on 04/12/2026; Amazon, Meta and Mistral AI,
 * read on 29/11/2026; « Claude-Agent » (Anthropic) and « DuckAssistBot » (DuckDuckGo: it « is not used in any way to
 * train AI models »), read on 10/12/2026 (docs/referencement.md, « Les robots »). Two kinds:
 * - those that gather the site's pages for an assistant's search: they read what a search engine reads;
 * - those that read one page because a person has just asked for it: they read everything, as that person could.
 * Neither reads the legal notices.
 */
export const ROBOTS_RECHERCHE_IA: readonly string[] = [
  "OAI-SearchBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Amzn-SearchBot",
  "meta-webindexer",
  "MistralAI-Index",
];
export const ROBOTS_A_LA_DEMANDE: readonly string[] = [
  "ChatGPT-User",
  "Claude-User",
  "Claude-Agent",
  "Perplexity-User",
  "Amzn-User",
  "meta-externalfetcher",
  "MistralAI-User",
  "DuckAssistBot",
];
export const ROBOTS_ASSISTANTS: readonly string[] = [...ROBOTS_RECHERCHE_IA, ...ROBOTS_A_LA_DEMANDE];

/**
 * The robots that prepare the preview of a link a person has just shared (its title, its sentence, its picture): they
 * read that one page, and none for an index. Meta's is written as its page writes it
 * (https://developers.facebook.com/docs/sharing/webmasters/web-crawlers, read on 23/12/2026); the others, as their
 * requests name them: no page of their companies could be read that day. Slack's does not read robots.txt, its page says.
 */
export const ROBOTS_D_APERCU: readonly string[] = [
  "facebookexternalhit",
  "Twitterbot",
  "LinkedInBot",
  "Discordbot",
  "TelegramBot",
];

/**
 * The legal notices, in French and in English: no AI robot reads them (they carry the publisher's name,
 * and these robots do not all respect a « noindex »). Search engines are not concerned.
 */
export const CHEMINS_SANS_IA: readonly string[] = ["/mentions-legales", "/en/mentions-legales"];

/**
 * The internal addresses of the views and of the pages prepared at build (lib/vues.ts), in French and in English: each
 * answers a permanent redirect to the public address of its page, and no link leads to one. No robot reads them: they
 * would only be a second address for a page. Every group of robots.txt names them, the one of the other robots included
 * (a robot reads the group that names it, and only that one).
 */
export const CHEMINS_INTERNES: readonly string[] = ["/vues/", "/preparees/", "/en/vues/", "/en/preparees/"];

/**
 * The rules that aim at a key of the query, the first one or a later one, and at no key that only ends like it
 * (« landing_page » is not « page »); « * » is any run of characters, « ? » is itself (RFC 9309, § 2.2.3).
 */
const adressesAvecCle = (debut: string, cle: string): string[] => [`${debut}?${cle}=`, `${debut}?*&${cle}=`];

/**
 * The families of pages that no index holds and that a robot which gathers pages has no use for: the communes, the
 * groups of communes, the pairs of ministries, the days of the journal; then the views of a page that a key of its
 * address asks for (lib/vues.ts, VUES). Tens of thousands of pages on a few patterns, most of them computed when they are
 * asked for: a robot that reads them spends its visit, and the site's computing time, on pages it must then forget. All
 * are « noindex » since the first day, but for the Expert view of a radiography of the State, which names the simple view
 * as its canonical address. A page closed here is no longer read, so neither its « noindex » nor its canonical address
 * is: a family enters this list only when no index holds a page of it (docs/referencement.md, § 3).
 */
export const CHEMINS_HORS_PARCOURS: readonly string[] = [
  ...["/communes/", "/groupements/", "/ministeres/comparer/", "/journal/2"].flatMap((c) => [c, `/en${c}`]),
  ...["mode", "perimetre", "page"].flatMap((cle) => adressesAvecCle("/*", cle)),
];

/**
 * The radiographies, in French and in English; « /radiographie-de-sovermap » is another page. The training robots read
 * none of them.
 */
export const CHEMINS_SANS_ENTRAINEMENT: readonly string[] = ["/radiographie/", "/en/radiographie/"];

/**
 * What the robots that gather pages may read of the radiographies: those of the State's sites, the only ones ever offered
 * to an index. Those that end in « .gouv.fr » by a few patterns, which also hold for the address that a link carries with
 * a key of its own (« ?utm_source=… ») or a last slash; each of the others by its name, one line for both languages, for
 * its exact address only (the longest rule wins: RFC 9309, § 2.2.2). That line also holds for the page's internal
 * addresses (CHEMINS_INTERNES), which answer a redirect to it. `autres`: the State's domains of the day that do not end
 * in « .gouv.fr ».
 */
export const radiographiesPermises = (autres: readonly string[]): string[] => [
  ...CHEMINS_SANS_ENTRAINEMENT.flatMap((c) => ["$", "/$", "?"].map((fin) => `${c}*.gouv.fr${fin}`)),
  ...[...autres].sort().map((domaine) => `/*radiographie/${domaine}$`),
];

/** The Expert view of those that end in « .gouv.fr »: longer rules than the ones that let their query through. */
const VUES_EXPERT_DE_L_ETAT: readonly string[] = CHEMINS_SANS_ENTRAINEMENT.flatMap((c) =>
  adressesAvecCle(`${c}*.gouv.fr`, "mode"),
);

/**
 * The policy of robots.txt for the robots it names, group by group: the tokens of a group, and the paths its robots never
 * read. `etat`: the group reads the State's radiographies (radiographiesPermises), and no other.
 */
export const POLITIQUE_ROBOTS: readonly {
  jetons: readonly string[];
  chemins: readonly string[];
  etat?: true;
}[] = [
  {
    jetons: ROBOTS_ENTRAINEMENT.map((r) => r.jeton),
    chemins: [...CHEMINS_SANS_ENTRAINEMENT, ...CHEMINS_HORS_PARCOURS, ...CHEMINS_SANS_IA, ...CHEMINS_INTERNES],
  },
  {
    jetons: ROBOTS_RECHERCHE_IA,
    chemins: [
      ...CHEMINS_SANS_ENTRAINEMENT,
      ...VUES_EXPERT_DE_L_ETAT,
      ...CHEMINS_HORS_PARCOURS,
      ...CHEMINS_SANS_IA,
      ...CHEMINS_INTERNES,
    ],
    etat: true,
  },
  { jetons: [...ROBOTS_A_LA_DEMANDE, ...ROBOTS_D_APERCU], chemins: [...CHEMINS_SANS_IA, ...CHEMINS_INTERNES] },
];

/** Any other robot, the search engines first: the same as an assistant's search, and the legal notices, to read their « noindex ». */
export const CHEMINS_FERMES_A_TOUS: readonly string[] = [
  ...CHEMINS_SANS_ENTRAINEMENT,
  ...VUES_EXPERT_DE_L_ETAT,
  ...CHEMINS_HORS_PARCOURS,
  ...CHEMINS_INTERNES,
];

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
 * Google's own autonomous system (AS15169), where Googlebot, the Search Console's inspection tool and Google's other
 * search robots run. Google drops an indexed address that answers a 4xx other than 429, 403 included, so
 * a refusal or a challenge of its robots can take a page out of the index. Vercel's Hobby plan cannot tell a verified
 * robot from a client that only names it (its `bot_name` condition is for the Priority plan), and an agent name is
 * written by the client: a rule that spared a robot by its agent alone would spare any client that copies it. A network
 * is not written by the client, so a rule spares Google by its agent AND its network, or by its network alone.
 */
export const AS_GOOGLE = "15169";

/**
 * The agents of Google's search robots, as Google writes them (developers.google.com/crawling/docs/crawlers-fetchers, read
 * on 17/12/2026): « Googlebot » (smartphone, desktop, image, news, video), « Google-InspectionTool » (the Search Console's
 * live test) and « Storebot-Google ». « GoogleOther » is another robot, with no search result: it stays refused.
 */
export const MOTIF_ROBOTS_DE_GOOGLE = "Googlebot|Google-InspectionTool|Storebot-Google";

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
 * value (is-rsc-request.js), so « RSC: 0 » would render the page in full. An empty pair (« ?& »),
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
 * (« meta-webindexer », « meta-externalfetcher »). The robots.txt file stays
 * readable for all. What the quota measured was the same network under the ordinary names of browsers.
 */
export const MOTIF_EXCEPTIONS_META =
  "facebookexternalhit|Facebot|meta-externalhit|WhatsApp|meta-webindexer|meta-externalfetcher";

/**
 * The greedy crawlers that the quota rule refuses on every address (12/12/2026: the active CPU of Vercel's Hobby plan
 * was over half of its limit, and these crawlers, some under the ordinary names of browsers, asked for pages that no
 * cache held; each page asked once was then a page rendered in full). A decision to lift when the usage stays under
 * half of the limit for seven days (docs/urgence.md, section 2); it does not change what a visitor sees. Never a
 * refusal of a browser's version: the one of the stale Chromes (13/12/2026) also refused real people, and became a
 * challenge on the pages still computed on their first visit (14/12/2026, lib/pare-feu.ts).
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
 * quota. Any group refuses the request, which then costs nothing. Vercel's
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
 * list ask them, and expect the firewall's refusal, 403 with « x-vercel-mitigated: deny ».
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
 * probe:prod and the browser script ask them in both states of the door: never the firewall's refusal (behind an open
 * door, nothing else would see a rule that refuses them).
 */
export const PASSAGES_DU_PARE_FEU: readonly DemandePareFeu[] = [
  { chemin: "/?_rsc=sonde", entetes: { RSC: "1" } },
  { chemin: "/", methode: "HEAD" },
];
