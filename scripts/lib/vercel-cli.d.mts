// Types of scripts/lib/vercel-cli.mjs (plain JavaScript, so that the .mjs maintenance tools import it without a build).
export type EtatPorte = "ouverte" | "fermee" | "inconnue";
export declare const VERSION_CLI: string;
export declare const PROJET: string;
export declare const ALIAS_PRODUCTION: string[];
export declare const INSTALLER_CLI: string;
export declare function cheminCli(env?: Record<string, string | undefined>, temporaire?: string): string | null;
export declare function jsonDeLaSortie(sortie: string): unknown;
export declare function cliNonVerifiee(vc: string, plateforme?: string): string | null;
export declare const ID_REGLE_PERMANENTE: string;
export declare function cibleRefusee(deploiement: unknown, projectId: unknown): string | null;
export declare function argumentsRefuses(args: string[], contexte?: { ouverture?: boolean }): string | null;
export declare function environnementCli(env: Record<string, string | undefined>): Record<string, string | undefined>;
export declare function argumentsPreversion(jeton: string, sha: string, mode: string, revision?: string): string[];
export declare function adresseDeLaSortie(sortie: string): string | null;
export declare function etatVariable(texte: string, nom: string): EtatPorte;
export declare function porteDesVariables(texte: string): { public: EtatPorte; indexation: EtatPorte };
export declare function changementsDuBrouillon(texte: string): number | null;
export declare function processusVivant(pid: number): boolean;
export declare const VERROU_PERIME_MS: number;
export declare function prendreVerrou(
  fichier: string,
  pid: number,
  vivant?: (pid: number) => boolean,
  maintenant?: number,
): boolean;
export declare const aliasDeProduction: (alias: unknown[]) => boolean;
export declare function suppressionRefusee(deploiement: unknown, projectId: string): string | null;
export declare const PRODUCTIONS_GARDEES: number;
export declare function productionsGardees(liste: unknown, combien?: number): string[] | null;
export declare function suppressionAncienneRefusee(
  deploiement: unknown,
  projectId: string,
  gardees: string[] | null,
  aliasActuels: unknown[] | null,
): string | null;
