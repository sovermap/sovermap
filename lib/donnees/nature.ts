// The nature of a public body, or of an association, that serves sites (it is never called « société »: its nature is
// written instead). The operators' referential writes it at the start of their « controle »
// (« groupement d'intérêt public, opérateur de l'État », « établissement public de santé »…); a company's « controle »
// never starts so (« société cotée », « personnes physiques »…). Pure: shared by the server and the browser.

export type Nature =
  | "administration"
  | "gip"
  | "etablissement"
  | "securiteSociale"
  | "constitutionnelle"
  | "syndicatMixte"
  | "syndicatIntercommunal"
  | "intercommunalite"
  | "commune"
  | "departement"
  | "collectivite"
  | "regie"
  | "groupementSante"
  | "retraite"
  | "association"
  | "fondation"
  | "entrepriseEtat"
  | "institutionUE"
  | "internationale";

/** The beginnings of a « controle » that give a nature, in the referential's words. */
const DEBUTS: readonly (readonly [string, Nature])[] = [
  ["administration centrale de l'État", "administration"],
  ["groupement d'intérêt public", "gip"],
  ["établissement public", "etablissement"],
  ["entité publique d'entreprise", "etablissement"],
  ["école de l'Institut Mines-Télécom", "etablissement"],
  ["institut scientifique de l'Université", "etablissement"],
  ["organisme du régime général de la sécurité sociale", "securiteSociale"],
  ["autorité constitutionnelle", "constitutionnelle"],
  ["syndicat mixte", "syndicatMixte"],
  ["syndicat intercommunal", "syndicatIntercommunal"],
  ["communauté urbaine", "intercommunalite"],
  ["communauté de communes", "intercommunalite"],
  ["métropole", "intercommunalite"],
  ["commune", "commune"],
  ["département", "departement"],
  // The local authorities that are neither a commune nor a department: Paris, Martinique.
  ["collectivité territoriale (", "collectivite"],
  ["régie d'une collectivité locale", "regie"],
  ["groupement de coopération sanitaire", "groupementSante"],
  ["fédération d'institutions de retraite complémentaire", "retraite"],
  ["association", "association"],
  // Never « fondation » alone: « fondation : la Fondation X détient la majorité » is a company that a foundation owns.
  ["fondation privée", "fondation"],
  ["fondation suisse", "fondation"],
  ["entreprise d'État", "entrepriseEtat"],
  ["institution de l'Union européenne", "institutionUE"],
  ["organisation internationale", "internationale"],
];

export const NATURES: readonly Nature[] = [...new Set(DEBUTS.map(([, n]) => n))];

/** The nature a « controle » gives, or null (a company, or a body whose nature is not one of these). */
export function natureDe(controle: string | null): Nature | null {
  if (controle === null) return null;
  const texte = controle.trim().replace(/’/g, "'").toLowerCase();
  return DEBUTS.find(([debut]) => texte.startsWith(debut.toLowerCase()))?.[1] ?? null;
}
