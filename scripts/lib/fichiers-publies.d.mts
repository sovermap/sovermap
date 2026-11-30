// Types of scripts/lib/fichiers-publies.mjs (plain JavaScript, so that the .mjs tool imports it without a build).
export declare function texteSur(octets: Uint8Array): string | null;
export declare function membresTar(tar: Uint8Array): Generator<{ nom: string; type: string; contenu: Uint8Array }>;
