import { describe, expect, it } from "vitest";
import { REGLE_DEFI_CHROME, REGLE_URGENCE_PORTE } from "../lib/pare-feu";
import { AS_GOOGLE, MOTIF_ROBOTS_DE_GOOGLE, REGLE_PARE_FEU_ENTRAINEMENT } from "../lib/robots-ia";

// Chantier 8, B.2: no rule of Vercel's firewall refuses or challenges a search engine's robot. Google drops from its index
// an address that answers a 4xx other than 429. Each group of each rule is read here against real requests of each engine,
// from the network that engine crawls from: a group that could catch one fails the test, whoever adds it and whatever its
// condition looks like. The Hobby plan cannot verify a robot (its `bot_name` condition is for the Priority plan) and an
// agent is written by the client, so Google is spared by its agent AND its network (AS15169), and a client that only
// copies Google's agent is not (the last tests). A condition type or an operator this reader does not know fails too: it
// must be taught before a rule uses it.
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

const PERMANENTE: Regle = REGLE_PARE_FEU_ENTRAINEMENT;
const DEFI: Regle = REGLE_DEFI_CHROME;
const URGENCE: Regle = REGLE_URGENCE_PORTE;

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

// The agents the engines publish (their own pages, read on 17/12/2026), each with the network it crawls from.
const MOTEURS: readonly { nom: string; agent: string; as: number; google: boolean }[] = [
  {
    nom: "Googlebot pour smartphone",
    agent:
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    as: 15169,
    google: true,
  },
  {
    nom: "Googlebot pour ordinateur",
    agent:
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/146.0.0.0 Safari/537.36",
    as: 15169,
    google: true,
  },
  {
    nom: "Googlebot, la forme rare (X11)",
    agent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    as: 15169,
    google: true,
  },
  {
    nom: "Googlebot, l'ancienne forme",
    agent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    as: 15169,
    google: true,
  },
  { nom: "Googlebot-Image", agent: "Googlebot-Image/1.0", as: 15169, google: true },
  {
    nom: "Google-InspectionTool pour smartphone",
    agent:
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0)",
    as: 15169,
    google: true,
  },
  {
    nom: "Google-InspectionTool pour ordinateur",
    agent: "Mozilla/5.0 (compatible; Google-InspectionTool/1.0)",
    as: 15169,
    google: true,
  },
  {
    nom: "Bingbot",
    agent:
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
    as: 8075,
    google: false,
  },
  {
    nom: "Bingbot pour mobile",
    agent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 7_0 like Mac OS X) AppleWebKit/537.51.1 (KHTML, like Gecko) Version/7.0 Mobile/11A465 Safari/9537.53 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    as: 8075,
    google: false,
  },
  {
    nom: "BingPreview",
    agent: "Mozilla/5.0 (Windows NT 6.1; WOW64) AppleWebKit/534+ (KHTML, like Gecko) BingPreview/1.0b",
    as: 8075,
    google: false,
  },
  {
    nom: "Applebot",
    agent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
    as: 714,
    google: false,
  },
  { nom: "DuckDuckBot", agent: "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)", as: 16509, google: false },
  {
    nom: "Qwant",
    agent: "Mozilla/5.0 (compatible; Qwantify/Bleriot/1.2.1; +https://help.qwant.com/bot)",
    as: 16276,
    google: false,
  },
  {
    nom: "YandexBot",
    agent: "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
    as: 13238,
    google: false,
  },
];

// Every kind of address the site serves, the files and the two tiny ones that a robot reads first.
const CHEMINS = [
  "/",
  "/en",
  "/robots.txt",
  "/sitemap.xml",
  "/plans/pages.xml",
  "/ministeres/interieur",
  "/ministeres/comparer",
  "/ministeres/comparer/interieur/justice",
  "/en/ministeres/comparer/interieur/justice",
  "/ministeres/comparer/aller",
  "/en/ministeres/comparer/aller",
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

const CHROME_PERIME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36";

describe("the firewall never refuses or challenges a search engine's robot (chantier 8, B.2)", () => {
  it("has only rules that refuse or challenge, so every group is read", () => {
    for (const regle of [PERMANENTE, DEFI, URGENCE]) {
      expect(JSON.stringify(regle.action), regle.name).toMatch(/"action":"(deny|challenge)"/);
    }
  });

  it("lets every engine through the permanent rule and the challenge, on every kind of address", () => {
    let lues = 0;
    for (const moteur of MOTEURS) {
      for (const chemin of CHEMINS) {
        for (const methode of ["GET", "HEAD"]) {
          const requete: Requete = { chemin, agent: moteur.agent, methode, as: moteur.as };
          for (const regle of [PERMANENTE, DEFI]) {
            expect(groupesQuiPrennent(regle, requete), `${moteur.nom} ${methode} ${chemin} : ${regle.name}`).toEqual(
              [],
            );
            lues += 1;
          }
        }
      }
    }
    expect(lues).toBeGreaterThan(500);
  });

  it("lets Google's robots, from Google's network, through the emergency rule (b), on every kind of address", () => {
    for (const moteur of MOTEURS.filter((m) => m.google)) {
      for (const chemin of CHEMINS) {
        const requete: Requete = { chemin, agent: moteur.agent, as: moteur.as };
        expect(groupesQuiPrennent(URGENCE, requete), `${moteur.nom} ${chemin}`).toEqual([]);
      }
    }
  });

  it("says its known limit: the other engines wait out the hours of an emergency (b)", () => {
    // Their networks are shared with other clients (Microsoft's, Amazon's): sparing them by network would spare those too.
    for (const moteur of MOTEURS.filter((m) => !m.google)) {
      const requete: Requete = { chemin: "/ministeres/interieur", agent: moteur.agent, as: moteur.as };
      expect(groupesQuiPrennent(URGENCE, requete), moteur.nom).toEqual([0, 1]);
    }
  });

  it("spares Google by its agent AND its network: a client that copies the agent is not spared", () => {
    const rare = MOTEURS.find((m) => m.nom.includes("rare"));
    expect(rare).toBeDefined();
    const agent = rare?.agent ?? "";
    // The same agent from another network (a fleet that copies Google's name): challenged on a page computed on a first
    // visit, refused by (b). The real one, from Google's network: neither.
    const copie: Requete = { chemin: "/communes/75056", agent, as: 16276 };
    expect(groupesQuiPrennent(DEFI, copie)).toEqual([1]);
    expect(groupesQuiPrennent(URGENCE, copie)).toEqual([1]);
    const vraie_: Requete = { chemin: "/communes/75056", agent, as: Number(AS_GOOGLE) };
    expect(groupesQuiPrennent(DEFI, vraie_)).toEqual([]);
    expect(groupesQuiPrennent(URGENCE, vraie_)).toEqual([]);
    // Google's network carries other clients too (a script hosted there): with another agent, it is not spared either.
    const hebergee: Requete = { chemin: "/communes/75056", agent: CHROME_PERIME, as: Number(AS_GOOGLE) };
    expect(groupesQuiPrennent(DEFI, hebergee)).toEqual([0]);
    expect(groupesQuiPrennent(URGENCE, hebergee)).toEqual([0]);
    // A network that Google does not use, with no agent of Google's: the challenge still takes a stale Chrome.
    expect(groupesQuiPrennent(DEFI, { chemin: "/communes/75056", agent: CHROME_PERIME, as: 16276 })).toEqual([0, 1]);
  });

  it("names every Google agent of the table in its pattern, and keeps GoogleOther out of it", () => {
    const motif = new RegExp(MOTIF_ROBOTS_DE_GOOGLE, "i");
    for (const moteur of MOTEURS.filter((m) => m.google)) expect(motif.test(moteur.agent), moteur.nom).toBe(true);
    for (const agent of ["Mozilla/5.0 (compatible; GoogleOther)", CHROME_PERIME]) {
      expect(motif.test(agent), agent).toBe(false);
    }
  });

  it("still refuses and challenges what the rules are for (the exemption is not a hole)", () => {
    // A stale Chrome on a page computed on its first visit, from a network that is not Google's: both groups catch it.
    expect(
      groupesQuiPrennent(DEFI, { chemin: "/communes/75056", agent: CHROME_PERIME, as: 16276 }).length,
    ).toBeGreaterThan(0);
    // A training robot on a radiography, the greedy robots, a method the site never receives: the permanent rule.
    for (const requete of [
      { chemin: "/radiographie/exemple.fr", agent: "Mozilla/5.0 (compatible; GPTBot/1.4; +https://openai.com/gptbot)" },
      { chemin: "/", agent: "Mozilla/5.0 (compatible; GoogleOther)", as: 15169 },
      { chemin: "/", agent: "Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)" },
      { chemin: "/", agent: "Mozilla/5.0 (compatible; ElevenlabsCrawler/1.0; +https://elevenlabs.io/docs/bots)" },
      { chemin: "/", agent: "curl/8.0", methode: "POST" },
      // JSON.parse gives the key « __proto__ » as the own key it is on the wire (an object literal would set a prototype).
      { chemin: "/", agent: "curl/8.0", requete: JSON.parse('{"__proto__":"x"}') as Record<string, string> },
    ] satisfies Requete[]) {
      expect(groupesQuiPrennent(PERMANENTE, requete).length, JSON.stringify(requete)).toBeGreaterThan(0);
    }
    // The emergency rule (b) refuses a page that the waiting page does not serve, for any other client.
    expect(groupesQuiPrennent(URGENCE, { chemin: "/ministeres/interieur", agent: "curl/8.0" })).toEqual([0, 1]);
  });
});
