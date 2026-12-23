// The reader of robots.txt (scripts/lib/robots-groupes.ts), as RFC 9309 writes it, and what it finds wrong in the file
// that the production serves.
import { describe, expect, it } from "vitest";
import { CHEMINS_FERMES_A_TOUS, POLITIQUE_ROBOTS, radiographiesPermises } from "../lib/robots-ia";
import { ecartsRobots, groupesRobots, lecteurDeRobots } from "../scripts/lib/robots-groupes";

const ETAT = radiographiesPermises(["musee.example"]);
/** robots.txt as Next.js writes it from app/robots.ts, indexing open. */
const COMPLET = [
  ...POLITIQUE_ROBOTS.flatMap((p) => [
    ...p.jetons.map((j) => `User-Agent: ${j}`),
    ...(p.etat === true ? ETAT.map((c) => `Allow: ${c}`) : []),
    ...p.chemins.map((c) => `Disallow: ${c}`),
    "",
  ]),
  "User-Agent: *",
  "Allow: /",
  ...ETAT.map((c) => `Allow: ${c}`),
  ...CHEMINS_FERMES_A_TOUS.map((c) => `Disallow: ${c}`),
  "",
  "Sitemap: https://sovermap.example/sitemap.xml",
  "",
].join("\n");

describe("the groups of robots.txt (RFC 9309)", () => {
  it("gather consecutive user agents, without regard to case, and keep each rule in its own group", () => {
    const groupes = groupesRobots(
      "User-agent: A\nuser-agent: b # un commentaire\nDisallow: /x/\n\nUser-Agent: *\nAllow: /\n",
    );
    expect(groupes).toEqual([
      { agents: ["a", "b"], regles: ["Disallow: /x/"] },
      { agents: ["*"], regles: ["Allow: /"] },
    ]);
  });

  it("say what a robot may read: its own group, the longest rule, « Allow » on a tie, « * » and « $ »", () => {
    const peutLire = lecteurDeRobots(
      [
        "User-Agent: A",
        "Disallow: /ferme/",
        "Allow: /ferme/ouvert",
        "Disallow: /*?*page=",
        "Allow: /fiches/*.example$",
        "Disallow: /fiches/",
        "User-Agent: *",
        "Disallow: /",
        "Allow: /p",
        "Disallow: /p",
      ].join("\n"),
    );
    expect(peutLire("a", "/ferme/x")).toBe(false);
    expect(peutLire("A", "/ferme/ouvert/x")).toBe(true);
    expect(peutLire("A", "/liste?tri=nom&page=2")).toBe(false);
    expect(peutLire("A", "/liste?tri=nom")).toBe(true);
    expect(peutLire("A", "/page=2")).toBe(true);
    expect(peutLire("A", "/fiches/un.example")).toBe(true);
    expect(peutLire("A", "/fiches/un.example?mode=2")).toBe(false);
    expect(peutLire("A", "/fiches/un-example")).toBe(false);
    expect(peutLire("B", "/ferme/ouvert")).toBe(false);
    expect(peutLire("B", "/p")).toBe(true);
    // An empty « Disallow » closes nothing; without a group, everything is open.
    expect(lecteurDeRobots("User-Agent: *\nDisallow:\n")("A", "/x")).toBe(true);
    expect(lecteurDeRobots("")("A", "/x")).toBe(true);
  });
});

describe("what probe:prod finds wrong in robots.txt, indexing open", () => {
  it("is nothing on the site's own", () => {
    expect(ecartsRobots(COMPLET)).toEqual([]);
  });

  it("sees an assistant's robot let into the legal notices, a token left out, and says each thing once", () => {
    const ouvert = COMPLET.replaceAll("Disallow: /mentions-legales\n", "");
    const ecarts = ecartsRobots(ouvert);
    expect(ecarts).toContain("robots.txt n'écarte pas ChatGPT-User de /mentions-legales");
    expect(ecarts).toContain("robots.txt n'écarte pas GPTBot de /mentions-legales");
    expect(new Set(ecarts).size).toBe(ecarts.length);
    expect(ecartsRobots(COMPLET.replace("User-Agent: ClaudeBot\n", ""))).toEqual(["robots.txt ne nomme pas ClaudeBot"]);
  });

  it("sees a page closed to the engines, by a rule of its own or by the State's list left out", () => {
    const deTrop = ecartsRobots(COMPLET.replace("Allow: /\n", "Allow: /\nDisallow: /methode\n"));
    expect(deTrop).toContain("robots.txt écarte tous les robots de /methode");
    expect(deTrop).toContain("robots.txt ferme /methode à Googlebot");
    const sansListe = ecartsRobots(COMPLET.replaceAll("Allow: /radiographie/*.gouv.fr$\n", ""));
    expect(sansListe).toContain("robots.txt ferme /radiographie/impots.gouv.fr à Googlebot");
  });

  it("sees a family left open to the robots that gather pages, a missing group « * » and a site closed to all", () => {
    expect(ecartsRobots(COMPLET.replaceAll("Disallow: /communes/\n", ""))).toEqual(
      expect.arrayContaining([
        "robots.txt n'écarte pas OAI-SearchBot de /communes/",
        "robots.txt n'écarte pas les robots de /communes/",
      ]),
    );
    expect(ecartsRobots(COMPLET.slice(0, COMPLET.indexOf("User-Agent: *")))).toContain(
      "robots.txt n'a pas de groupe « * »",
    );
    expect(ecartsRobots("User-Agent: *\nDisallow: /\n")).toContain("robots.txt interdit encore tout");
  });
});
