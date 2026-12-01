// Types of scripts/lib/fichiers-publies.mjs (plain JavaScript, so that the .mjs tool imports it without a build).
export declare function texteSur(octets: Uint8Array): string | null;
export declare function membresTar(
  tar: Uint8Array,
): Generator<{ nom: string; lien: string; proprietaires: string; type: string; contenu: Uint8Array }>;
export declare function nomLong(contenu: Uint8Array): Uint8Array;
