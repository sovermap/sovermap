// Types of scripts/fusion/tour.mjs (plain JavaScript, run without any dependency), for the tests.
import type { Plan, PrAExaminer } from "./regles.mjs";

type Api = (chemin: string, options?: { brut?: boolean }) => Promise<unknown>;
type Lecture = {
  rapport: { gardes?: { nom?: string; ok?: boolean }[] } | null;
  resume: string | null;
};

export function clientGithub(
  jeton: string,
  appeler?: (adresse: string, options: { headers: Record<string, string> }) => Promise<Response>,
): Api;
export function toutesLesPages(
  api: Api,
  chemin: string,
  options?: { cle?: string | null; max?: number },
): Promise<unknown[]>;
export class ErreurApi extends Error {
  constructor(statut: number, chemin: string);
  statut: number;
}
export const CHEMINS_DE_LA_COLLECTE: readonly string[];
export function dernierChangementDeLaCollecte(api: Api, depot: string): Promise<string | null>;
export function lireArtefactAvecGh(depot: string, numeroDeRun: number): Lecture | null;
export function recueillir(entree: {
  api: Api;
  lireArtefact: (numeroDeRun: number) => Lecture | null | Promise<Lecture | null>;
  maintenant: Date;
  depot: string;
}): Promise<{
  maintenant: Date;
  jourPublie: string | null;
  collectesEnCours: number;
  essais: { enCours: number; derniereFin: string | null };
  derniereFusion: { lue: boolean; le: string | null };
  prs: PrAExaminer[];
  lues: { ouvertes: number; dependabot: number };
  avertissements: string[];
}>;
export function ecrireSorties(plan: Plan, options?: { sortie?: string | undefined; resume?: string | undefined }): void;
