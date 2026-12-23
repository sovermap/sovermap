// npx tsx scripts/audit-pages.ts <build folder> <data folder>: every page that « next build » prepared, checked together
// (scripts/lib/audit-pages.ts): titles, addresses, versions, structured data, links, sitemaps, robots.txt. Prints each
// defect, and ends with 1 when there is one. The same check runs on the made-up data in the CI (e2e-site/construction.spec.ts).
import { ecartsDuSite, estALIndex, pagesSansLien } from "./lib/audit-pages";
import { lireConstruction } from "./lib/construction";

const [dossier, donnees] = process.argv.slice(2);
if (dossier === undefined || donnees === undefined) {
  console.error("Usage : npx tsx scripts/audit-pages.ts <dossier de la construction> <dossier des données publiées>");
  process.exit(2);
}
const site = lireConstruction(dossier, donnees);
const pages = [...site.pages.values()];
const ecarts = ecartsDuSite(site);
for (const e of ecarts) console.log(e);
const seules = pagesSansLien(site);
if (seules.length > 0)
  console.log(`Pages ouvertes à l’index sans aucun lien d’une page préparée : ${seules.join(", ")}`);
console.log(
  `${pages.length} pages préparées, dont ${pages.filter(estALIndex).length} ouvertes à l’index ; ${pages.reduce((n, p) => n + p.liens.length, 0)} liens ; ${ecarts.length} défauts.`,
);
if (ecarts.length > 0) process.exitCode = 1;
