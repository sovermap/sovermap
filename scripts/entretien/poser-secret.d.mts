// Types of scripts/entretien/poser-secret.mjs (plain JavaScript, run without any dependency), for the tests.
export const DEPOT: string;
export function formeDeLaCle(texte: string): boolean;
export function jetonDuPressePapiers(brut: unknown): string | null;
export function questionnerVercel(
  fetchFn: typeof fetch,
  jeton: string,
): Promise<{ refus: number; fin?: undefined } | { fin: string | null; refus?: undefined }>;
export function ressembleAUnAutreService(jeton: string): boolean;
export type Cible = { nom: string; environnement: string };
export function envoyer(
  cible: Cible,
  valeur: string,
  lancer?: (
    commande: string,
    arguments_: string[],
    options: { input: string; encoding: "utf8" },
  ) => { error?: (Error & { code?: string }) | undefined; status: number | null },
): string | null;
export function principal(
  argv: string[],
  deps?: {
    lireCle?: () => string;
    lirePressePapiers?: () => string;
    viderPressePapiers?: () => void;
    envoyer?: (cible: Cible, valeur: string) => string | null;
    fetchFn?: typeof fetch;
    journal?: (ligne: string) => void;
  },
): Promise<number>;
