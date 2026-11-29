import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MOTIF_PAGE_D_ATTENTE,
  MOTIF_ROBOTS_DECLARES,
  REGLE_URGENCE_PORTE,
  REGLE_URGENCE_ROBOTS,
} from "../lib/pare-feu";
import { ADRESSES_PORTE } from "../lib/porte";

// The two emergency rules of Vercel's firewall (E.7, I.4): what each one lets through, and their copies in
// docs/referencement.md. Vercel's operators ignore letter case: the tests do too.
const page = new RegExp(MOTIF_PAGE_D_ATTENTE, "i");
const robot = new RegExp(MOTIF_ROBOTS_DECLARES, "i");

describe("the emergency rules of the firewall (lib/pare-feu.ts)", () => {
  it("(b) lets through exactly what a closed door serves, and refuses the rest", () => {
    for (const adresse of ADRESSES_PORTE) {
      const chemin = adresse.chemin.split("?")[0] ?? adresse.chemin;
      const servie = ["attente", "attente-rsc", "robots-ferme", "plan-vide", "fichier", "security-txt"].includes(
        adresse.attendu,
      );
      // The door's own 404s let through by its rule (letter case, a build file that does not exist) are let through here.
      expect(page.test(chemin), chemin).toBe(servie || adresse.laisseeParLaRegle === true);
    }
  });

  it("(a) recognizes the robots that say so, never a browser", () => {
    for (const agent of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.3; +https://openai.com/gptbot)",
      "meta-externalfetcher/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
      "Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)",
    ]) {
      expect(robot.test(agent), agent).toBe(true);
    }
    for (const agent of [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0",
    ]) {
      expect(robot.test(agent), agent).toBe(false);
    }
  });

  it("keeps their copies in docs/referencement.md equal to the code's", () => {
    const doc = readFileSync("docs/referencement.md", "utf8");
    const blocs = [...doc.matchAll(/```json\n(\{"name":"Urgence[\s\S]*?)\n```/g)].map((m) => JSON.parse(m[1] ?? "{}"));
    expect(blocs).toEqual([REGLE_URGENCE_ROBOTS, REGLE_URGENCE_PORTE]);
  });
});
