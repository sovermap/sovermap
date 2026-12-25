// What new marks would change among the State's sites: the web name, the name servers and the mail servers, since each of
// the three has its published figure. Counted on the records of the last published day, with the tables of each side.
import type { EnregistrementNom, Hote } from "../../pipeline/publication";
import { type Niveau, niveauMin } from "../../pipeline/types";
import type { Jour } from "../historique/lire";
import { type Referentiels, type Verdict, verdictDe } from "../historique/rejouer";

/**
 * The verdict of one server from the networks that its record gives. Its record says neither the level of each network nor
 * the control resolver's answer: both are taken as sure, the same on the two sides, so only the tables can make a
 * difference. A server whose level was already held lower for another reason may then be counted: the count can be too
 * high, never too low.
 */
function verdictDuServeur(as: readonly number[], tables: Referentiels): Verdict | null {
  const fiche = {
    nom: "serveur.example",
    etat: "ok",
    cname: [],
    cdn: null,
    reseaux: as.map((n) => ({ as: n, plage: null, niveau: "confirmé" as const })),
    familleEnEchec: null,
    controle: { resolveur: "publie", accord: true },
  };
  return verdictDe(fiche as unknown as EnregistrementNom, tables);
}

/** The verdict of a domain's servers together: the farthest seat wins, at the best of its proofs (docs/methode.md, § 6). */
function verdictDesServeurs(hotes: readonly Hote[], serveur: (as: readonly number[]) => Verdict | null): string {
  const lus = hotes.filter((h) => h.etat !== "echec").map((h) => serveur(h.as));
  const loin = lus.flatMap((v) => (v?.horsUE === true ? [v.niveau] : []));
  const ordre: Niveau[] = ["confirmé", "probable", "non déterminé"];
  if (loin.length > 0) return `hors UE, ${ordre.find((n) => loin.includes(n))}`;
  if (lus.length === 0 || lus.some((v) => v?.horsUE !== false)) return "non déterminé";
  return `UE, ${niveauMin(...lus.map((v) => v?.niveau ?? "non déterminé"))}`;
}

/** The State's sites one of whose three verdicts is another one with the tables `apres`. */
export function sitesTouches(
  jour: Pick<Jour, "domaines" | "noms">,
  avant: Referentiels,
  apres: Referentiels,
): string[] {
  const lecteur = (tables: Referentiels) => {
    const connus = new Map<string, Verdict | null>();
    return (as: readonly number[]) => {
      const cle = as.join();
      const connu = connus.get(cle);
      if (connu !== undefined) return connu;
      const verdict = verdictDuServeur(as, tables);
      connus.set(cle, verdict);
      return verdict;
    };
  };
  const [a, b] = [lecteur(avant), lecteur(apres)];
  return jour.domaines.flatMap((d) => {
    const n = jour.noms.get(d.nomWeb);
    const web = n !== undefined && JSON.stringify(verdictDe(n, avant)) !== JSON.stringify(verdictDe(n, apres));
    const serveurs = [d.serveursDeNoms?.hotes ?? [], d.messagerie?.hotes ?? []];
    return web || serveurs.some((h) => verdictDesServeurs(h, a) !== verdictDesServeurs(h, b)) ? [d.domaine] : [];
  });
}
