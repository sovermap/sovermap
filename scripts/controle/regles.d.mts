// Types of scripts/controle/regles.mjs (plain JavaScript, run without any dependency), for the tests.
export const WORKFLOWS_PLANIFIES: readonly string[];
export const TITRES: Readonly<
  Record<
    | "dependabot"
    | "certificat"
    | "production"
    | "deploiement"
    | "workflows"
    | "echeance"
    | "majeure"
    | "donnees"
    | "cache"
    | "securite"
    | "archive"
    | "domaine"
    | "pause"
    | "pages"
    | "poids"
    | "mois"
    | "source"
    | "deploiementGele",
    string
  >
>;
export function decisionEntretien(
  etat: string,
  fichier: string,
  essai: string,
): "enable" | "reactiver" | "laisser" | "illisible";
export function joursAvant(date: string, maintenant: Date): number;
export function dateFr(date: string): string;

export type PrDependabot = {
  numero: number;
  titre: string;
  branche: string;
  creee: string;
  echecs: number;
};
export function alertesDependabot(
  prs: readonly PrDependabot[],
  maintenant: Date,
): { numero: number; titre: string; raisons: string[] }[];
export const ETAPE_DU_CRENEAU: string;
export function essaiReporte(etapes: unknown): boolean;

export type Echeance = { id?: string; genre: string; nom: string; fin: string | null; note?: string };
export const CADENCE_MENSUELLE_JOURS: number;
export type ExecutionDeWorkflow = { workflow_id: number; name: string; conclusion: string | null; created_at: string };
export function workflowsEnEchec(runs: readonly ExecutionDeWorkflow[]): { nom: string; date: string }[];
export function workflowsFragiles(
  runs: readonly ExecutionDeWorkflow[],
  seuil?: number,
): { nom: string; echecs: number }[];
export function alertesEcheances(
  echeances: readonly Echeance[],
  maintenant: Date,
): (Echeance & { fin: string; jours: number })[];
export function certificatAlerte(fin: string, maintenant: Date): boolean;
export const DUREE_SECURITY_TXT_JOURS: number;
export function deploiementTropAncien(expires: string, maintenant: Date): boolean;
export function deploiementDe(expires: string): string;
export function moisArchive(maintenant: Date): string;
export function majeuresEnAttente(
  dependances: Readonly<Record<string, string>>,
  dernieres: Readonly<Record<string, string>>,
): { nom: string; actuelle: string; derniere: string }[];
export const PAQUETS_DE_LA_COLLECTE: readonly string[];
export const SEUIL_CACHE_OCTETS: number;
export const LIMITE_CACHE_OCTETS: number;
export const SEUIL_MOITIE: number;
export const SEUIL_ALERTE: number;
export const LIMITE_DEPOT_OCTETS: number;
export const CACHES_JETABLES: readonly string[];
export function cachesAVider(
  caches: readonly { id: number; key: string; size_in_bytes: number; last_accessed_at: string }[],
  total: number,
  limite: number,
): { ids: number[]; octets: number };
export const CACHES_DE_COLLECTE_JOURS: number;
export const CACHES_D_ESSAI_JOURS: number;
export function cachesDeCollecteASupprimer(
  caches: readonly ({ id?: unknown; key?: unknown; ref?: unknown; size_in_bytes?: unknown } | null)[],
  maintenant: number,
): { id: number; octets: number }[];
export const BASES_CODEQL: string;
export const BASES_CODEQL_GARDEES: number;
export const CACHES_NPM_JOURS: number;
export function cachesNpmASupprimer(
  caches: readonly { id: number; key: string; size_in_bytes: number; last_accessed_at: string }[],
  maintenant: number,
): { id: number; octets: number }[];
export function basesCodeqlASupprimer(
  caches: readonly { id: number; key: string; size_in_bytes: number; created_at: string }[],
): { id: number; octets: number }[];
export const DEPENDABOT_FERMER_JOURS: number;
export function dependabotAFermer(prs: readonly { numero: number; creee: string }[], maintenant: Date): number[];
export function echeanceDuTitulaire(echeance: { id?: string; genre: string; note?: string; jours?: number }): boolean;
export const DEPLOIEMENT_BLOQUE_JOURS: number;
export function deploiementBloque(creee: string | undefined | null, maintenant: Date): boolean;
export const JETON_VERCEL_ID: string;
export const JETON_VERCEL_ISSUE_JOURS: number;
export const JETON_VERCEL_COURRIEL_JOURS: number;
export function finDuJetonVercel(
  variable: string | undefined,
  finDuFichier: string | null,
): { fin: string | null; source: "fichier" | "aucune" | "variable" | "illisible" };
export function expirationRdap(reponse: unknown): string | null;
export const SOURCE_AGEE_JOURS: number;
export function sourcesPerdues(sources: unknown): { id: string; jours: number | null }[];
export const DOMAINE_ISSUE_JOURS: number;
export const DOMAINE_COURRIEL_JOURS: number;
export const DOMAINE_DERNIER_COURRIEL_JOURS: number;
export function niveauDomaine(fin: string, maintenant: Date): "ok" | "proche" | "courriel" | "dernier";
export function pauseVercel(statut: number, enteteErreur: string | null | undefined): boolean;
export function niveauQuota(octets: number, limite: number): "ok" | "moitie" | "alerte";
export function gigaoctets(octets: number): string;
export const PAQUETS_SECURITE: readonly string[];
export function versionServie(page: string): string | null;
export function paquetsSurveilles(dependances: Readonly<Record<string, unknown>> | null | undefined): string[];
export function alertesSecurite(avis: unknown): string[];
