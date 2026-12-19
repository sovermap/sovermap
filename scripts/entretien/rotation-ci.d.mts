// Types of scripts/entretien/rotation-ci.mjs (plain JavaScript, run without any dependency), for the tests.
import type { DependancesRotation, Magasin, OptionsRotation, RapportRotation } from "./rotation-donnees.mjs";

export const DEPOT: string;
export const ADRESSES: { api: string; envois: string };
export const ECRIVAINS: string[];
export const DROITS_DU_JETON: Record<string, "read" | "write">;
export const TITRE_ECHEC: string;
export const TITRE_CLE: string;
export class ErreurApi extends Error {}

export type Contexte = {
  fetchFn: typeof fetch;
  adresses?: { api: string; envois: string };
};

export function lireTailleKo(contexte: Contexte, jeton: string): Promise<number>;
export function collecteEnCours(contexte: Contexte, jeton: string): Promise<boolean>;
export function derniereRotation(contexte: Contexte, jeton: string): Promise<number | null>;
export function verifierReglages(entree: {
  contexte: Contexte;
  cle: string;
  clientId: string;
  maintenant: Date;
}): Promise<{ problemes: string[]; avis: string[] }>;
export function decider(entree: {
  contexte: Contexte;
  jeton: string;
  maintenant: Date;
  forcer?: boolean;
}): Promise<{ faire: boolean; raison: string; tailleKo?: number }>;
export function jwtApplication(entree: { cle: string; clientId: string; maintenant: Date }): string;
export function jetonInstallation(entree: {
  contexte: Contexte;
  cle: string;
  clientId: string;
  maintenant: Date;
  droits?: Record<string, "read" | "write">;
}): Promise<string>;
export function environnementGit(jeton: string): Record<string, string>;
export function magasinGitHub(entree: { contexte: Contexte; jeton: string; cible?: string }): Magasin;
export function issueDeReussite(
  rapport: RapportRotation,
  options: { tailleAvantKo: number },
): { titre: string; corps: string };
export function issueDEchec(erreur: unknown, lignes: string[]): { titre: string; corps: string };
export function principal(
  argv: string[],
  deps?: {
    env?: Readonly<Record<string, string | undefined>>;
    fetchFn?: typeof fetch;
    maintenant?: () => Date;
    journal?: (ligne: string) => void;
    adresses?: { api: string; envois: string };
    rotation?: (options: OptionsRotation, deps: DependancesRotation) => Promise<RapportRotation>;
  },
): Promise<number>;
