// The groups of a robots.txt (RFC 9309, § 2.1 and 2.2): one or more user-agent lines, then the rules they share. A
// robot follows only the group that names it, or the « * » group: a rule counts only in its own group. Pure.

import { CHEMINS_INTERNES } from "../../lib/robots-ia";

export type GroupeRobots = {
  /** The user agents the group names, in lower case (RFC 9309: matched without regard to case). */
  agents: string[];
  /** Its rules, written « Allow: <path> » or « Disallow: <path> ». */
  regles: string[];
};

export function groupesRobots(texte: string): GroupeRobots[] {
  const groupes: GroupeRobots[] = [];
  let courant: GroupeRobots | null = null;
  // Consecutive user-agent lines open one group; a rule after them closes the list of its agents.
  let agentsOuverts = false;
  for (const brute of texte.split(/\r?\n/)) {
    const ligne = brute.replace(/#.*$/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(ligne);
    if (m === null) continue;
    const cle = (m[1] ?? "").toLowerCase();
    const valeur = (m[2] ?? "").trim();
    if (cle === "user-agent") {
      if (!agentsOuverts || courant === null) {
        courant = { agents: [], regles: [] };
        groupes.push(courant);
      }
      courant.agents.push(valeur.toLowerCase());
      agentsOuverts = true;
    } else if (cle === "allow" || cle === "disallow") {
      courant?.regles.push(`${cle === "allow" ? "Allow" : "Disallow"}: ${valeur}`);
      agentsOuverts = false;
    }
    // Sitemap and the other lines belong to no group and change none (RFC 9309, § 2.2.4).
  }
  return groupes;
}

/**
 * What a robots.txt, indexing open, gets wrong against the robots policy, group by group (C3-2 and G.4): the group of
 * each token of a policy keeps it out of each of its paths; the « * » group keeps no robot out of anything but the
 * internal addresses; nothing forbids the whole site. In French, each message once.
 */
export function ecartsPolitiqueRobotsIA(
  texte: string,
  politique: readonly { jetons: readonly string[]; chemins: readonly string[] }[],
): string[] {
  const ecarts = politique.flatMap((p) => ecartsPolitiqueRobots(texte, p.jetons, p.chemins));
  return [...new Set(ecarts)];
}

/**
 * What a robots.txt, indexing open, gets wrong against one group of the robots policy: the group of each token keeps
 * it out of each path; the « * » group keeps no robot out of anything but the internal addresses (lib/robots-ia.ts,
 * CHEMINS_INTERNES); nothing forbids the whole site. In French.
 */
export function ecartsPolitiqueRobots(texte: string, jetons: readonly string[], chemins: readonly string[]): string[] {
  const ecarts: string[] = [];
  const groupes = groupesRobots(texte);
  for (const jeton of jetons) {
    const groupe = groupes.find((g) => g.agents.includes(jeton.toLowerCase()));
    if (groupe === undefined) {
      ecarts.push(`robots.txt ne nomme pas ${jeton}`);
      continue;
    }
    for (const chemin of chemins) {
      if (!groupe.regles.includes(`Disallow: ${chemin}`)) ecarts.push(`robots.txt n'écarte pas ${jeton} de ${chemin}`);
    }
  }
  const tous = groupes.find((g) => g.agents.includes("*"));
  if (tous === undefined) ecarts.push("robots.txt n'a pas de groupe « * »");
  else if (
    tous.regles.some((r) => r.startsWith("Disallow: /") && !CHEMINS_INTERNES.some((c) => r === `Disallow: ${c}`))
  )
    ecarts.push("robots.txt écarte une adresse de tous les robots");
  if (groupes.some((g) => g.regles.includes("Disallow: /"))) ecarts.push("robots.txt interdit encore tout");
  return ecarts;
}
