import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../app/robots";
import {
  agentEntrainement,
  AS_META,
  CHEMINS_SANS_ENTRAINEMENT,
  CHEMINS_SANS_IA,
  GROUPES_ADRESSES_NETTOYEES,
  GROUPES_METHODES,
  GROUPES_ROBOTS_GOURMANDS,
  MOTIF_AGENTS_ENTRAINEMENT,
  PASSAGES_DU_PARE_FEU,
  REFUS_DU_PARE_FEU,
  REFUS_DU_PARE_FEU_PAR_AGENT,
  REGLE_PARE_FEU_ENTRAINEMENT,
  refuseeParLePareFeu,
  ROBOTS_ASSISTANTS,
  ROBOTS_ENTRAINEMENT,
} from "../lib/robots-ia";

// The robots policy (C3-2, E.4): the robots that train AI models are kept out of the radiographies, by robots.txt and
// by one rule of Vercel's firewall; no search engine and no assistant that reads a page for a person is ever refused.
// The user agents below are those the companies publish (their pages, read on 29/11/2026). Their contact addresses are
// assembled at run time: scan:prive refuses any e-mail address written in a file (.claude/rules/tests.md).
const A = "@";
const ENTRAINEMENT = [
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.3; +https://openai.com/gptbot)",
  `Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot${A}anthropic.com)`,
  "CCBot/2.0 (https://commoncrawl.org/faq/)",
  `Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback${A}bytedance.com)`,
  "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot) Chrome/119.0.6045.214 Safari/537.36",
  "Mozilla/5.0 (compatible) AI2Bot (+https://www.allenai.org/crawler)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; MistralAI-Training/1.0; +https://docs.mistral.ai/robots)",
  "Mozilla/5.0 (compatible; ElevenlabsCrawler/1.0; +https://elevenlabs.io/docs/bots)",
];

const PERMIS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  `Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot${A}anthropic.com)`,
  `Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User${A}anthropic.com)`,
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-Agent/1.0; +https://www.anthropic.com)",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Amzn-SearchBot/0.1) Chrome/119.0.6045.214 Safari/537.36",
  "meta-externalfetcher/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; MistralAI-User/1.0; +https://docs.mistral.ai/robots)",
  "ElevenlabsBot/1.0",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0",
  "Mozilla/5.0 (Linux; Android 16; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
];

/** A condition of a group of Vercel's firewall, on the query or a header (by its key), or on the method. */
type Condition = { type: string; key?: string; op: string; value?: string };

/**
 * Whether groups of conditions refuse a request, read as Vercel's firewall reads them: every condition of a group, any
 * group; its operators ignore letter case, and so do header names. « eq » and « neq » are read as false on an absent
 * value, so that the group « nex » must cover an absent header, whatever Vercel does then.
 */
function refuseeParLesGroupes(
  groupes: readonly { conditions: readonly Condition[] }[],
  requete: string,
  entetes: Record<string, string>,
  methode = "GET",
): boolean {
  const cles = new URLSearchParams(requete);
  const lus = new Headers(entetes);
  const lue = (c: Condition): string | null => {
    if (c.type === "method") return methode;
    if (c.key === undefined || (c.type !== "query" && c.type !== "header")) throw new Error(`type inconnu : ${c.type}`);
    return c.type === "query" ? cles.get(c.key) : lus.get(c.key);
  };
  const vraie = (c: Condition): boolean => {
    const valeur = lue(c);
    const egale = valeur !== null && valeur.toLowerCase() === (c.value ?? "").toLowerCase();
    if (c.op === "ex") return valeur !== null;
    if (c.op === "nex") return valeur === null;
    if (c.op === "eq") return egale;
    if (c.op === "neq") return valeur !== null && !egale;
    throw new Error(`opérateur inconnu : ${c.op}`);
  };
  return groupes.some((groupe) => groupe.conditions.every(vraie));
}

/** A condition of the quota groups: on the autonomous system, the path or the user agent. */
type ConditionQuota = { readonly type: string; readonly op: string; readonly value?: string; readonly neg?: boolean };

/**
 * Whether the quota groups of the rule refuse a request, read as Vercel's firewall reads them: every condition of a
 * group, any group; « neg » turns a condition over; its operators ignore letter case.
 */
function refuseeParLeQuota(asn: string, chemin: string, agent: string): boolean {
  const lue = (type: string): string => {
    if (type === "geo_as_number") return asn;
    if (type === "path") return chemin;
    if (type === "user_agent") return agent;
    throw new Error(`type inconnu : ${type}`);
  };
  const vraie = (c: ConditionQuota): boolean => {
    const valeur = lue(c.type);
    const attendue = c.value ?? "";
    let ok: boolean;
    if (c.op === "eq") ok = valeur.toLowerCase() === attendue.toLowerCase();
    else if (c.op === "neq") ok = valeur.toLowerCase() !== attendue.toLowerCase();
    else if (c.op === "sub") ok = valeur.toLowerCase().includes(attendue.toLowerCase());
    else if (c.op === "re") ok = new RegExp(attendue, "i").test(valeur);
    else throw new Error(`opérateur inconnu : ${c.op}`);
    return c.neg === true ? !ok : ok;
  };
  return GROUPES_ROBOTS_GOURMANDS.some((groupe) => (groupe.conditions as readonly ConditionQuota[]).every(vraie));
}

describe("the training robots (lib/robots-ia.ts)", () => {
  it("names each robot once, by the token its company publishes", () => {
    const jetons = ROBOTS_ENTRAINEMENT.map((r) => r.jeton.toLowerCase());
    expect(new Set(jetons).size).toBe(jetons.length);
    // RFC 9309 (§ 2.2.1) allows letters, « - » and « _ » only. AI2Bot is the token Ai2 publishes itself: a strict reader
    // cuts it at its digit, and the firewall rule refuses that robot anyway.
    for (const { jeton } of ROBOTS_ENTRAINEMENT) {
      expect(jeton).toMatch(jeton === "AI2Bot" ? /^[A-Za-z0-9-]+$/ : /^[A-Za-z_-]+$/);
    }
    // Tokens of robots.txt only never reach the firewall rule: no request carries them.
    expect(MOTIF_AGENTS_ENTRAINEMENT).not.toContain("Extended");
  });

  it("are the rows of the list in docs/referencement.md, in the same order", () => {
    const doc = readFileSync("docs/referencement.md", "utf8");
    const section = doc.slice(doc.indexOf("## 6. Les robots"), doc.indexOf("## 7. "));
    const lignes = [...section.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]);
    expect(lignes).toEqual(ROBOTS_ENTRAINEMENT.map((r) => r.jeton));
  });

  it("recognizes every training robot, and nothing else", () => {
    for (const agent of ENTRAINEMENT) expect(agentEntrainement(agent), agent).toBe(true);
    for (const agent of PERMIS) expect(agentEntrainement(agent), agent).toBe(false);
  });

  it("keeps the firewall rule's copy in docs/referencement.md equal to the code's", () => {
    const doc = readFileSync("docs/referencement.md", "utf8");
    const bloc = /La règle du pare-feu de Vercel[\s\S]*?```json\n([\s\S]*?)\n```/.exec(doc)?.[1] ?? "{}";
    expect(JSON.parse(bloc)).toEqual(REGLE_PARE_FEU_ENTRAINEMENT);
  });

  it("refuses a training robot only on the radiographies, in French and in English (plan K)", () => {
    const gptbot = ENTRAINEMENT[0] ?? "";
    expect(refuseeParLePareFeu("/radiographie/impots.gouv.fr", gptbot)).toBe(true);
    expect(refuseeParLePareFeu("/en/radiographie/impots.gouv.fr", gptbot)).toBe(true);
    expect(refuseeParLePareFeu("/radiographie-de-sovermap", gptbot)).toBe(false);
    expect(refuseeParLePareFeu("/en/radiographie-de-sovermap", gptbot)).toBe(false);
    expect(refuseeParLePareFeu("/methode", gptbot)).toBe(false);
    expect(refuseeParLePareFeu("/en/methode", gptbot)).toBe(false);
    expect(refuseeParLePareFeu("/", gptbot)).toBe(false);
    expect(refuseeParLePareFeu("/en", gptbot)).toBe(false);
    for (const agent of PERMIS) {
      expect(refuseeParLePareFeu("/radiographie/impots.gouv.fr", agent), agent).toBe(false);
      expect(refuseeParLePareFeu("/en/radiographie/impots.gouv.fr", agent), agent).toBe(false);
    }
  });

  it("also refuses the named keys that Next.js cleans before a page, never one of the site's (I.0 bis)", () => {
    // The groups that follow the robots' ones, in this order: Vercel matches any group.
    expect(REGLE_PARE_FEU_ENTRAINEMENT.conditionGroup.slice(CHEMINS_SANS_ENTRAINEMENT.length)).toEqual([
      ...GROUPES_ADRESSES_NETTOYEES,
      ...GROUPES_METHODES,
      ...GROUPES_ROBOTS_GOURMANDS,
    ]);
    // The very groups sent to Vercel, read as its firewall reads them (the review of PR 11): an « eq » written for a
    // « neq » fails here.
    const refusee = (requete: string, entetes: Record<string, string> = {}, methode = "GET") =>
      refuseeParLesGroupes([...GROUPES_ADRESSES_NETTOYEES, ...GROUPES_METHODES], requete, entetes, methode);
    expect(refusee("__proto__=1")).toBe(true);
    expect(refusee("nextInternalLocale=fr")).toBe(true);
    expect(refusee("_rsc=abc")).toBe(true);
    // Another value than « 1 » is not an RSC request for Next.js: the page would render in full (the review of PR 10).
    expect(refusee("_rsc=abc", { RSC: "0" })).toBe(true);
    // Next.js's own navigations and prefetches send « _rsc » with « RSC: 1 »: never refused.
    expect(refusee("_rsc=abc", { RSC: "1" })).toBe(false);
    expect(refusee("_rsc=abc", { rsc: "1", "Next-Router-Prefetch": "1" })).toBe(false);
    // The site's own keys, and a made-up one that lib/adresse-propre.ts answers with a 308.
    for (const requete of ["", "mode=expert", "page=2", "a=x&b=y", "utm_source=x", "n=1"]) {
      expect(refusee(requete), requete).toBe(false);
    }
    // Each request that probe:prod and the browser script ask is one that the groups refuse, and each of the site's
    // own requests that they ask too (a navigation of Next.js, a HEAD) is one that no group refuses.
    for (const { chemin, entetes, methode } of REFUS_DU_PARE_FEU) {
      expect(refusee(new URL(chemin, "https://sovermap.com").search, entetes, methode), chemin).toBe(true);
    }
    expect(PASSAGES_DU_PARE_FEU.map((p) => p.methode ?? "GET")).toEqual(["GET", "HEAD"]);
    for (const { chemin, entetes, methode } of PASSAGES_DU_PARE_FEU) {
      expect(refusee(new URL(chemin, "https://sovermap.com").search, entetes, methode), chemin).toBe(false);
    }
  });

  it("refuses Meta's network and ElevenLabs' crawler on every address, never a person's link preview (quota, 12/12/2026)", () => {
    const navigateur =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
    // Meta's network, with the ordinary name of a browser: refused on the pages and on the other files alike.
    for (const chemin of ["/radiographie/impots.gouv.fr", "/communes/74098-cuvat", "/", "/sitemap.xml", "/en"]) {
      expect(refuseeParLeQuota(AS_META, chemin, navigateur), chemin).toBe(true);
    }
    // robots.txt stays readable, so that a robot that reads it knows where it stands; so do the previews of a link.
    expect(refuseeParLeQuota(AS_META, "/robots.txt", navigateur)).toBe(false);
    for (const apercu of [
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Facebot",
      "meta-externalhit/1.1",
      "WhatsApp/2.23.20.0 A",
      "meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/web-crawlers)",
      "meta-externalfetcher/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/web-crawlers)",
    ]) {
      expect(refuseeParLeQuota(AS_META, "/", apercu), apercu).toBe(false);
    }
    // Every assistant of Meta that robots.txt welcomes keeps its way in, from Meta's own network.
    for (const jeton of ROBOTS_ASSISTANTS.filter((j) => j.toLowerCase().startsWith("meta-"))) {
      expect(refuseeParLeQuota(AS_META, "/communes/74098-cuvat", `${jeton}/1.1`), jeton).toBe(false);
    }
    // Meta's training robot, from its own network, is refused everywhere.
    expect(refuseeParLeQuota(AS_META, "/", "meta-externalagent/1.1")).toBe(true);
    // Any other network, with the same agent or any permitted one: untouched.
    expect(refuseeParLeQuota("3215", "/radiographie/impots.gouv.fr", navigateur)).toBe(false);
    for (const agent of PERMIS)
      expect(refuseeParLeQuota("15169", "/radiographie/impots.gouv.fr", agent), agent).toBe(false);
    // ElevenLabs' crawler, whatever the network and the address; its other robot, which a customer asks for, stays.
    const eleven = "Mozilla/5.0 (compatible; ElevenlabsCrawler/1.0; +https://elevenlabs.io/docs/bots)";
    for (const chemin of ["/", "/radiographie/impots.gouv.fr", "/communes/74098-cuvat"]) {
      expect(refuseeParLeQuota("36352", chemin, eleven), chemin).toBe(true);
    }
    expect(refuseeParLeQuota("36352", "/", "ElevenlabsBot/1.0")).toBe(false);
    // Majestic's crawler, whatever the network and the address.
    const mj12 = "Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)";
    for (const chemin of ["/", "/radiographie/impots.gouv.fr", "/communes/74098-cuvat"]) {
      expect(refuseeParLeQuota("16276", chemin, mj12), chemin).toBe(true);
    }
    // Google's generic crawler, in any of its forms, but never Googlebot, which feeds the search results.
    for (const agent of [
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) Chrome/158.0 Mobile Safari/537.36 (compatible; GoogleOther)",
      "GoogleOther-Image/1.0",
    ]) {
      expect(refuseeParLeQuota("15169", "/communes/74098-cuvat", agent), agent).toBe(true);
    }
    expect(
      refuseeParLeQuota(
        "15169",
        "/communes/74098-cuvat",
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      ),
    ).toBe(false);
    // The stale Chromes of a fleet of scrapers (13/12/2026): a desktop agent that claims Chrome 140 to 154, refused on every
    // address; the current ones, the phones and the search engines' robots stay.
    for (const version of ["149", "150", "151", "152", "153", "154", "140"]) {
      for (const plateforme of [
        "Windows NT 10.0; Win64; x64",
        "Macintosh; Intel Mac OS X 10_15_7",
        "X11; Linux x86_64",
      ]) {
        const perime = `Mozilla/5.0 (${plateforme}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 Safari/537.36`;
        for (const chemin of ["/", "/communes/74098-cuvat", "/en/radiographie/impots.gouv.fr"]) {
          expect(refuseeParLeQuota("24940", chemin, perime), `${version} ${plateforme} ${chemin}`).toBe(true);
        }
      }
    }
    for (const version of ["139", "155", "156", "157", "158", "159"]) {
      const courant = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 Safari/537.36`;
      expect(refuseeParLeQuota("24940", "/communes/74098-cuvat", courant), version).toBe(false);
    }
    expect(
      refuseeParLeQuota(
        "24940",
        "/",
        "Mozilla/5.0 (Linux; Android 16; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
    // The request that probe:prod sends for this refusal is one that the groups refuse.
    for (const { chemin, entetes } of REFUS_DU_PARE_FEU_PAR_AGENT) {
      expect(refuseeParLeQuota("0", chemin, entetes?.["user-agent"] ?? ""), chemin).toBe(true);
    }
    // The rule names what it refuses.
    expect(REGLE_PARE_FEU_ENTRAINEMENT.description).toContain("quota");
  });

  it("refuses every method but GET and HEAD, which the site never needs (the simulated attack of 30/11/2026)", () => {
    const refusee = (methode: string) => refuseeParLesGroupes(GROUPES_METHODES, "", {}, methode);
    expect(refusee("GET")).toBe(false);
    expect(refusee("HEAD")).toBe(false);
    // Vercel's operators ignore letter case.
    expect(refusee("get")).toBe(false);
    for (const methode of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS", "TRACE", "PROPFIND"]) {
      expect(refusee(methode), methode).toBe(true);
    }
    // Nothing of the site receives another method. A new one must come with a change of GROUPES_METHODES, or the
    // firewall refuses it. All the code that Git follows is read (the fresh review of PR 13: a Server Action may live
    // in any folder), but the tests, which name these words to look for them:
    // - no route handler for another method, written in any form (a function, a constant, a list of exports);
    // - no Server Action: without the « use server » directive, a form's action runs in the browser and sends nothing;
    // - no form sent by POST; no `pages/` folder (its API routes answer every method).
    const sources = execFileSync("git", ["ls-files"], { encoding: "utf8" })
      .split("\n")
      .filter(
        (f) => /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(f) && !/^(tests|e2e|e2e-site)\/|\.(test|spec)\./.test(f),
      );
    expect(sources.length).toBeGreaterThan(100);
    const METHODES = "(?:POST|PUT|DELETE|PATCH|OPTIONS)";
    const ecriture = [
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${METHODES}\\b`),
      new RegExp(`export\\s+(?:const|let|var)\\s+${METHODES}\\b`),
      new RegExp(`export\\s*(?:type\\s*)?\\{[^}]*\\b${METHODES}\\b[^}]*\\}`),
      /["']use server["']/,
      /\b(?:method|formMethod)\s*=\s*\{?\s*["'`]post["'`]/i,
    ];
    for (const fichier of sources) {
      const texte = readFileSync(fichier, "utf8");
      for (const motif of ecriture) expect(motif.test(texte), `${fichier} : ${motif}`).toBe(false);
    }
    expect(sources.filter((f) => /^(src\/)?pages\//.test(f))).toEqual([]);
    // No report address either: no browser sends a report to the site (a POST).
    const enTetes = readFileSync("lib/security/headers.ts", "utf8");
    expect(enTetes).not.toMatch(/report-uri|report-to|Reporting-Endpoints|Report-To|\bNEL\b/i);
    // Vercel keeps 256 characters of a rule's description.
    expect(REGLE_PARE_FEU_ENTRAINEMENT.description.length).toBeLessThanOrEqual(256);
  });
});

describe("robots.txt (app/robots.ts)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("forbids everything while indexing is closed", () => {
    vi.stubEnv("SITE_PUBLIC", "open");
    vi.stubEnv("SITE_INDEXING", "");
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("keeps the training robots out of the radiographies and of the legal notices, the assistants' robots out of the legal notices only, and lets every other robot in (G.4)", () => {
    vi.stubEnv("SITE_PUBLIC", "open");
    vi.stubEnv("SITE_INDEXING", "open");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://sovermap.com");
    expect(robots()).toEqual({
      rules: [
        {
          userAgent: ROBOTS_ENTRAINEMENT.map((r) => r.jeton),
          disallow: [...CHEMINS_SANS_ENTRAINEMENT, "/mentions-legales", "/en/mentions-legales"],
        },
        { userAgent: [...ROBOTS_ASSISTANTS], disallow: ["/mentions-legales", "/en/mentions-legales"] },
        { userAgent: "*", allow: "/" },
      ],
      sitemap: "https://sovermap.com/sitemap.xml",
    });
    expect(CHEMINS_SANS_ENTRAINEMENT).toEqual(["/radiographie/", "/en/radiographie/"]);
    expect(CHEMINS_SANS_IA).toEqual(["/mentions-legales", "/en/mentions-legales"]);
    // An assistant's token is never a training token (the group that names a robot is the only one it reads), and the
    // tokens are bounded: « Claude-User » is not « ClaudeBot ».
    const entrainement = new Set(ROBOTS_ENTRAINEMENT.map((r) => r.jeton.toLowerCase()));
    for (const jeton of ROBOTS_ASSISTANTS) expect(entrainement.has(jeton.toLowerCase())).toBe(false);
    expect(ROBOTS_ASSISTANTS).toContain("OAI-SearchBot");
    expect(ROBOTS_ASSISTANTS).toContain("Claude-SearchBot");
  });

  it("names the legal notices nowhere in llms.txt (G.4)", async () => {
    const { llmsTxt } = await import("../lib/llms");
    const texte = llmsTxt("https://sovermap.com", true);
    expect(texte).not.toMatch(/mentions-legales|legal-notice|mentions l[ée]gales/i);
  });

  it("is never read as a refusal of the firewall: the legal notices are not radiographies", () => {
    expect(refuseeParLePareFeu("/mentions-legales", "Mozilla/5.0 (compatible; GPTBot/1.1)")).toBe(false);
    expect(refuseeParLePareFeu("/radiographie/x.gouv.fr", "Mozilla/5.0 (compatible; GPTBot/1.1)")).toBe(true);
  });
});
