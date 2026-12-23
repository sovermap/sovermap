// Types of scripts/fusion/regles.mjs (plain JavaScript, run without any dependency), for the tests.
export const CONTROLES_EXIGES: readonly string[];
export const ID_APPLICATION_ACTIONS: number;
export const WORKFLOWS_DES_CONTROLES: readonly string[];
export const TRAVAUX_DE_L_ESSAI: readonly string[];
export const GARDES_SANS_OBJET_A_L_ESSAI: readonly string[];
export const GARDES_DE_L_ESSAI: readonly string[];
export const LECTURE_ILLISIBLE_HEURES_MAX: number;
export const PHRASE_ESSAI_PARTIEL: string;
export const TENTATIVES_MAX: number;
export const PAUSE_ENTRE_ESSAIS_MINUTES: number;
export const FERMETURE_JOURS: number;
export const ATTENTE_AVANT_RATTRAPAGE_HEURES: number;
export const PAUSE_ENTRE_FUSIONS_HEURES: number;
export const ESSAI_RETENU_HEURES: number;
export function corrigeUnAvis(avant: unknown, apres: unknown): boolean;

export const DEBUT_DE_LA_FENETRE_MINUTES: number;
export const FIN_DE_LA_FENETRE_MINUTES: number;
export function dansLaFenetreDeFusion(maintenant: Date): boolean;
export function jourAttendu(maintenant: Date): string;
export function nomDuPaquet(cle: string): string | null;
export function nomDansLAdresse(adresse: unknown): string | null;
export function estPaquetDeLaCollecte(nom: string): boolean;
export const AUTEUR_DES_MISES_A_JOUR: string;
export const VALIDEUR_DES_COMMITS: string;
export const CHAMPS_CONNUS: ReadonlySet<string>;
export function estUnIntervalleSimple(valeur: unknown): boolean;
export function refusDesCommits(commits: unknown, sha: string): string | null;
export const RAISON_MAJEURE: string;
export function adresseDeLArchive(nom: string, version: string): string;
export function genreDeMiseAJour(
  avant: string,
  apres: string,
  zeroEstMajeur?: boolean,
): "corrective" | "mineure" | "majeure" | "inconnu";

export type EntreeDuVerrou = {
  version?: string;
  resolved?: string;
  integrity?: string;
  name?: string;
  link?: boolean;
  inBundle?: boolean;
  hasInstallScript?: boolean;
  [autre: string]: unknown;
};
export type Verrou = {
  lockfileVersion?: number;
  packages?: Readonly<Record<string, EntreeDuVerrou | null>>;
  [autre: string]: unknown;
};
export type Manifeste = {
  dependencies?: Readonly<Record<string, string>>;
  devDependencies?: Readonly<Record<string, string>>;
  [autre: string]: unknown;
};
export type ChangementDuVerrou = {
  cle: string;
  nom: string | null;
  avant: string | null;
  apres: string | null;
  ajoute: boolean;
  supprime: boolean;
  anomalie: string | null;
  resolu: string | null;
  nomLu: string | null;
  nomReel: string | null;
  devSeul: boolean;
  embarque: boolean;
  scriptAvant: boolean;
  scriptApres: boolean;
};
export function changementsDuVerrou(
  avant: Verrou,
  apres: Verrou,
  strict?: (nom: string, devSeul: boolean) => boolean,
): ChangementDuVerrou[];
export function manifesteSeulementMisAJour(avant: Manifeste, apres: Manifeste): { ok: boolean; raison?: string };

export type MiseAJour =
  { ok: true; genre: "corrective" | "mineure"; collecte: boolean } | { ok: false; raison: string; genre?: string };
export function examinerMiseAJour(entree: {
  fichiers: readonly string[];
  manifeste: { avant: Manifeste; apres: Manifeste };
  verrou: { avant: Verrou; apres: Verrou };
}): MiseAJour;
export function demandeUnEssai(entree: {
  fichiers: readonly string[];
  manifeste: { avant: Manifeste; apres: Manifeste } | null;
  verrou: { avant: Verrou; apres: Verrou } | null;
}): boolean;

export type ExecutionDeControle = {
  id: number;
  name: string;
  status: string | null;
  conclusion: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  app?: { id: number } | null;
};
export type Controles = {
  verts: boolean;
  rouges: string[];
  attente: string[];
  vertDepuis: string | null;
};
export function etatDesControles(controles: readonly ExecutionDeControle[]): Controles;
export function relancesDeControles(
  executions: readonly {
    id: number;
    name: string;
    event: string;
    head_sha: string;
    conclusion: string | null;
    run_attempt: number;
  }[],
  sha: string,
): number[];

export type Essai =
  | { etat: "absent" }
  | { etat: "perime"; id: number; tentative: number }
  | { etat: "en-cours"; id: number; tentative: number }
  | { etat: "echec"; id: number; tentative: number; artefact?: number | null }
  | { etat: "illisible"; id: number; tentative: number; artefact: number }
  | { etat: "expire"; id: number; tentative: number }
  | { etat: "partiel" | "rouge"; id: number; tentative: number; artefact?: number | null; raison?: string }
  | { etat: "vert"; id: number; tentative: number; artefact?: number | null; fin?: string | null };
export function etatDeLEssai(entree: {
  run:
    | {
        id: number;
        run_attempt?: number;
        status: string;
        conclusion: string | null;
        updated_at?: string;
        created_at?: string;
      }
    | null
    | undefined;
  jobs: readonly { name: string; conclusion: string | null }[] | null | undefined;
  artefact: { id: number; expired: boolean } | null | undefined;
  lecture:
    | { rapport: { gardes?: readonly { nom?: string; ok?: boolean }[] } | null; resume: string | null }
    | null
    | undefined;
  maintenant?: Date | undefined;
  /** The date of the latest commit of main that touched what the collection runs on; null when none did. */
  changementDeLaCollecte?: string | null | undefined;
}): Essai;

export type PrAExaminer = {
  numero: number;
  sha: string;
  creee: string;
  ecosysteme: "npm" | "actions" | "autre";
  fusionAuto: boolean;
  mergeable: boolean | null;
  maj: MiseAJour | null;
  /** The update fixes an advisory of GitHub's database (read by `corrigeUnAvis`); missing: it does not. */
  securite?: boolean;
  controles: Controles;
  relancesControles: readonly number[];
  essai: Essai | null;
};
export type Plan = {
  fusionner: { numero: number; sha: string; collecte: boolean; securite: boolean }[];
  relancer: { id: number; mode: "echecs" | "tout"; artefact: number | null }[];
  fermer: { numero: number; jours: number }[];
  desarmer: number[];
  notes: string[];
  lues: { ouvertes: number; dependabot: number } | null;
};
export function decider(donnees: {
  maintenant: Date;
  jourPublie: string | null;
  collectesEnCours: number;
  essais: { enCours: number; derniereFin: string | null };
  derniereFusion?: { lue: boolean; le: string | null };
  prs: readonly PrAExaminer[];
  lues?: { ouvertes: number; dependabot: number };
  avertissements?: readonly string[];
}): Plan;
