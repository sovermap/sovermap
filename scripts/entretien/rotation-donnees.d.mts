// Types of scripts/entretien/rotation-donnees.mjs (plain JavaScript, run without any dependency), for the tests.
export const BRANCHE: string;
export const SEUIL_OCTETS: number;
export const ECART_MIN_JOURS: number;

export class RotationRefusee extends Error {}
export class RotationEchouee extends Error {}
export class ArchiveInvalide extends Error {}

export function masquer(texte: unknown): string;
export function estDepotDuProjet(depot: string): boolean;
export function ecritureReelleVoulue(env: Readonly<Record<string, string | undefined>>): boolean;
export function rotationNecessaire(entree: { tailleDepotKo: number | undefined; seuilOctets?: number }): boolean;
export function nomArchive(jour: string, tete?: string): string;

export type Manifeste = {
  version: 1;
  nom: string;
  jour: string;
  tete: string;
  arbre: string;
  commits: number;
  octets: number;
  sha256: string;
  racine: string;
  etiquettes: string[];
};
export function texteArchive(manifeste: Manifeste): string;
export function lireManifeste(texte: string): Manifeste;

/** A store of Release assets. */
export type Magasin = {
  existe(nom: string): Promise<boolean>;
  deposer(nom: string, fichier: string): Promise<void>;
  recuperer(nom: string, destination: string): Promise<void>;
};
export function magasinLocal(dossier: string): Magasin;

export function verifierArchive(entree: {
  copie: string;
  fichier: string;
  manifeste: Manifeste;
  travail: string;
}): Promise<void>;
export function verifierLectureDuSite(depot: string, commit: string): Promise<number>;

export type OptionsRotation = {
  depot: string | undefined;
  ecrire?: boolean;
  magasin?: Magasin;
  travail?: string;
  forcer?: boolean;
  tailleDepotKo?: number;
  seuilOctets?: number;
  plancherBrancheOctets?: number;
  mesurer?: boolean;
  archiverSeulement?: boolean;
  depotReelAutorise?: boolean;
};
export type DependancesRotation = {
  env?: Readonly<Record<string, string | undefined>>;
  collecteEnCours?: () => Promise<boolean>;
  maintenant?: () => Date;
  journal?: (ligne: string) => void;
};
export type RapportRotation = {
  statut: "essai" | "inutile" | "rien" | "archivee" | "faite";
  lignes: string[];
  nom?: string;
  jour?: string;
  tete?: string;
  racine?: string;
  commits?: number;
  octetsAvant?: number;
  octetsPaquet?: number;
  octetsApres?: number;
  etiquettes?: string[];
};
export function rotation(options: OptionsRotation, deps?: DependancesRotation): Promise<RapportRotation>;
