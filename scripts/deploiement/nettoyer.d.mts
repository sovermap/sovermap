// Types of scripts/deploiement/nettoyer.mjs (plain JavaScript, run without any dependency), for the tests.
export declare const SUPPRESSIONS_MAX: number;
export declare const AGE_APERCU_MS: number;
export declare function planDeNettoyage(
  liste: unknown,
  courante: unknown,
  maintenant?: number,
  combien?: number,
): { gardees: string[]; candidats: string[]; enCours: number; recents: number } | null;
export declare function refusDeSuppression(
  vu: unknown,
  projectId: string,
  gardees: string[],
  aliasActuels: unknown[] | null,
): string | null;
