// The institutions that the State's directory (DILA's Référentiel, read on 23/12/2026) attaches to no ministry: the
// Presidency, the assemblies, the high courts, the independent authorities, the academies. Each with its official name, the
// site that the directory gives it, and a short descriptive translation, never an official name (lib/i18n/ministeres-en.ts).
// The page of the ministries lists them, and the search engines are offered their Radiographies (scripts/lib/sites-cherches.ts).
// In alphabetical order: a list, never a ranking.

export type Institution = { nom: string; domaine: string; anglais: string };

export const INSTITUTIONS: readonly Institution[] = [
  { nom: "Académie des sciences", domaine: "academie-sciences.fr", anglais: "Academy of Sciences" },
  { nom: "Académie française", domaine: "academie-francaise.fr", anglais: "French Academy" },
  {
    nom: "Agence française de lutte contre le dopage (AFLD)",
    domaine: "afld.fr",
    anglais: "French Anti-Doping Agency",
  },
  { nom: "Assemblée nationale", domaine: "assemblee-nationale.fr", anglais: "National Assembly" },
  {
    nom: "Autorité de contrôle des nuisances aéroportuaires (Acnusa)",
    domaine: "acnusa.fr",
    anglais: "Airport Nuisance Control Authority",
  },
  { nom: "Autorité de la concurrence", domaine: "autoritedelaconcurrence.fr", anglais: "Competition Authority" },
  {
    nom: "Autorité de régulation de la communication audiovisuelle et numérique (Arcom)",
    domaine: "arcom.fr",
    anglais: "Regulatory Authority for Audiovisual and Digital Communication",
  },
  {
    nom: "Autorité de régulation des communications électroniques, des postes et de la distribution de la presse (Arcep)",
    domaine: "arcep.fr",
    anglais: "Regulatory Authority for Electronic Communications, Postal Services and Press Distribution",
  },
  {
    nom: "Autorité de régulation des transports (ART)",
    domaine: "autorite-transports.fr",
    anglais: "Transport Regulatory Authority",
  },
  {
    nom: "Autorité de sûreté nucléaire et de radioprotection (ASNR)",
    domaine: "asnr.fr",
    anglais: "Nuclear Safety and Radiation Protection Authority",
  },
  { nom: "Autorité des marchés financiers (AMF)", domaine: "amf-france.org", anglais: "Financial Markets Authority" },
  { nom: "Autorité nationale des jeux (ANJ)", domaine: "anj.fr", anglais: "National Gambling Authority" },
  { nom: "Banque de France", domaine: "banque-france.fr", anglais: "Bank of France" },
  {
    nom: "Caisse des dépôts et consignations",
    domaine: "caissedesdepots.fr",
    anglais: "Deposits and Consignments Fund",
  },
  {
    nom: "Commission de régulation de l’énergie (CRE)",
    domaine: "cre.fr",
    anglais: "Energy Regulatory Commission",
  },
  {
    nom: "Commission nationale de l’informatique et des libertés (Cnil)",
    domaine: "cnil.fr",
    anglais: "Data Protection Authority",
  },
  {
    nom: "Commission nationale des comptes de campagne et des financements politiques (CNCCFP)",
    domaine: "cnccfp.fr",
    anglais: "National Commission for Campaign Accounts and Political Funding",
  },
  {
    nom: "Commission nationale du débat public (CNDP)",
    domaine: "debatpublic.fr",
    anglais: "National Commission for Public Debate",
  },
  { nom: "Conseil constitutionnel", domaine: "conseil-constitutionnel.fr", anglais: "Constitutional Council" },
  { nom: "Conseil d’État", domaine: "conseil-etat.fr", anglais: "Council of State" },
  {
    nom: "Conseil économique, social et environnemental (CESE)",
    domaine: "lecese.fr",
    anglais: "Economic, Social and Environmental Council",
  },
  {
    nom: "Conseil supérieur de la magistrature (CSM)",
    domaine: "conseil-superieur-magistrature.fr",
    anglais: "High Council for the Judiciary",
  },
  {
    nom: "Contrôleur général des lieux de privation de liberté (CGLPL)",
    domaine: "cglpl.fr",
    anglais: "Chief Inspector of Places of Deprivation of Liberty",
  },
  { nom: "Cour de cassation", domaine: "courdecassation.fr", anglais: "Court of Cassation" },
  { nom: "Cour des comptes", domaine: "ccomptes.fr", anglais: "Court of Accounts" },
  { nom: "Cour nationale du droit d’asile (CNDA)", domaine: "cnda.fr", anglais: "National Court of Asylum" },
  { nom: "Défenseur des droits", domaine: "defenseurdesdroits.fr", anglais: "Defender of Rights" },
  {
    nom: "Haut Conseil de l’évaluation de la recherche et de l’enseignement supérieur (Hcéres)",
    domaine: "hceres.fr",
    anglais: "High Council for the Evaluation of Research and Higher Education",
  },
  { nom: "Haute Autorité de santé (HAS)", domaine: "has-sante.fr", anglais: "National Authority for Health" },
  {
    nom: "Haute Autorité pour la transparence de la vie publique (HATVP)",
    domaine: "hatvp.fr",
    anglais: "High Authority for Transparency in Public Life",
  },
  { nom: "Institut de France", domaine: "institutdefrance.fr", anglais: "Institute of France" },
  { nom: "Médiateur national de l’énergie", domaine: "energie-mediateur.fr", anglais: "National Energy Ombudsman" },
  { nom: "Présidence de la République", domaine: "elysee.fr", anglais: "Presidency of the Republic" },
  { nom: "Sénat", domaine: "senat.fr", anglais: "Senate" },
];
