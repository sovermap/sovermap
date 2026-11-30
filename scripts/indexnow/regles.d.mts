// Types of scripts/indexnow/regles.mjs, for the tests.
export declare const POINT_D_ENTREE: string;
export declare const ORIGINE: string;
export declare const PAR_ENVOI: number;
export type Page = { adresse: string; jour: string | null };
export declare function plansDe(index: string, origine?: string): string[];
export declare function pagesDe(plan: string, origine?: string): Page[];
export declare function aEnvoyer(pages: readonly Page[], depuis: string, tout: boolean): string[];
export declare function veille(maintenant: Date): string;
export declare function lots(adresses: readonly string[], taille?: number): string[][];
export declare function corps(
  adresses: readonly string[],
  cle: string,
  origine?: string,
): { host: string; key: string; keyLocation: string; urlList: readonly string[] };
export declare function issue(statut: number): "envoyé" | "plus tard" | "échec";
