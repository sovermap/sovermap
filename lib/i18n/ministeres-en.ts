// The English words of the ministries and services' names (F.15 of chantier 4): a short DESCRIPTIVE translation, shown on
// the English pages under the official French name, which stays in French. It is never presented as an official name: no
// source gives one (the DILA's Référentiel names them in French only), the page says so. A name that is not here has no
// translation shown: the French name stands alone. Keyed by the name's address slug (accents, apostrophes and spaces
// do not matter). Pure.
import { slugMinistere } from "@/lib/donnees/ministeres";

const NOMS: readonly (readonly [string, string])[] = [
  ["Ministère de la Ville et du Logement", "Ministry of Urban Affairs and Housing"],
  [
    "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature",
    "Ministry of Ecological Transition, Biodiversity and International Negotiations on Climate and Nature",
  ],
  ["Ministère des Transports", "Ministry of Transport"],
  ["Ministère des Outre-mer", "Ministry of Overseas Territories"],
  ["Ministère des Sports, de la Jeunesse et de la Vie associative", "Ministry of Sports, Youth and Community Life"],
  ["Ministère de l'Éducation nationale", "Ministry of National Education"],
  [
    "Ministère de l'Agriculture, de l'Agro-alimentaire et de la Souveraineté alimentaire",
    "Ministry of Agriculture, Agri-food and Food Sovereignty",
  ],
  [
    "Ministère de l'Enseignement supérieur, de la Recherche et de l'Espace",
    "Ministry of Higher Education, Research and Space",
  ],
  [
    "Ministère de l'Aménagement du Territoire et de la Décentralisation",
    "Ministry of Regional Planning and Decentralisation",
  ],
  ["Ministère de la Justice", "Ministry of Justice"],
  [
    "Secrétariat de l'Observatoire des impacts environnementaux du numérique",
    "Secretariat of the Observatory of the Environmental Impacts of Digital Technology",
  ],
  ["Ministère de l'Action et des Comptes publics", "Ministry of Public Action and Accounts"],
  ["Premier ministre", "Prime Minister"],
  ["Ministère de l'Europe et des Affaires étrangères", "Ministry for Europe and Foreign Affairs"],
  [
    "Secrétariat du Conseil de défense et de sécurité nationale",
    "Secretariat of the Defence and National Security Council",
  ],
  // No acronym in the translation: the French name carries its own in brackets, and the charter forbids two brackets
  // in a row, or one inside another (DESIGN.md § 6).
  ["Centre national de contre-terrorisme (CNCT)", "National Counter-Terrorism Centre"],
  [
    "Ministère de l'Économie, des Finances et de la Souveraineté industrielle, énergétique et numérique",
    "Ministry of the Economy, Finance and Industrial, Energy and Digital Sovereignty",
  ],
  ["Ministère des Armées et des Anciens combattants", "Ministry of the Armed Forces and Veterans"],
  [
    "Ministère des petites et moyennes Entreprises, du Commerce, de l'Artisanat, du Tourisme et du Pouvoir d'achat",
    "Ministry of Small and Medium-sized Enterprises, Trade, Crafts, Tourism and Purchasing Power",
  ],
  [
    "Ministère de la Santé, des Familles, de l'Autonomie et des Personnes handicapées",
    "Ministry of Health, Families, Autonomy and Disabled Persons",
  ],
  ["Médiation du crédit aux entreprises", "Business Credit Mediation"],
  ["Ministère de la Culture", "Ministry of Culture"],
  ["Ministère du Travail et des Solidarités", "Ministry of Labour and Solidarity"],
  ["Ministère de l'Intérieur", "Ministry of the Interior"],
];

const PAR_ADRESSE = new Map(NOMS.map(([nom, en]) => [slugMinistere(nom), en] as const));

/** The descriptive English translation of a ministry or service's French name, or null when there is none. */
export function traductionMinistere(nom: string): string | null {
  return PAR_ADRESSE.get(slugMinistere(nom)) ?? null;
}
