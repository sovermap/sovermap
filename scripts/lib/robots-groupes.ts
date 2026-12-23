// The groups of a robots.txt (RFC 9309, § 2.1 and 2.2): one or more user-agent lines, then the rules they share. A
// robot follows only the group that names it, or the « * » group: a rule counts only in its own group. Pure.

import { CHEMINS_FERMES_A_TOUS, POLITIQUE_ROBOTS } from "../../lib/robots-ia";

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

/** Whether an address begins like the path of a rule: « * » is any run of characters, « $ » its end (§ 2.2.3). */
function vise(chemin: string): (adresse: string) => boolean {
  const fin = chemin.endsWith("$");
  const morceaux = (fin ? chemin.slice(0, -1) : chemin).split("*").map((m) => m.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
  const motif = new RegExp(`^${morceaux.join(".*")}${fin ? "$" : ""}`);
  return (adresse) => motif.test(adresse);
}

/**
 * Whether a robot may read an address of the site (its path, and its query if any), as RFC 9309 says (§ 2.2.1, 2.2.2):
 * the rules of the groups that name it, else of the « * » group; the longest rule that aims at the address wins, and
 * « Allow » when two are as long; without a rule, it may.
 */
export function lecteurDeRobots(texte: string): (agent: string, adresse: string) => boolean {
  const groupes = groupesRobots(texte).map((g) => ({
    agents: g.agents,
    regles: g.regles.flatMap((r) => {
      const chemin = r.slice(r.indexOf(": ") + 2);
      return chemin === "" ? [] : [{ permet: r.startsWith("Allow"), longueur: chemin.length, vise: vise(chemin) }];
    }),
  }));
  return (agent, adresse) => {
    const nommes = groupes.filter((g) => g.agents.includes(agent.toLowerCase()));
    const siens = nommes.length > 0 ? nommes : groupes.filter((g) => g.agents.includes("*"));
    const visent = siens.flatMap((g) => g.regles).filter((r) => r.vise(adresse));
    const longueur = Math.max(...visent.map((r) => r.longueur));
    return visent.length === 0 || visent.some((r) => r.longueur === longueur && r.permet);
  };
}

/** The search engines the site is written for: none is named in robots.txt, each reads the « * » group. */
const MOTEURS = ["Googlebot", "bingbot", "Applebot", "DuckDuckBot", "Qwantbot", "YandexBot"];
/** One page of each family that an index may hold, in both languages: the search engines read them all. */
const PAGES_A_L_INDEX = [
  "/",
  "/ministeres",
  "/societes",
  "/societes/ovh-sas",
  "/pays/etats-unis",
  "/demarches",
  "/territoires",
  "/regions/53-bretagne",
  "/departements/35-ille-et-vilaine",
  "/methode",
  "/radiographie/impots.gouv.fr",
  "/radiographie-de-sovermap",
  "/journal",
  "/mentions-legales",
].flatMap((chemin) => [chemin, chemin === "/" ? "/en" : `/en${chemin}`]);

/**
 * What a robots.txt, indexing open, gets wrong against the policy of the site (lib/robots-ia.ts), group by group: the
 * group of each named robot keeps it out of each of its paths; the « * » group keeps the others out of the paths closed to
 * all, and of nothing else; no search engine is kept out of a page that an index may hold. When the State's sites of the
 * day could not be told from the others, no radiography is closed to the robots that may read some of them (app/robots.ts).
 * In French, each message once.
 */
export function ecartsRobots(texte: string): string[] {
  const ecarts: string[] = [];
  const groupes = groupesRobots(texte);
  const radiographiesOuvertes = !groupes.some(
    (g) => g.agents.includes("*") && g.regles.includes("Disallow: /radiographie/"),
  );
  const attendus = (chemins: readonly string[], etat: boolean) =>
    chemins.filter((c) => !(etat && radiographiesOuvertes && c.endsWith("/radiographie/")));
  for (const { jetons, chemins, etat } of POLITIQUE_ROBOTS) {
    for (const jeton of jetons) {
      const groupe = groupes.find((g) => g.agents.includes(jeton.toLowerCase()));
      if (groupe === undefined) {
        ecarts.push(`robots.txt ne nomme pas ${jeton}`);
        continue;
      }
      for (const chemin of attendus(chemins, etat === true)) {
        if (!groupe.regles.includes(`Disallow: ${chemin}`))
          ecarts.push(`robots.txt n'écarte pas ${jeton} de ${chemin}`);
      }
    }
  }
  const tous = groupes.find((g) => g.agents.includes("*"));
  if (tous === undefined) ecarts.push("robots.txt n'a pas de groupe « * »");
  else {
    const fermes = attendus(CHEMINS_FERMES_A_TOUS, true).map((c) => `Disallow: ${c}`);
    for (const regle of fermes)
      if (!tous.regles.includes(regle)) ecarts.push(`robots.txt n'écarte pas les robots de ${regle.slice(10)}`);
    for (const regle of tous.regles) {
      if (/^Disallow: ./.test(regle) && !fermes.includes(regle))
        ecarts.push(`robots.txt écarte tous les robots de ${regle.slice(10)}`);
    }
  }
  if (groupes.some((g) => g.regles.includes("Disallow: /"))) ecarts.push("robots.txt interdit encore tout");
  const peutLire = lecteurDeRobots(texte);
  for (const moteur of MOTEURS) {
    for (const page of PAGES_A_L_INDEX)
      if (!peutLire(moteur, page)) ecarts.push(`robots.txt ferme ${page} à ${moteur}`);
  }
  return [...new Set(ecarts)];
}
