// Deletes ONE deployment of the project sovermap by its id, after checking through Vercel's API that the linked project
// is sovermap and that the deployment belongs to it (the owner's rule: one by one, by their id, never
// « vercel remove sovermap »). Prints codes and checks only; an error, by its code only (never a path).
//   - A PREVIEW (once checked, or cancelled, or failed): never the production, neither its target nor one of its
//     addresses among its aliases, as recorded and as they are now.
//   - With --ancienne-production, an OLD PRODUCTION deployment (the owner's rule of 09/12/2026, authorisation 45): never
//     the current production nor the three successful ones before it (the way back in an emergency), never one that
//     still carries an address now (read from Vercel; the addresses a record keeps from the past do not count).
// From the repository's root, with the project's token in .env.local (never shown):
//   node --env-file=.env.local scripts/entretien/supprimer-deploiement.mjs [--ancienne-production] <dpl_…>
import { readFileSync } from "node:fs";
import {
  aliasDeProduction,
  PROJET,
  productionsGardees,
  suppressionAncienneRefusee,
  suppressionRefusee,
} from "../lib/vercel-cli.mjs";

async function principal() {
  const ancienne = process.argv[2] === "--ancienne-production";
  const id = (ancienne ? process.argv[3] : process.argv[2]) ?? "";
  if (!/^dpl_[A-Za-z0-9]+$/.test(id) || process.argv.length > (ancienne ? 4 : 3)) {
    console.log("supprimer-deploiement : [--ancienne-production] puis un identifiant dpl_… attendus");
    return 2;
  }
  const jeton = process.env.VERCEL_TOKEN ?? "";
  if (jeton === "") {
    console.log("supprimer-deploiement : VERCEL_TOKEN absent");
    return 1;
  }
  const projet = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
  const equipe = `teamId=${encodeURIComponent(String(projet.orgId ?? ""))}`;
  const appel = async (methode, chemin, requete = "") => {
    const r = await fetch(`https://api.vercel.com${chemin}?${equipe}${requete === "" ? "" : `&${requete}`}`, {
      method: methode,
      headers: { Authorization: `Bearer ${jeton}` },
    });
    let j = null;
    try {
      j = await r.json();
    } catch {
      j = null;
    }
    return { code: r.status, j };
  };
  // The project the link names must be sovermap, read from Vercel itself.
  const lie = await appel("GET", `/v9/projects/${encodeURIComponent(String(projet.projectId ?? ""))}`);
  const vu = await appel("GET", `/v13/deployments/${id}`);
  // Its aliases as they are now: a production address set later on a preview would not be in the record above.
  const alias = await appel("GET", `/v2/deployments/${id}/aliases`);
  const actuels = Array.isArray(alias.j?.aliases) ? alias.j.aliases.map((a) => a?.alias) : null;
  let refus;
  if (lie.j?.name !== PROJET) {
    refus = "le projet lié n'est pas sovermap";
  } else if (ancienne) {
    const liste = await appel(
      "GET",
      "/v6/deployments",
      `projectId=${encodeURIComponent(String(projet.projectId ?? ""))}&target=production&state=READY&limit=100`,
    );
    const gardees = liste.code === 200 ? productionsGardees(liste.j) : null;
    // The production the project names now is kept by its id too, besides its addresses (a promoted old one).
    const courante = lie.j?.targets?.production?.id;
    if (gardees !== null && typeof courante === "string") gardees.push(courante);
    refus =
      typeof courante === "string"
        ? suppressionAncienneRefusee(vu.j, projet.projectId, gardees, alias.code === 200 ? actuels : null)
        : "production en cours illisible";
  } else {
    refus =
      suppressionRefusee(vu.j, projet.projectId) ??
      (alias.code !== 200 || actuels === null
        ? "ses adresses sont illisibles"
        : aliasDeProduction(actuels)
          ? "une adresse de la production"
          : null);
  }
  console.log(
    `lecture : HTTP ${vu.code} ; cible : ${vu.code === 200 ? (vu.j?.target ?? "preview") : "?"} ; état : ${vu.j?.readyState ?? "?"} ; refus : ${refus ?? "aucun"}`,
  );
  if (vu.code !== 200 || refus !== null) {
    console.log("supprimer-deploiement : rien n'est supprimé");
    return 1;
  }
  const rm = await appel("DELETE", `/v13/deployments/${id}`);
  console.log(`suppression : HTTP ${rm.code} ; état : ${rm.j?.state ?? "?"}`);
  return rm.code === 200 ? 0 : 1;
}

// An error by its code only: its message or its stack could show a user's folder.
principal().then(
  (code) => process.exit(code),
  (e) => {
    console.log(`supprimer-deploiement : erreur (${e?.code ?? e?.name ?? "inconnue"})`);
    process.exit(1);
  },
);
