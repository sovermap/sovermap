// Deletes ONE deployment of the project sovermap by its id (a preview once checked, a cancelled or failed one), after
// checking through Vercel's API that it belongs to this very project and is not the production (the owner's rule:
// one by one, by their id, never « vercel remove sovermap »). Prints codes and checks only.
// From the repository's root, with the project's token in .env.local (never shown):
//   node --env-file=.env.local scripts/entretien/supprimer-deploiement.mjs <dpl_…>
import { readFileSync } from "node:fs";

const id = process.argv[2] ?? "";
if (!/^dpl_[A-Za-z0-9]+$/.test(id)) {
  console.log("supprimer-deploiement : identifiant dpl_… attendu");
  process.exit(2);
}
const jeton = process.env.VERCEL_TOKEN ?? "";
if (jeton === "") {
  console.log("supprimer-deploiement : VERCEL_TOKEN absent");
  process.exit(1);
}
const projet = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
const url = `https://api.vercel.com/v13/deployments/${id}?teamId=${encodeURIComponent(projet.orgId)}`;
const appel = async (methode) => {
  const r = await fetch(url, { method: methode, headers: { Authorization: `Bearer ${jeton}` } });
  let j = null;
  try {
    j = await r.json();
  } catch {
    j = null;
  }
  return { code: r.status, j };
};
const vu = await appel("GET");
const memeProjet = vu.j?.projectId === projet.projectId;
const cible = vu.j?.target ?? "preview";
console.log(
  `lecture : HTTP ${vu.code} ; projet sovermap : ${memeProjet} ; cible : ${cible} ; état : ${vu.j?.readyState ?? "?"}`,
);
if (vu.code !== 200 || !memeProjet || cible === "production") {
  console.log("supprimer-deploiement : refus (autre projet, production, ou lecture impossible)");
  process.exit(1);
}
const rm = await appel("DELETE");
console.log(`suppression : HTTP ${rm.code} ; état : ${rm.j?.state ?? "?"}`);
process.exit(rm.code === 200 ? 0 : 1);
