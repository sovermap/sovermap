import { describe, expect, it } from "vitest";
import { CHEMINS_INTERNES, CHEMINS_SANS_ENTRAINEMENT, POLITIQUE_ROBOTS, ROBOTS_ENTRAINEMENT } from "../lib/robots-ia";
import { ecartsPolitiqueRobots, ecartsPolitiqueRobotsIA, groupesRobots } from "../scripts/lib/robots-groupes";

const JETONS = ROBOTS_ENTRAINEMENT.map((r) => r.jeton);

/**
 * robots.txt as Next.js writes it from app/robots.ts, indexing open (read on the build of 29/11/2026): one Disallow
 * per path of the radiographies, the English ones included (plan K).
 */
const ATTENDU = [
  ...JETONS.map((j) => `User-Agent: ${j}`),
  ...CHEMINS_SANS_ENTRAINEMENT.map((chemin) => `Disallow: ${chemin}`),
  "",
  "User-Agent: *",
  "Allow: /",
  ...CHEMINS_INTERNES.map((chemin) => `Disallow: ${chemin}`),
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
});

describe("the whole robots policy read by probe:prod, group by group (G.4)", () => {
  const COMPLET = [
    ...POLITIQUE_ROBOTS.flatMap((p) => [
      ...p.jetons.map((j) => `User-Agent: ${j}`),
      ...p.chemins.map((c) => `Disallow: ${c}`),
      "",
    ]),
    "User-Agent: *",
    "Allow: /",
    ...CHEMINS_INTERNES.map((chemin) => `Disallow: ${chemin}`),
    "",
  ].join("\n");

  it("finds nothing to say on a robots.txt that follows it", () => {
    expect(ecartsPolitiqueRobotsIA(COMPLET, POLITIQUE_ROBOTS)).toEqual([]);
  });

  it("sees an assistant's robot let into the legal notices, and says each thing once", () => {
    const ouvert = COMPLET.replace(
      /(User-Agent: DuckAssistBot\n)Disallow: \/mentions-legales\nDisallow: \/en\/mentions-legales\n/,
      "$1Allow: /\n",
    );
    const ecarts = ecartsPolitiqueRobotsIA(ouvert, POLITIQUE_ROBOTS);
    expect(ecarts).toContain("robots.txt n'écarte pas OAI-SearchBot de /mentions-legales");
    expect(new Set(ecarts).size).toBe(ecarts.length);
    // A training robot kept out of the radiographies only is a gap of its own group.
    const sansLegal = COMPLET.replace(/Disallow: \/mentions-legales\n/, "");
    expect(ecartsPolitiqueRobotsIA(sansLegal, POLITIQUE_ROBOTS).some((e) => e.includes("/mentions-legales"))).toBe(
      true,
    );
  });
});

describe("the robots policy read by probe:prod, indexing open (C3-2)", () => {
  it("finds nothing to say on the robots.txt of the site", () => {
    expect(ecartsPolitiqueRobots(ATTENDU, JETONS, CHEMINS_SANS_ENTRAINEMENT)).toEqual([]);
  });

  it("sees a robots.txt turned upside down: the tokens let in, every robot kept out of the radiographies", () => {
    const inverse = [
      ...JETONS.map((j) => `User-Agent: ${j}`),
      "Allow: /",
      "",
      "User-Agent: *",
      "Disallow: /radiographie/",
      "",
    ].join("\n");
    const ecarts = ecartsPolitiqueRobots(inverse, JETONS, CHEMINS_SANS_ENTRAINEMENT);
    expect(ecarts).toContain("robots.txt n'écarte pas GPTBot de /radiographie/");
    expect(ecarts).toContain("robots.txt écarte une adresse de tous les robots");
  });

  it("lets the « * » group keep every robot out of the internal addresses, and of nothing else", () => {
    const interdit = ATTENDU.replace("Allow: /\n", "Allow: /\nDisallow: /qualite\n");
    expect(ecartsPolitiqueRobots(interdit, JETONS, CHEMINS_SANS_ENTRAINEMENT)).toEqual([
      "robots.txt écarte une adresse de tous les robots",
    ]);
  });

  it("sees a missing token, a missing group « * » and a site forbidden to all", () => {
    const sansClaude = ATTENDU.replace("User-Agent: ClaudeBot\n", "");
    expect(ecartsPolitiqueRobots(sansClaude, JETONS, CHEMINS_SANS_ENTRAINEMENT)).toEqual([
      "robots.txt ne nomme pas ClaudeBot",
    ]);
    const sansTous = ATTENDU.replace(
      ["User-Agent: *", "Allow: /", ...CHEMINS_INTERNES.map((chemin) => `Disallow: ${chemin}`), ""].join("\n"),
      "",
    );
    expect(ecartsPolitiqueRobots(sansTous, JETONS, CHEMINS_SANS_ENTRAINEMENT)).toEqual([
      "robots.txt n'a pas de groupe « * »",
    ]);
    expect(ecartsPolitiqueRobots("User-Agent: *\nDisallow: /\n", [], [])).toEqual([
      "robots.txt écarte une adresse de tous les robots",
      "robots.txt interdit encore tout",
    ]);
  });
});
