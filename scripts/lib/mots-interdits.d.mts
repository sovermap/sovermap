// Types of scripts/lib/mots-interdits.mjs (plain JavaScript, so that the CI's job runs it without any dependency).
export type MotListe = { valeur: string; horsDonnees: boolean };
export type Liste = { mots: MotListe[]; empreintes: string[] };
export type ListeCompilee = { mots: { motif: RegExp; horsDonnees: boolean }[]; prefixes: Set<string> };
export declare const LONGUEUR_MIN: number;
export declare function lireListe(texte: string): Liste;
export declare const listeLisible: (texte: string) => boolean;
export declare function compiler(liste: Liste): ListeCompilee;
export declare function chercher(
  texte: string,
  compilee: ListeCompilee,
  options?: { donnees?: boolean },
): { mots: number[]; empreintes: number };
export declare const estCommitAncien: (sha: string, compilee: { prefixes: Set<string> }) => boolean;
export declare const SIGNATURE_DEPENDABOT: string;
export declare const sansSignatureDependabot: (message: string) => string;
export declare const CHEMIN_PERSONNEL: RegExp;
export declare function adressePermise(adresse: string): boolean;
export declare function adressesNonPermises(texte: string): string[];
export declare function lignesAjouteesParFichier(diff: string): [string, string][];
export declare const estDonneePublique: (fichier: string) => boolean;
export declare function texteDe(octets: Uint8Array): string | null;
export declare const IDENTITES_PERMISES: Map<string, string>;
export declare function identitePermise(nom: string, adresse: string): boolean;
export declare const argsPatch: (sha: string) => string[];
export declare function horsDeLaRacine(fichier: string): boolean;
export declare const argsFichiersPoses: (sha: string) => string[];
