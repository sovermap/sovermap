// Types of horloge/horaires.mjs (the clock's rules), for the TypeScript tests.
export type Horaire = {
  fichier: string;
  crons: string[];
  relance: boolean;
  entrees?: Record<string, string>;
};
export type Execution = {
  id: number;
  evenement: string;
  statut: string;
  conclusion: string | null;
  cree: number;
  parHorloge: boolean;
  /** How long the run lasted (ms), null or absent when unknown. */
  dureeMs?: number | null;
};
export const HORAIRES: Horaire[];
export const RETARD_MINUTES: number;
export const FENETRE_MINUTES: number;
export const AVANCE_MINUTES: number;
export const TOUR_MINUTES: number;
export const HEURE_ALERTE: number;
export const COLLECTE_DEBUT_MINUTES: number;
export const COLLECTE_FIN_MINUTES: number;
export const COLLECTE_ECART_MINUTES: number;
export const COLLECTE_REFUS_MINUTES: number;
export const COLLECTE_SONDE_MINUTES: number;
export const COLLECTE_ECART_APRES_REFUS_MINUTES: number;
export const COLLECTE_ECART_APRES_SONDE_MINUTES: number;
export const COLLECTE_DEPARTS_MAX: number;
export type LigneCron = {
  minute: number;
  heures: Set<number> | null;
  jours: Set<number> | null;
  mois: Set<number> | null;
  semaine: Set<number> | null;
};
export function lire(cron: string): LigneCron;
export function tombe(cron: string, instant: number): boolean;
export function dernierDepart(crons: string[], instant: number): number | null;
export function collecteDuJourFaiteOuEnCours(runs: Execution[], maintenant: number): boolean;
export function collecteARelancer(maintenant: number, runs: Execution[], jourPublie: string | null): boolean;
export function departRestePossible(etat: {
  maintenant: number;
  jour: string;
  sha: string;
  caches: { key: string; createdAt: string }[];
  creations: number[];
}): { possible: boolean; raison: string };
export function aRelancer(
  maintenant: number,
  executions: Map<string, Execution[]>,
  jourPublie?: string | null,
): { fichier: string; depart: number; entrees: Record<string, string> }[];
export function aAnnuler(executions: Map<string, Execution[]>): { fichier: string; id: number }[];
export function refusDefinitif(statut: number): boolean;
export function statutLu(
  statut: number,
  limites?: { retryAfter?: string | null; restant?: string | null; message?: string },
): number;
export const SOUS_REQUETES_PLAFOND: number;
export const SOUS_REQUETES_OPTIONNELLES: number;
export function statutLu(
  statut: number,
  limites?: { retryAfter?: string | null; restant?: string | null; message?: string },
): number;
export const SOUS_REQUETES_PLAFOND: number;
export const SOUS_REQUETES_OPTIONNELLES: number;
export function alerteDeLaSemaine(maintenant: number): boolean;
export const ETAT_INACTIVITE: string;
export const REACTIVATIONS_MAX: number;
export function aReactiver(workflows: unknown): { id: number; fichier: string }[];
export const RETARD_ETAPES: { heure: number; etape: "08h" | "12h" }[];
export function etapeDuRetard(maintenant: number, jourPublie: string | null): "08h" | "12h" | null;
