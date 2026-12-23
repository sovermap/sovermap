import { dateFrDite } from "../lib/i18n/format";
import { fr } from "../lib/i18n/fr";
import { donneesOuvertes } from "../lib/i18n/fr-donnees";
import { PAGES_DE_TEXTE } from "../lib/i18n/fr-textes";

/** Every kind of page of the full site, on the made-up published state of scripts/donnees-essai.ts: its address and its title. */
export const PAGES: [string, string][] = [
  ["/", fr.site.question],
  ["/radiographie/service.example", "service.example"],
  ["/radiographie/nuage.example?mode=expert", "nuage.example"],
  ["/radiographie/mairie.example", "mairie.example"],
  ["/societes", fr.societes.titre],
  ["/societes/hebergeur-fr", "Hébergeur Exemple"],
  ["/ministeres", fr.ministeres.titre],
  ["/ministeres/ministere-de-l-exemple", "Ministère de l’Exemple"],
  ["/ministeres/comparer/ministere-de-l-exemple/ministere-du-second-exemple", fr.ministeres.comparer.titre],
  ["/demarches", fr.demarches.titre],
  ["/journal", fr.journal.titre],
  ["/journal/2026-11-21", fr.journal.jour(dateFrDite("2026-11-21"))],
  ["/pays/etats-unis", "États-Unis"],
  ["/territoires", fr.territoires.titre],
  ["/regions/53-bretagne", fr.territoires.titrePage("Bretagne")],
  ["/departements/35-ille-et-vilaine", fr.territoires.titrePage("Ille-et-Vilaine (35)")],
  ["/communes/35238-rennes", fr.territoires.titreCommune("Rennes")],
  ["/groupements/200000001-metropole-exemple", fr.territoires.titreGroupement("Métropole Exemple")],
  ["/qualite", fr.qualite.titre],
  ["/donnees", donneesOuvertes.titre],
  ...PAGES_DE_TEXTE.map((p): [string, string] => [p.chemin, p.titre]),
];
