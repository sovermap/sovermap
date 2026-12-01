// IndexNow (brief of chantier 3, H.5): sends to the engines that share IndexNow the addresses of the site's sitemap
// changed since yesterday (TOUT=true: every address, once, at the opening). Nothing is sent while the sitemap is empty:
// the site closed to indexing (lib/porte.ts). Plain Node.js, no dependency, no token; it prints counts and HTTP codes.
//   node scripts/indexnow/envoyer.mjs
import { readdirSync, readFileSync } from "node:fs";
import { aEnvoyer, corps, issue, lots, ORIGINE, pagesDe, plansDe, POINT_D_ENTREE, veille } from "./regles.mjs";

const version = JSON.parse(readFileSync("package.json", "utf8")).version;
// The same address as ADRESSE_DU_PROJET (pipeline/sources.ts; a test compares the two). IndexNow asks no one but the
// site while its sitemap is empty (the door closed): its agent reaches the engines only once that page answers.
const AGENT = `Sovermap-bot/${version} (+https://sovermap.com/methode)`;
const tout = process.env.TOUT === "true";

// The key: the one file of public/ named after its own content (lib/indexnow.ts, tests/securite-txt.test.ts).
const cles = readdirSync("public").filter(
  (f) => /^[a-z0-9]{32}\.txt$/.test(f) && readFileSync(`public/${f}`, "utf8").trim() === f.slice(0, -4),
);
if (cles.length !== 1) {
  console.log(`IndexNow : ${cles.length} fichier(s) de clé dans public/, 1 attendu ; rien n'est envoyé.`);
  process.exit(1);
}
const cle = cles[0].slice(0, -4);

// At least one second between two requests to the same host, the site's and IndexNow's (CLAUDE.md), counted from one
// start to the next on the monotonic clock: a timer may fire a few milliseconds early, so the wait loops until the
// second has passed (the second review of PR 9).
const derniere = new Map();
async function attendreSonTour(adresse) {
  const hote = new URL(adresse).host;
  const permis = (derniere.get(hote) ?? -Infinity) + 1000;
  while (performance.now() < permis) {
    await new Promise((resolve) => setTimeout(resolve, permis - performance.now() + 1));
  }
  derniere.set(hote, performance.now());
}

// The sitemaps answer 200 themselves: a redirect would be followed at once, without its pause, so none is followed.
async function lire(adresse) {
  await attendreSonTour(adresse);
  const r = await fetch(adresse, { headers: { "User-Agent": AGENT }, redirect: "error" });
  if (!r.ok) throw new Error(`${adresse} répond ${r.status}`);
  return r.text();
}

const plans = plansDe(await lire(`${ORIGINE}/sitemap.xml`));
if (plans.length === 0) {
  console.log("IndexNow : le plan du site est vide (le site est fermé à l'indexation) : rien à envoyer.");
  process.exit(0);
}
const pages = [];
for (const plan of plans) pages.push(...pagesDe(await lire(plan)));
const depuis = veille(new Date());
const adresses = aEnvoyer(pages, depuis, tout);
console.log(
  `IndexNow : ${pages.length} page(s) au plan du site ; ${adresses.length} à envoyer (${tout ? "toutes" : `changées depuis le ${depuis}`}).`,
);
let echec = false;
for (const [i, lot] of lots(adresses).entries()) {
  await attendreSonTour(POINT_D_ENTREE);
  const r = await fetch(POINT_D_ENTREE, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8", "User-Agent": AGENT },
    body: JSON.stringify(corps(lot, cle)),
  });
  const verdict = issue(r.status);
  console.log(`envoi ${i + 1} : ${lot.length} adresse(s), HTTP ${r.status} (${verdict})`);
  if (verdict === "échec") echec = true;
  // Asked to wait (429): the batches left are not sent, and the run ends red. They go again only by hand (the opening's
  // « every address », or a run on the same day): the next evening's run sends the pages changed since its own day
  // before, so a page left by this run is not sent again on its own (the reviews of PR 9).
  if (verdict === "plus tard") {
    console.log("IndexNow : le point d'entrée demande d'attendre ; les lots restants ne partent pas : à relancer plus tard.");
    echec = true;
    break;
  }
}
if (echec) process.exitCode = 1;
