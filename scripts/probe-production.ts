// npm run probe:prod -- --url <origin> [--commit <sha>] [--wait <seconds>] [--porte-ouverte] [--indexation-ouverte]
//                       [--alias <origin>]…
// The deployed site as a stranger and a robot see it:
//   1. it serves the expected commit (meta « sovermap-version »), waiting up to --wait seconds;
//   2. the security headers of cahier §6, and a CSP without any third party;
//   3. until indexing opens (unless --indexation-ouverte): X-Robots-Tag and meta robots noindex, robots.txt that
//      forbids everything, the empty sitemap; after: the robots policy of robots.txt (lib/robots-ia.ts);
//   4. until the launch (unless --porte-ouverte): the closed production door at every address of lib/porte.ts: the waiting
//      page at the root, the 404 page everywhere else, the English pages included, and
//      nowhere a sign of data; after: the clean addresses, and the English pages named by the French ones (plan K);
//   5. no source map, no cookie, nothing served that must not be (/.env, /.git), a real 404;
//   6. each --alias (www, http, the project's default address) sends to the same page of the origin,
//      by permanent redirects (308), in two hops at most.
// The two switches of the site are separate (SITE_PUBLIC, then SITE_INDEXING), and so are the two options.
// Politeness: one pass at a time, at least one second between two requests. When
// Vercel answers with its « Security Checkpoint » (403, x-vercel-mitigated: challenge), the probe stops at once and
// exits with code 3: neither green nor red; the same list is then asked in Edge (npm run porte:navigateur), and the
// probe runs again at least 30 minutes later.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { ANCIENNES_ADRESSES } from "../lib/anciennes-adresses";
import { LANGUES, chemin } from "../lib/i18n/langue";
import { ADRESSES_PORTE } from "../lib/porte";
import { lireIndexCommunes } from "../lib/territoires-recherche";
import { PASSAGES_DU_PARE_FEU, REFUS_DU_PARE_FEU, REFUS_DU_PARE_FEU_PAR_AGENT } from "../lib/robots-ia";
import { CHEMIN_CLE_INDEXNOW, CLE_INDEXNOW } from "../lib/indexnow";
import { hsts } from "../lib/security/headers";
import { FICHE_A_LA_DEMANDE, FICHE_PREPAREE, FICHE_PREPAREE_EN_FRANCAIS } from "./lib/fiches-controle";
import { ecartPareFeu, ecartPassage, ecartsPorte } from "./lib/porte-controle";
import { ecartPageFusionnee, ecartRedirection } from "./lib/redirections";
import { ecartsMentions, MENTIONS } from "./lib/mentions-controle";
import { ecartsReponses, PAGES_DE_REPONSES } from "./lib/reponses-controle";
import { ecartsRobots } from "./lib/robots-groupes";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: process.env["SOVERMAP_PRODUCTION_URL"] ?? "" },
    commit: { type: "string" },
    // The commit of « donnees » the prepared pages must come from (deploiement.yml).
    donnees: { type: "string", default: "" },
    wait: { type: "string", default: "0" },
    "porte-ouverte": { type: "boolean", default: false },
    "indexation-ouverte": { type: "boolean", default: false },
    alias: { type: "string", multiple: true, default: [] },
  },
});

class ProbeFailure extends Error {}
class VercelCheckpoint extends Error {}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** At least one second between two requests to the site. */
const ESPACEMENT_MS = 1_000;
let derniereRequete = 0;

async function get(
  url: string,
  headers?: Readonly<Record<string, string>>,
  redirect: "manual" | "follow" = headers === undefined ? "manual" : "follow",
  method = "GET",
): Promise<{ status: number; text: string; headers: Headers }> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const attente = derniereRequete + ESPACEMENT_MS - Date.now();
    if (attente > 0) await pause(attente);
    derniereRequete = Date.now();
    try {
      // A request that carries headers imitates an internal navigation of Next.js, which may be redirected once to add
      // its `_rsc` check: it follows redirects, unless told otherwise (the firewall's requests see the first answer,
      // as in the browser script); every other request sees the first answer. A method other than GET is one of the
      // firewall's requests (REFUS_DU_PARE_FEU).
      const response = await fetch(url, { cache: "no-store", redirect, headers: { ...headers }, method });
      if (response.status === 403 && response.headers.get("x-vercel-mitigated") === "challenge") {
        // Where, said whole: the method, the path and the query (a challenge on « OPTIONS / » is not one on the home).
        const ou = new URL(url);
        throw new VercelCheckpoint(`${method === "GET" ? "" : `${method} `}${ou.pathname}${ou.search}`);
      }
      return { status: response.status, text: await response.text(), headers: response.headers };
    } catch (error) {
      if (error instanceof VercelCheckpoint) throw error;
      lastError = error;
      await pause(2_000);
    }
  }
  throw lastError;
}

const servedVersion = (html: string) => html.match(/<meta name="sovermap-version" content="([^"]*)"/)?.[1] ?? null;

/** One hop of a redirect, by the same polite request as every other. */
const saut = async (adresse: string) => {
  const reponse = await get(adresse);
  return { status: reponse.status, location: reponse.headers.get("location") };
};

/** The gaps found so far: a checkpoint of Vercel met later never hides them. */
const problems: string[] = [];

async function main() {
  const origin = (values.url ?? "").replace(/\/$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(origin))
    throw new ProbeFailure("--url attend une origine https (ou SOVERMAP_PRODUCTION_URL).");
  const commit = (
    values.commit ??
    process.env["GITHUB_SHA"] ??
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" })
  )
    .trim()
    .slice(0, 7)
    .toLowerCase();
  const waitSeconds = Number(values.wait);
  if (!Number.isFinite(waitSeconds) || waitSeconds < 0) throw new ProbeFailure("--wait attend un nombre de secondes.");
  const porteOuverte = values["porte-ouverte"] === true;
  const indexationOuverte = values["indexation-ouverte"] === true;
  const alias = values.alias ?? [];
  if (alias.some((a) => !/^https?:\/\/[a-z0-9.-]+\/?$/i.test(a)))
    throw new ProbeFailure("--alias attend des origines http ou https.");

  // 1. The expected commit, and, behind an open door, the pages prepared from the expected publication: a deployment
  // for new data alone keeps the commit.
  const donnees = porteOuverte && /^[0-9a-f]{40}$/.test(values.donnees ?? "") ? `data-donnees="${values.donnees}"` : "";
  const aJour = (texte: string) => servedVersion(texte) === commit && texte.includes(donnees);
  const deadline = Date.now() + waitSeconds * 1000;
  let home = await get(`${origin}/`);
  while (!aJour(home.text) && Date.now() < deadline) {
    console.log(`probe:prod : la production sert ${servedVersion(home.text) ?? "?"}, en attente de ${commit}…`);
    await pause(20_000);
    home = await get(`${origin}/`);
  }
  if (donnees !== "") {
    for (const chemin of ["/", "/en"]) {
      const page = chemin === "/" ? home : await get(`${origin}${chemin}`);
      if (!page.text.includes(donnees)) problems.push(`${chemin} ne vient pas de la dernière publication attendue`);
    }
  }
  if (home.status !== 200) problems.push(`/ répond ${home.status}`);
  if (servedVersion(home.text) !== commit)
    problems.push(`la production sert ${servedVersion(home.text) ?? "?"}, pas ${commit}`);

  // 2. Security headers.
  const h = home.headers;
  const csp = h.get("content-security-policy") ?? "";
  if (!csp.includes("default-src 'self'") || !csp.includes("frame-ancestors 'none'"))
    problems.push("CSP absente ou incomplète");
  if (/https?:\/\//.test(csp)) problems.push("la CSP autorise un autre domaine");
  // Exactly one HSTS header (two would read here as one value joined by a comma), with the value of the door's state.
  const hstsAttendu = hsts(porteOuverte);
  if (h.get("strict-transport-security") !== hstsAttendu) {
    problems.push(`HSTS : « ${h.get("strict-transport-security") ?? "absent"} », pas « ${hstsAttendu} »`);
  }
  if (h.get("x-content-type-options") !== "nosniff") problems.push("nosniff absent");
  if (h.get("x-frame-options") !== "DENY") problems.push("X-Frame-Options absent");
  if (h.get("referrer-policy") !== "same-origin") {
    problems.push(`Referrer-Policy : « ${h.get("referrer-policy") ?? "absente"} », pas « same-origin »`);
  }
  if (h.get("cross-origin-opener-policy") !== "same-origin") problems.push("COOP absente");
  if (h.get("cross-origin-resource-policy") !== "same-origin") problems.push("CORP absente");
  if (!(h.get("permissions-policy") ?? "").includes("camera=()"))
    problems.push("Permissions-Policy absente ou ouverte");
  if (h.get("set-cookie")) problems.push("un cookie est posé");

  // 3. Closed to search engines until indexing opens.
  if (!indexationOuverte) {
    if (!(h.get("x-robots-tag") ?? "").includes("noindex")) problems.push("en-tête X-Robots-Tag noindex absent");
    if (!/<meta name="robots" content="noindex, ?nofollow"/.test(home.text))
      problems.push("balise robots noindex absente");
    const robots = await get(`${origin}/robots.txt`);
    if (robots.status !== 200 || !/^Disallow:\s*\/\s*$/m.test(robots.text))
      problems.push("robots.txt n'interdit pas tout");
    const sitemap = await get(`${origin}/sitemap.xml`);
    if (/<url>|<sitemap>/i.test(sitemap.text)) problems.push("le plan du site n'est pas vide");
  } else {
    // The robots policy (lib/robots-ia.ts), each rule in its own group, and the pages an index may hold open to the engines.
    const robots = await get(`${origin}/robots.txt`);
    if (robots.status !== 200) problems.push(`robots.txt répond ${robots.status}`);
    const plan = await get(`${origin}/plans/radiographies.xml`);
    problems.push(...ecartsRobots(robots.text, plan.text));
  }

  // 4. The closed production door, at every address of its list.
  if (!porteOuverte) {
    for (const adresse of ADRESSES_PORTE) {
      const reponse = await get(`${origin}${adresse.chemin}`, adresse.entetes);
      problems.push(
        ...ecartsPorte(adresse, {
          status: reponse.status,
          contentType: reponse.headers.get("content-type") ?? "",
          texte: reponse.text,
          origine: origin,
        }),
      );
    }
  }

  // security.txt answers in both states (behind a closed door, among the addresses above).
  if (porteOuverte) {
    const adresse = ADRESSES_PORTE.find((a) => a.attendu === "security-txt");
    if (adresse === undefined) problems.push("security.txt manque à la liste de la porte");
    else {
      const reponse = await get(`${origin}${adresse.chemin}`);
      problems.push(
        ...ecartsPorte(adresse, {
          status: reponse.status,
          contentType: reponse.headers.get("content-type") ?? "",
          texte: reponse.text,
          origine: origin,
        }),
      );
    }
    // Behind an open door, the legal notices name the publisher, and stay out of the indexes, in both languages.
    for (const page of MENTIONS) {
      const mentions = await get(`${origin}${page.chemin}`);
      problems.push(
        ...ecartsMentions(
          { status: mentions.status, texte: mentions.text, robots: mentions.headers.get("x-robots-tag") },
          indexationOuverte,
          page,
        ),
      );
    }
    // Behind an open door, IndexNow's key (H.5: the engines read it before taking the changed addresses) and llms.txt
    // (E.4: one sentence until indexing opens, then the day's whole files).
    const cle = await get(`${origin}${CHEMIN_CLE_INDEXNOW}`);
    if (cle.status !== 200 || cle.text.trim() !== CLE_INDEXNOW) {
      problems.push(`${CHEMIN_CLE_INDEXNOW} répond ${cle.status}, sans la clé IndexNow`);
    }
    const llms = await get(`${origin}/llms.txt`);
    if (
      llms.status !== 200 ||
      !/^text\/plain/i.test(llms.headers.get("content-type") ?? "") ||
      !llms.text.startsWith("# Sovermap")
    ) {
      problems.push(`/llms.txt répond ${llms.status}, pas le texte de Sovermap`);
    } else if (indexationOuverte !== llms.text.includes("/releases/download/donnees-courant/")) {
      problems.push(`/llms.txt ${indexationOuverte ? "ne donne pas" : "donne déjà"} les fichiers du jour`);
    } else if (indexationOuverte && !llms.text.includes("## Le chiffre du jour")) {
      // The day's figure is read from the data; without it the file is served and never kept.
      problems.push("/llms.txt ne donne pas le chiffre du jour");
    }
    // llms-full.txt: the main pages in one static text, French then English; before indexing opens, the
    // same sentence as llms.txt. It holds no figure of the day, and llms.txt cites it once indexing is open.
    const complet = await get(`${origin}/llms-full.txt`);
    if (
      complet.status !== 200 ||
      !/^text\/plain/i.test(complet.headers.get("content-type") ?? "") ||
      !complet.text.startsWith("# Sovermap")
    ) {
      problems.push(`/llms-full.txt répond ${complet.status}, pas le texte de Sovermap`);
    } else if (
      indexationOuverte !== (complet.text.includes("\n## Français\n") && complet.text.includes("\n## English\n"))
    ) {
      problems.push(`/llms-full.txt ${indexationOuverte ? "ne donne pas" : "donne déjà"} les pages de fond`);
    } else if (indexationOuverte && !llms.text.includes("/llms-full.txt)")) {
      problems.push("/llms.txt ne cite pas /llms-full.txt");
    }
    if (/mentions-legales|mentions légales|legal notice/i.test(complet.text)) {
      problems.push("/llms-full.txt nomme les mentions légales, que les robots d'IA ne lisent pas");
    }
    // The pages of answers: the questions and « Citer », in both languages.
    for (const page of PAGES_DE_REPONSES) {
      const reponses = await get(`${origin}${page.chemin}`);
      problems.push(...ecartsReponses({ status: reponses.status, texte: reponses.text }, page, indexationOuverte));
    }
  }

  // The old addresses of the merged pages: a permanent redirect (301) to the section that took their
  // place, in both languages, behind an open door only.
  if (porteOuverte) {
    for (const ancienne of ANCIENNES_ADRESSES) {
      for (const langue of LANGUES) {
        const depart = chemin(langue, ancienne.de);
        const reponse = await get(`${origin}${depart}`);
        const ecart = ecartPageFusionnee(
          depart,
          chemin(langue, ancienne.vers),
          { status: reponse.status, location: reponse.headers.get("location") },
          origin,
        );
        if (ecart !== null) problems.push(ecart);
      }
    }
  }

  // The search folders (05/12/2026): no page lives there, only the index; behind an open door they answer the 404 page,
  // never the platform's 500 (lib/porte.ts, REECRITURES_DOSSIER_DE_RECHERCHE).
  if (porteOuverte) {
    // The same check as the closed door's « introuvable »: the 404 page itself, with its title and no sign of data.
    for (const chemin of ["/recherche", "/en/recherche"]) {
      const adresse = ADRESSES_PORTE.find((a) => a.chemin === chemin);
      if (adresse === undefined) {
        problems.push(`${chemin} manque à la liste de la porte`);
        continue;
      }
      const dossier = await get(`${origin}${chemin}`);
      problems.push(
        ...ecartsPorte(adresse, {
          status: dossier.status,
          contentType: dossier.headers.get("content-type") ?? "",
          texte: dossier.text,
          origine: origin,
        }),
      );
    }
  }

  // The clean addresses (G.9): behind an open door, the Radiographie of a State site under .gouv.fr is prepared at build
  // and ignores a made-up key (the same page, from the same file); its Expert view is the one address of it computed on
  // demand, which the routing sends the key « mode » to (lib/vues.ts): a value that is not « expert » answers a 308 to the
  // page's own address, and « expert » the Expert view itself (each would be a new entry of the CDN). Any other domain
  // is rendered on demand: a made-up key answers a 308 to the page's own address before any read, never the page again.
  // A listed site under another name is prepared in French and rendered on demand in English: one answer of each kind.
  if (porteOuverte) {
    for (const prefixe of ["", "/en"]) {
      const prepare = `${prefixe}/radiographie/${FICHE_PREPAREE}`;
      const sale = await get(`${origin}${prepare}?sonde=1`);
      if (sale.status !== 200)
        problems.push(
          `${prepare}?sonde=1 répond ${sale.status}, pas la page préparée (ou domaine absent des données du jour)`,
        );
      const simple = await get(`${origin}${prepare}?mode=simple`);
      const cible = simple.headers.get("location") ?? "";
      if (
        simple.status !== 308 ||
        new URL(cible, origin).pathname !== prepare ||
        new URL(cible, origin).search !== ""
      ) {
        problems.push(`${prepare}?mode=simple répond ${simple.status}, pas une redirection vers ${prepare}`);
      }
      const expert = await get(`${origin}${prepare}?mode=expert`);
      if (expert.status !== 200) problems.push(`${prepare}?mode=expert répond ${expert.status}, pas la vue experte`);
      const aLaDemande = `${prefixe}/radiographie/${FICHE_A_LA_DEMANDE}`;
      const autre = await get(`${origin}${aLaDemande}?sonde=1`);
      const versLUnique = autre.headers.get("location") ?? "";
      if (
        autre.status !== 308 ||
        new URL(versLUnique, origin).pathname !== aLaDemande ||
        new URL(versLUnique, origin).search !== ""
      ) {
        problems.push(`${aLaDemande}?sonde=1 répond ${autre.status}, pas une redirection vers ${aLaDemande}`);
      }
      const cherchee = `${prefixe}/radiographie/${FICHE_PREPAREE_EN_FRANCAIS}?sonde=1`;
      const attendu = prefixe === "" ? 200 : 308;
      const recue = await get(`${origin}${cherchee}`);
      if (recue.status !== attendu) problems.push(`${cherchee} répond ${recue.status}, pas ${attendu}`);
    }
    // The index of the communes of the territories' map (chantier 4; the browser loads it at the first search): JSON, in
    // the format the browser checks, with the day's communes (the whole of France has about 20 000 of them).
    const communes = await get(`${origin}/territoires/communes.json`);
    let lues: ReturnType<typeof lireIndexCommunes> = null;
    try {
      lues = lireIndexCommunes(JSON.parse(communes.text));
    } catch {
      // Not JSON: reported below.
    }
    if (
      communes.status !== 200 ||
      !/^application\/json/i.test(communes.headers.get("content-type") ?? "") ||
      lues === null ||
      lues.communes.length < 1000
    ) {
      problems.push(`/territoires/communes.json répond ${communes.status}, pas l'index des communes`);
    }
    // An encoded segment never reaches its page (lib/porte.ts, REECRITURE_ENCODEE and its English twin): the door's 404.
    for (const chemin of ["/pays/%65tats-unis", "/en/pays/%65tats-unis"]) {
      const encodee = await get(`${origin}${chemin}`);
      if (encodee.status !== 404) problems.push(`${chemin} répond ${encodee.status}, pas 404`);
    }
    // The English pages (plan K): the English home page answers in English, and the French one names it (hreflang).
    const anglaise = await get(`${origin}/en`);
    if (anglaise.status !== 200 || !/<html lang="en"/.test(anglaise.text)) {
      problems.push(`/en répond ${anglaise.status}, pas la page d'accueil anglaise`);
    }
    if (!/<link rel="alternate" hrefLang="en" href="[^"]*\/en"/i.test(home.text)) {
      problems.push("/ ne nomme pas sa version anglaise (hreflang)");
    }
  }

  // The named keys that Next.js cleans before a page, each a new entry of the CDN, and the methods that the CDN does
  // not keep: the firewall's permanent rule refuses them, whatever the door (I.0 bis, lib/robots-ia.ts): a 403 of the
  // firewall, never the page again. The browser script of the door's list asks the same requests (REFUS_DU_PARE_FEU)
  // and judges them the same way.
  for (const adresse of [...REFUS_DU_PARE_FEU, ...REFUS_DU_PARE_FEU_PAR_AGENT]) {
    const refus = await get(`${origin}${adresse.chemin}`, adresse.entetes, "manual", adresse.methode);
    const ecart = ecartPareFeu(adresse, refus.status, refus.headers.get("x-vercel-mitigated"));
    if (ecart !== null) problems.push(ecart);
  }
  // And the site's own requests that the rule must let through, in both states of the door: a navigation of Next.js and
  // a HEAD (PASSAGES_DU_PARE_FEU).
  for (const adresse of PASSAGES_DU_PARE_FEU) {
    const passage = await get(`${origin}${adresse.chemin}`, adresse.entetes, "manual", adresse.methode);
    const ecart = ecartPassage(adresse, passage.status, passage.headers.get("x-vercel-mitigated"));
    if (ecart !== null) problems.push(ecart);
  }

  // 5. No source map, nothing private served, a real 404.
  const scripts = [...home.text.matchAll(/<script[^>]+src="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1] ?? "");
  for (const src of scripts.slice(0, 5)) {
    const map = await get(`${origin}${src}.map`);
    if (map.status === 200) problems.push(`carte de sources servie : ${src}.map`);
  }
  for (const route of ["/.env", "/.env.local", "/.git/config", "/.git/HEAD"]) {
    const page = await get(`${origin}${route}`);
    if (page.status === 200) problems.push(`${route} est servi`);
  }
  const missing = await get(`${origin}/page-qui-n-existe-pas`);
  if (missing.status !== 404) problems.push(`une page inconnue répond ${missing.status}, pas 404`);

  // 6. The other addresses of the site send to the origin, the path kept.
  for (const autre of alias) {
    for (const chemin of ["/", "/methode"]) {
      const ecart = await ecartRedirection(`${autre.replace(/\/$/, "")}${chemin}`, `${origin}${chemin}`, saut);
      if (ecart !== null) problems.push(ecart);
    }
  }

  if (problems.length > 0) {
    for (const problem of problems) console.error(`probe:prod : ${problem}`);
    throw new ProbeFailure(`${problems.length} écart(s).`);
  }
  const etat = [
    indexationOuverte ? "indexation ouverte" : "fermé à l'indexation",
    porteOuverte ? "porte ouverte" : `porte fermée sur ${ADRESSES_PORTE.length} adresses`,
    ...(alias.length > 0 ? [`${alias.length} autre(s) adresse(s) redirigée(s)`] : []),
  ].join(", ");
  console.log(
    `probe:prod : OK (${origin}) : commit ${commit}, en-têtes de sécurité, ${etat}, aucune carte de sources, aucun cookie, fichiers privés non servis, 404.`,
  );
}

main().catch((error: unknown) => {
  if (error instanceof VercelCheckpoint && problems.length > 0) {
    for (const problem of problems) console.error(`probe:prod : ${problem}`);
    console.error(
      `probe:prod : ÉCHEC : ${problems.length} écart(s) trouvé(s) avant le « Security Checkpoint » de Vercel (à ${error.message}).`,
    );
    process.exit(1);
  }
  if (error instanceof VercelCheckpoint) {
    console.error(
      `probe:prod : NON CONCLUANT : Vercel répond par son « Security Checkpoint » (403, x-vercel-mitigated: challenge) à ${error.message}. ` +
        "Ni vert ni rouge : passer toute la liste dans Edge (npm run porte:navigateur), puis relancer ce contrôle au moins 30 minutes plus tard.",
    );
    process.exit(3);
  }
  console.error(error instanceof ProbeFailure ? `probe:prod : ÉCHEC : ${error.message}` : error);
  process.exit(1);
});
