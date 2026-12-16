/** The pages whose writing is checked, and compared with main's (ecritures*.spec.ts), on the made-up published state. */
export const PAGES_ECRITURE: string[] = [
  "/",
  "/donnees",
  "/ministeres",
  "/societes",
  "/radiographie/service.example",
  "/qualite",
].flatMap((chemin) => [chemin, chemin === "/" ? "/en" : `/en${chemin}`]);
