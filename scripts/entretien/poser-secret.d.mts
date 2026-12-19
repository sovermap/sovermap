// Types of scripts/entretien/poser-secret.mjs (plain JavaScript, run without any dependency), for the tests.
export const DEPOT: string;
export const VARIABLE_FIN: string;
export function formeDeLaCle(texte: string): boolean;
export function jetonDuPressePapiers(brut: unknown): string | null;
export function ressembleAUnAutreService(jeton: string): boolean;
export function finDuJeton(valeur: unknown, maintenant?: Date): string | null;
export type Cible = { nom: string; environnement: string };
type Lanceur = (
  commande: string,
  arguments_: string[],
  options: { input?: string; encoding: "utf8" },
) => { error?: (Error & { code?: string }) | undefined; status: number | null };
export function envoyer(cible: Cible, valeur: string, lancer?: Lanceur): string | null;
export function poserVariable(nom: string, valeur: string, lancer?: Lanceur): string | null;
export function principal(
  argv: string[],
  deps?: {
    lireCle?: () => string;
    lirePressePapiers?: () => string;
    viderPressePapiers?: () => void;
    envoyer?: (cible: Cible, valeur: string) => string | null;
    poserVariable?: (nom: string, valeur: string) => string | null;
    maintenant?: () => Date;
    journal?: (ligne: string) => void;
  },
): Promise<number>;
