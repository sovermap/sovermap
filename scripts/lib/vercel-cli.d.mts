// Types of scripts/lib/vercel-cli.mjs (plain JavaScript, so that the .mjs maintenance tools import it without a build).
export declare const VERSION_CLI: string;
export declare const PROJET: string;
export declare const ALIAS_PRODUCTION: string[];
export declare function jsonDeLaSortie(sortie: string): unknown;
export declare function cliNonVerifiee(vc: string): string | null;
export declare function environnementCli<T extends Record<string, string | undefined>>(env: T): T;
export declare function argumentsPreversion(jeton: string, sha: string, mode: string): string[];
export declare function adresseDeLaSortie(sortie: string): string | null;
export declare function porteDesVariables(texte: string): { public: boolean; indexation: boolean };
export declare function suppressionRefusee(deploiement: unknown, projectId: string): string | null;
