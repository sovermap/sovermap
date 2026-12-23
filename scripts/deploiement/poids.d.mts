// Types of scripts/deploiement/poids.mjs (plain JavaScript, run without any dependency), for the tests.
import type { Poids } from "../poids-deploiement";

export declare function lirePoidsDeLaProduction(
  appel: (chemin: string, requete?: string) => Promise<{ code: number; j: unknown }>,
  projectId: string,
  pauseMs?: number,
): Promise<{ lu: boolean; poids: Poids | null }>;
