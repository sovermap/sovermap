import { describe, expect, it } from "vitest";
import { REGLE_DEFI_CHROME, REGLE_URGENCE_PORTE } from "../lib/pare-feu";
import { MOTIF_MOTEURS_DE_RECHERCHE, REGLE_PARE_FEU_ENTRAINEMENT } from "../lib/robots-ia";

// Chantier 8, B.2: no rule of Vercel's firewall refuses or challenges a search engine's robot, ever. Google drops from its
// index an address that answers a 4xx other than 429. Each group of each rule is read here against real requests of each
// engine: a group that could catch one fails the test, whoever adds it and whatever its condition looks like. The Hobby
// plan cannot verify a robot (its `bot_name` condition is for the Priority plan), so the agents are the ones the engines
// publish. A condition type or an operator this reader does not know fails too: it must be taught before a rule uses it.
type Condition = { type: string; op: string; key?: string; value?: string; neg?: boolean };
type Regle = { name: string; conditionGroup: readonly { conditions: readonly Condition[] }[]; action: unknown };
type Requete = {
  chemin: string;
  agent: string;
  methode?: string;
  entetes?: Record<string, string>;
  requete?: Record<string, string>;
  as?: number;
};

const REGLES: readonly Regle[] = [REGLE_PARE_FEU_ENTRAINEMENT, REGLE_DEFI_CHROME, REGLE_URGENCE_PORTE];

/** The value a condition reads in a request; undefined when the request has none. */
function valeur(c: Condition, r: Requete): string | undefined {
  switch (c.type) {
    case "path":
      return r.chemin;
    case "user_agent":
      return r.agent;
    case "method":
      return r.methode ?? "GET";
    case "header":
      return r.entetes?.[(c.key ?? "").toLowerCase()];
    case "query": {
      const cle = c.key ?? "";
      return r.requete !== undefined && Object.hasOwn(r.requete, cle) ? r.requete[cle] : undefined;
    }
    case "geo_as_number":
      return r.as === undefined ? undefined : String(r.as);
    default:
      throw new Error(`condition inconnue : ${c.type}`);
  }
}

/** One condition, without regard to letter case (Vercel's operators ignore it), then its negation. */
function vraie(c: Condition, r: Requete): boolean {
  const v = valeur(c, r);
  const cible = (c.value ?? "").toLowerCase();
  const bas = v?.toLowerCase();
  let ok: boolean;
  switch (c.op) {
    case "ex":
      ok = v !== undefined;
      break;
    case "nex":
      ok = v === undefined;
      break;
    case "eq":
      ok = bas === cible;
      break;
    case "neq":
      ok = bas !== cible;
      break;
    case "pre":
      ok = bas?.startsWith(cible) ?? false;
      break;
    case "sub":
      ok = bas?.includes(cible) ?? false;
      break;
    case "re":
      ok = v !== undefined && new RegExp(c.value ?? "", "i").test(v);
      break;
    default:
      throw new Error(`opérateur inconnu : ${c.op}`);
  }
  return c.neg === true ? !ok : ok;
}

/** The groups of a rule that catch a request (a group is true when all its conditions are; the rule, when one group is). */
function groupesQuiPrennent(regle: Regle, r: Requete): number[] {
  return regle.conditionGroup.flatMap((g, i) => (g.conditions.every((c) => vraie(c, r)) ? [i] : []));
}

const AGENTS_DES_MOTEURS: Record<string, string> = {
  "Googlebot pour smartphone":
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Googlebot pour ordinateur":
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/146.0.0.0 Safari/537.36",
  "Googlebot, la forme rare (X11)":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Googlebot, l'ancienne forme": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Googlebot-Image": "Googlebot-Image/1.0",
  "Google-InspectionTool pour smartphone":
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0)",
  "Google-InspectionTool pour ordinateur": "Mozilla/5.0 (compatible; Google-InspectionTool/1.0)",
  Bingbot:
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
  "Bingbot pour mobile":
    "Mozilla/5.0 (iPhone; CPU iPhone OS 7_0 like Mac OS X) AppleWebKit/537.51.1 (KHTML, like Gecko) Version/7.0 Mobile/11A465 Safari/9537.53 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  BingPreview: "Mozilla/5.0 (Windows NT 6.1; WOW64) AppleWebKit/534+ (KHTML, like Gecko) BingPreview/1.0b",
  Applebot:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  DuckDuckBot: "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)",
  Qwant: "Mozilla/5.0 (compatible; Qwantify/Bleriot/1.2.1; +https://help.qwant.com/bot)",
  YandexBot: "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
};

// Every kind of address the site serves, the files and the two tiny ones that a robot reads first.
const CHEMINS = [
  "/",
  "/en",
  "/robots.txt",
  "/sitemap.xml",
  "/plans/pages.xml",
  "/ministeres/interieur",
  "/ministeres/comparer",
  "/communes/75056",
  "/en/societes/ovh",
  "/departements/69",
  "/regions/84",
  "/groupements/200046977",
  "/radiographie/service-public.gouv.fr",
  "/pays/france",
  "/donnees",
  "/mentions-legales",
  "/_next/static/immutable/chunks/exemple.js",
  "/icon.svg",
];

// The networks the engines crawl from (Google, Microsoft, Apple, Yandex, Amazon, OVH) and none at all.
const RESEAUX: readonly (number | undefined)[] = [15169, 8075, 714, 13238, 16509, 16276, undefined];

describe("the firewall never refuses or challenges a search engine's robot (chantier 8, B.2)", () => {
  it("has only rules that refuse or challenge, so every group is read", () => {
    for (const regle of REGLES) {
      expect(JSON.stringify(regle.action), regle.name).toMatch(/"action":"(deny|challenge)"/);
    }
  });

  it("lets every engine's agent through every group of every rule, on every kind of address", () => {
    let lues = 0;
    for (const [nom, agent] of Object.entries(AGENTS_DES_MOTEURS)) {
      for (const chemin of CHEMINS) {
        for (const as of RESEAUX) {
          for (const methode of ["GET", "HEAD"]) {
            const requete: Requete = { chemin, agent, methode, ...(as === undefined ? {} : { as }) };
            for (const regle of REGLES) {
              expect(groupesQuiPrennent(regle, requete), `${nom} ${methode} ${chemin} AS${as} : ${regle.name}`).toEqual([]);
              lues += 1;
            }
          }
        }
      }
    }
    expect(lues).toBeGreaterThan(5000);
  });

  it("names every agent of the table in its pattern, so the table and the rule cannot drift apart", () => {
    const motif = new RegExp(MOTIF_MOTEURS_DE_RECHERCHE, "i");
    for (const [nom, agent] of Object.entries(AGENTS_DES_MOTEURS)) expect(motif.test(agent), nom).toBe(true);
    for (const agent of [
      "Mozilla/5.0 (compatible; GoogleOther)",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36",
      "Mozilla/5.0 (compatible; Applebot-Extended/0.1)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.4; +https://openai.com/gptbot)",
    ]) {
      expect(motif.test(agent), agent).toBe(false);
    }
  });

  it("still refuses and challenges what the rules are for (the exclusion is not a hole)", () => {
    const chrome = (systeme: string, version: string) =>
      `Mozilla/5.0 (${systeme}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version} Safari/537.36`;
    // A stale Chrome on a page computed on its first visit: the challenge.
    expect(
      groupesQuiPrennent(REGLE_DEFI_CHROME, {
        chemin: "/communes/75056",
        agent: chrome("Windows NT 10.0; Win64; x64", "153.0.0.0"),
      }),
    ).toEqual([0]);
    // A training robot on a radiography, the greedy robots, a method the site never receives: the permanent rule.
    for (const requete of [
      { chemin: "/radiographie/exemple.fr", agent: "Mozilla/5.0 (compatible; GPTBot/1.4; +https://openai.com/gptbot)" },
      { chemin: "/", agent: "Mozilla/5.0 (compatible; GoogleOther)" },
      { chemin: "/", agent: "Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)" },
      { chemin: "/", agent: "Mozilla/5.0 (compatible; ElevenlabsCrawler/1.0; +https://elevenlabs.io/docs/bots)" },
      { chemin: "/", agent: "curl/8.0", methode: "POST" },
      // JSON.parse gives the key « __proto__ » as the own key it is on the wire (an object literal would set a prototype).
      { chemin: "/", agent: "curl/8.0", requete: JSON.parse('{"__proto__":"x"}') as Record<string, string> },
    ] satisfies Requete[]) {
      expect(groupesQuiPrennent(REGLE_PARE_FEU_ENTRAINEMENT, requete).length, JSON.stringify(requete)).toBeGreaterThan(0);
    }
    // The emergency rule (b) refuses a page that the waiting page does not serve, for any other agent.
    expect(groupesQuiPrennent(REGLE_URGENCE_PORTE, { chemin: "/ministeres/interieur", agent: "curl/8.0" })).toEqual([0]);
  });
});
