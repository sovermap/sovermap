// The sites that people look for: the registered domains whose Radiographie is offered to the search engines
// (docs/referencement.md, § 3), and prepared at build. Every Radiographie stays there for the reader; an index is offered
// those that answer a question people ask, not two thousand pages of one model. Pure: scripts/sites-cherches.ts writes the
// list, tests/sites-cherches.test.ts holds the file to it.
//
// Three entries, and no other:
//  1. the sites whose audience the government's information service measures (referentiels/perimetre/sig-….csv);
//  2. the sites of the online procedures that the State follows (referentiels/demarches.json);
//  3. the institutions that no ministry holds (lib/donnees/institutions.ts) and the sites written by hand below, which these
//     two lists leave out.
// Whether a domain is a site of the State is never said here: the day's data say it, page by page (lib/a-l-index.ts). A few
// are not (urssaf.fr): their Radiographie is prepared for the reader, and never offered to an engine.
import { INSTITUTIONS } from "../../lib/donnees/institutions";

/** Written by hand: national services, research bodies, museums, and a few other sites that answer a question of their own. */
export const SERVICES: readonly string[] = [
  "academiesciencesmoralesetpolitiques.fr",
  "afd.fr",
  "banquedesterritoires.fr",
  "bnf.fr",
  "campusfrance.org",
  "cancer.fr",
  "cea.fr",
  "centrepompidou.fr",
  "chateauversailles.fr",
  "cnc.fr",
  "cned.fr",
  "cnes.fr",
  "cnrs.fr",
  "comedie-francaise.fr",
  "contrat-alternance.gouv.fr",
  "cyberveille-sante.gouv.fr",
  "data.gouv.fr",
  "def.gouv.fr",
  "domaine-encheres.gouv.fr",
  "espace.gouv.fr",
  "france-identite.gouv.fr",
  "franceconnect.gouv.fr",
  "geoportail-urbanisme.gouv.fr",
  "import-export.gouv.fr",
  "inpi.fr",
  "inrae.fr",
  "inria.fr",
  "insee.fr",
  "inserm.fr",
  "lescrous.fr",
  "louvre.fr",
  "maia31.gouv.fr",
  "meteofrance.fr",
  "monuments-nationaux.fr",
  "musee-orsay.fr",
  "ofii.fr",
  "onf.fr",
  "operadeparis.fr",
  "parcoursup.fr",
  "pay-fip.gouv.fr",
  "roulezeco.gouv.fr",
  "santepubliquefrance.fr",
  "sirene.gouv.fr",
  "ugap.fr",
  "univ-lyon2.fr",
  "vnf.fr",
  "xn--commerce-extrieur-mtb.gouv.fr",
];

/** The domains, sorted, each once: `uniteDe` gives the registered domain of a site's name (pipeline/perimetre.ts). */
export function sitesCherches(
  noms: { audience: readonly string[]; demarches: readonly string[] },
  uniteDe: (nom: string) => string | null,
): string[] {
  const lus = [...noms.audience, ...noms.demarches].flatMap((nom) => uniteDe(nom) ?? []);
  const institutions = INSTITUTIONS.map((i) => i.domaine);
  return [...new Set([...lus, ...institutions, ...SERVICES])].sort();
}
