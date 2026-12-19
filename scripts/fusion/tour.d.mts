// Types of scripts/fusion/tour.mjs (plain JavaScript, run without any dependency), for the tests.
import type { Plan, PrAExaminer } from "./regles.mjs";

export function clientGithub(
  jeton: string,
  appeler?: (adresse: string, options: { headers: Record<string, string> }) => Promise<Response>,
): (chemin: string, options?: { brut?: boolean }) => Promise<unknown>;
export function lireArtefactAvecGh(
  depot: string,
  numeroDeRun: number,
): { rapport: { gardes?: { nom?: string; ok?: boolean }[] }; resume: string } | null;
export function recueillir(entree: {
  api: (chemin: string, options?: { brut?: boolean }) => Promise<unknown>;
  lireArtefact: (
    numeroDeRun: number,
  ) => { rapport: { gardes?: { nom?: string; ok?: boolean }[] }; resume: string } | null;
  maintenant: Date;
  depot: string;
}): Promise<{
  maintenant: Date;
  jourPublie: string | null;
  collectesEnCours: number;
  essais: { enCours: number; derniereFin: string | null };
  prs: PrAExaminer[];
}>;
export function ecrireSorties(plan: Plan, options?: { sortie?: string | undefined; resume?: string | undefined }): void;
