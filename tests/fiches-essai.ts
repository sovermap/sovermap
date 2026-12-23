// The records of made-up domains, as the collection writes them, and the files it cuts them into: for the tests that read
// them as the pages do (names of RFC 2606, AS numbers of RFC 5398).
import type { Categorie } from "@/lib/donnees/radiographie";
import { type EnregistrementDomaine, type EnregistrementNom, fragments } from "@/pipeline/publication";

/** The record of a web name that one company serves. */
export const ficheDuNom = (
  nom: string,
  societe = "hebergeur-fr",
  categorie: Categorie = "France",
): EnregistrementNom => ({
  nom,
  domaine: nom.replace(/^www\./, ""),
  provenances: ["dinum:2026-11-19"],
  types: [],
  etat: "ok",
  echec: null,
  cname: [],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: 64496, plage: null }],
  cdn: null,
  exploitants: [{ role: "hébergé par", societe, preuve: "AS64496", niveau: "confirmé", niveauSociete: "confirmé" }],
  categorie,
  horsUE: categorie !== "France",
  niveau: "confirmé",
  controle: { resolveur: "quad9", accord: true },
});

/** The record of a domain of the State whose site is at `www.`: one name server, at a company of its own; no email. */
export const ficheDuDomaine = (domaine: string): EnregistrementDomaine => ({
  domaine,
  nomWeb: `www.${domaine}`,
  perimetre: "État",
  raisons: ["gouv.fr"],
  plateforme: false,
  organismes: 0,
  ministeres: [],
  noms: 1,
  zone: { etat: "ok", echec: null, ns: [`ns1.${domaine}`], soa: `ns1.${domaine}`, ds: false, caa: [] },
  serveursDeNoms: {
    hotes: [
      {
        hote: `ns1.${domaine}`,
        etat: "ok",
        as: [64497],
        exploitants: [
          {
            role: "hébergé par",
            societe: "serveurs-de-noms-fr",
            preuve: "AS64497",
            niveau: "probable",
            niveauSociete: "probable",
          },
        ],
        categorie: "France",
        horsUE: false,
        niveau: "probable",
      },
    ],
    categorie: "France",
    horsUE: false,
    niveau: "probable",
  },
  messagerie: {
    etat: "aucun",
    mx: [],
    hotes: [],
    categorie: "non déterminé",
    horsUE: null,
    niveau: "non déterminé",
    spf: null,
  },
});

/** The files that hold the records of some sites, by path: each domain, the company that serves it, its category. */
export const fichiersDesFiches = (
  sites: readonly (readonly [domaine: string, societe: string, categorie?: Categorie])[],
): [string, unknown][] =>
  [
    ...fragments(
      "domaines",
      sites.map(([d]): [string, EnregistrementDomaine] => [d, ficheDuDomaine(d)]),
    ),
    ...fragments(
      "noms",
      sites.map(([d, ...reste]): [string, EnregistrementNom] => [`www.${d}`, ficheDuNom(`www.${d}`, ...reste)]),
    ),
  ].map(([chemin, texte]) => [chemin, JSON.parse(texte) as unknown]);
