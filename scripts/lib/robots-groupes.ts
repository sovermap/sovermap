// The groups of a robots.txt (RFC 9309, § 2.1 and 2.2): one or more user-agent lines, then the rules they share. A
// robot follows only the group that names it, or the « * » group: a rule counts only in its own group. Pure. The daily
// check reads it with Node alone (scripts/controle/pages-cles.ts): the import below names its file whole.

import {
  CHEMINS_FERMES_A_TOUS,
  CHEMINS_SANS_ENTRAINEMENT,
  POLITIQUE_ROBOTS,
  radiographiesPermises,
} from "../../lib/robots-ia.ts";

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
 * « Allow » when two are as long; without a rule, it may. Paths are compared as they are written: the percent-encoding
 * that § 2.2.2 undoes first is not, since no rule and no address of the site has any.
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
export const MOTEURS = ["Googlebot", "bingbot", "Applebot", "DuckDuckBot", "Qwantbot", "YandexBot"];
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
  "/radiographie/impots.gouv.fr?utm_source=lettre",
  "/radiographie-de-sovermap",
  "/journal",
  "/mentions-legales",
].flatMap((chemin) => [chemin, chemin === "/" ? "/en" : `/en${chemin}`]);

/** What the « * » group and the robots of an assistant's search may be allowed: a radiography of the State, by its rule. */
const REGLES_PAR_MOTIF: readonly string[] = radiographiesPermises([]);
const REGLE_D_UN_SITE = /^\/\*radiographie\/[a-z0-9_.-]+\$$/;

/**
 * One radiography of the State outside « .gouv.fr », in each language: a site that the sitemap of the radiographies names
 * (/plans/radiographies.xml, which offers them in French only). Those are open by their name, from the day's index, so
 * only the day's own list can say that they are; the English one is open too, for its « noindex » to be read.
 */
function fichesHorsGouv(plan: string): string[] {
  const domaines = [...plan.matchAll(/<loc>https?:\/\/[^/]+\/radiographie\/([^/<]+)<\/loc>/g)].flatMap(
    (m) => m[1] ?? [],
  );
  const domaine = domaines.find((d) => !d.endsWith(".gouv.fr"));
  return domaine === undefined ? [] : CHEMINS_SANS_ENTRAINEMENT.map((debut) => `${debut}${domaine}`);
}

/**
 * What a robots.txt, indexing open, gets wrong against the policy of the site (lib/robots-ia.ts), group by group: each
 * named robot, and the « * » group, is kept out of each of its paths, and of nothing else, and is allowed nothing but the
 * radiographies of the State where the policy says so; no search engine is kept out of a page that an index may hold.
 * `plan`: the sitemap of the radiographies. A file written without the day's list of the State's sites
 * (app/robots.ts), which closes no radiography, is a gap too. In French, each message once.
 */
export function ecartsRobots(texte: string, plan: string): string[] {
  const ecarts: string[] = [];
  const groupes = groupesRobots(texte);
  const politique: typeof POLITIQUE_ROBOTS = [
    ...POLITIQUE_ROBOTS,
    { jetons: ["*"], chemins: CHEMINS_FERMES_A_TOUS, etat: true },
  ];
  for (const { jetons, chemins, etat } of politique) {
    const permise = (chemin: string) =>
      chemin === "/" || (etat === true && (REGLES_PAR_MOTIF.includes(chemin) || REGLE_D_UN_SITE.test(chemin)));
    for (const jeton of jetons) {
      const siens = groupes.filter((g) => g.agents.includes(jeton.toLowerCase()));
      const regles = siens.flatMap((g) => g.regles);
      const qui = jeton === "*" ? "les robots" : jeton;
      if (siens.length === 0) {
        ecarts.push(jeton === "*" ? "robots.txt n'a pas de groupe « * »" : `robots.txt ne nomme pas ${jeton}`);
        continue;
      }
      for (const chemin of chemins)
        if (!regles.includes(`Disallow: ${chemin}`)) ecarts.push(`robots.txt n'écarte pas ${qui} de ${chemin}`);
      for (const regle of regles) {
        const chemin = regle.slice(regle.indexOf(": ") + 2);
        if (regle.startsWith("Allow")) {
          if (!permise(chemin))
            ecarts.push(
              `robots.txt ouvre ${chemin} à ${jeton === "*" ? "tous les robots" : jeton}, hors de la politique`,
            );
        } else if (chemin !== "" && !chemins.includes(chemin)) {
          ecarts.push(`robots.txt écarte ${jeton === "*" ? "tous les robots" : jeton} de ${chemin}`);
        }
      }
    }
  }
  if (groupes.some((g) => g.regles.includes("Disallow: /"))) ecarts.push("robots.txt interdit encore tout");
  const fiches = fichesHorsGouv(plan);
  if (fiches.length === 0) ecarts.push("/plans/radiographies.xml ne donne aucune fiche de l'État hors .gouv.fr");
  const peutLire = lecteurDeRobots(texte);
  for (const moteur of MOTEURS) {
    for (const page of [...PAGES_A_L_INDEX, ...fiches])
      if (!peutLire(moteur, page)) ecarts.push(`robots.txt ferme ${page} à ${moteur}`);
  }
  return [...new Set(ecarts)];
}
