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
    | "archive",
    string
  >
>;
export function decisionEntretien(
  etat: string,
  fichier: string,
  essai: string,
): "enable" | "reactiver" | "laisser" | "illisible";
export function geste(numero: number): string;
export function joursAvant(date: string, maintenant: Date): number;
export function dateFr(date: string): string;

export type PrDependabot = {
  numero: number;
  titre: string;
  branche: string;
  creee: string;
  fusionAuto: boolean;
  echecs: number;
};
export function alertesDependabot(
  prs: readonly PrDependabot[],
  maintenant: Date,
  fusionAutomatique: boolean,
): { numero: number; titre: string; raisons: string[] }[];

export type Echeance = { genre: string; nom: string; fin: string | null; note?: string };
export const CADENCE_MENSUELLE_JOURS: number;
export type ExecutionDeWorkflow = { workflow_id: number; name: string; conclusion: string | null; created_at: string };
export function workflowsEnEchec(runs: readonly ExecutionDeWorkflow[]): { nom: string; date: string }[];
export function workflowsFragiles(
  runs: readonly ExecutionDeWorkflow[],
  seuil?: number,
): { nom: string; echecs: number }[];
export function bulletinDejaEnvoye(autres: readonly { created_at: string }[], maintenant: Date): boolean;
export function alertesEcheances(
  echeances: readonly Echeance[],
  maintenant: Date,
): (Echeance & { fin: string; jours: number })[];
export function prochaineEcheance(echeances: readonly Echeance[], maintenant: Date): Echeance | null;
export function certificatAlerte(fin: string, maintenant: Date): boolean;
export const DUREE_SECURITY_TXT_JOURS: number;
export function deploiementTropAncien(expires: string, maintenant: Date): boolean;
export function deploiementDe(expires: string): string;
export function moisArchive(maintenant: Date): string;
export function majeuresEnAttente(
  dependances: Readonly<Record<string, string>>,
  dernieres: Readonly<Record<string, string>>,
): { nom: string; actuelle: string; derniere: string }[];
export function bulletin(etat: {
  derniereCollecte: string | null;
  dernierDeploiement: string | null;
  prochaine: Echeance | null;
  points: readonly string[];
  rappels?: readonly string[];
}): { objet: string; corps: string };
export const PAQUETS_DE_LA_COLLECTE: readonly string[];
export function touchePipeline(branche: string): boolean;
export const SEUIL_CACHE_OCTETS: number;
export const LIMITE_CACHE_OCTETS: number;
export const SEUIL_MOITIE: number;
export const SEUIL_ALERTE: number;
export const LIMITE_DEPOT_OCTETS: number;
export const GESTE_QUOTA: string;
export function niveauQuota(octets: number, limite: number): "ok" | "moitie" | "alerte";
export function gigaoctets(octets: number): string;
export const PAQUETS_SECURITE: readonly string[];
export function paquetsSurveilles(dependances: Readonly<Record<string, unknown>> | null | undefined): string[];
export function alertesSecurite(avis: unknown): string[];
