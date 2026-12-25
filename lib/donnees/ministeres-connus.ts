// The ministries and services by the identifier the DILA's Référentiel gives them, which stays when a name changes, with
// the names their pages have had, the latest first. The name shown is always the day's data, never this table: it serves
// the old address of a renamed ministry, which leads to the page of its new name (lib/donnees/ministeres.ts,
// anciennesAdresses), and the monthly check, which says a name that is not here (scripts/controle/controle.mjs). When a
// name changes, write the new one in front of the old one, and its English words in lib/i18n/ministeres-en.ts. When a
// ministry goes, its line stays here and MINISTERES_REMPLACES says which one took its sites. Pure. No dependency: Node runs
// this file as it is.
export const MINISTERES_CONNUS: ReadonlyMap<string, readonly [string, ...string[]]> = new Map<
  string,
  readonly [string, ...string[]]
>([
  ["051be6c4-2693-45e0-9644-b84049e57f02", ["Ministère de la Ville et du Logement"]],
  [
    "05f90b6a-e3d9-4a41-a919-2e2f2d77e517",
    [
      "Ministère de la Transition écologique, de la Biodiversité et des Négociations internationales sur le Climat et la Nature",
    ],
  ],
  ["0c78ef90-614a-4fcb-b7af-449f6c66f6b6", ["Ministère des Transports"]],
  ["0dd547d8-44fb-4af8-8768-dc8a95614f0d", ["Ministère des Outre-mer"]],
  ["2fd089d2-669f-4a91-80b2-b345db391349", ["Ministère des Sports, de la Jeunesse et de la Vie associative"]],
  ["3ed2f725-e077-4973-a531-498e13fc7861", ["Ministère de l'Éducation nationale"]],
  [
    "45e488a2-c977-487f-b62f-19b4d6504d9c",
    ["Ministère de l'Agriculture, de l'Agro-alimentaire et de la Souveraineté alimentaire"],
  ],
  ["4ca60afd-3886-434c-80bb-f6bc55581323", ["Ministère de l'Enseignement supérieur, de la Recherche et de l'Espace"]],
  ["7b9ab6ab-c8e4-4cfd-a63b-02416d0d5551", ["Ministère de l'Aménagement du Territoire et de la Décentralisation"]],
  ["7bc12104-b232-46a6-a6d7-85bcf2dfccf1", ["Ministère de la Justice"]],
  ["8bf937ca-0ca1-4236-87da-42fbdc469d56", ["Secrétariat de l'Observatoire des impacts environnementaux du numérique"]],
  ["9f101ac7-9a0e-4d62-8b27-8109876dff94", ["Ministère de l'Action et des Comptes publics"]],
  ["a515667c-6dc0-4544-a1a8-2cf13d7da23b", ["Premier ministre"]],
  ["ac1a7fdb-50f4-4599-b306-ec06b7250965", ["Ministère de l'Europe et des Affaires étrangères"]],
  ["bdf8e6d1-1476-42a1-ae61-1a7f06596811", ["Secrétariat du Conseil de défense et de sécurité nationale"]],
  ["c29c11e6-42b7-4dd7-a8df-78069421a8c3", ["Centre national de contre-terrorisme (CNCT)"]],
  [
    "c4195774-f535-4d82-b03f-d5f0c6b08635",
    ["Ministère de l'Économie, des Finances et de la Souveraineté industrielle, énergétique et numérique"],
  ],
  ["d24d1af2-c506-4b10-82e8-ab92b8e959d2", ["Ministère des Armées et des Anciens combattants"]],
  [
    "d2d5b079-abd0-441a-8abc-cea5a569c15c",
    ["Ministère des petites et moyennes Entreprises, du Commerce, de l'Artisanat, du Tourisme et du Pouvoir d'achat"],
  ],
  [
    "d46810a3-6ed7-4a94-b950-1be135e43ad3",
    ["Ministère de la Santé, des Familles, de l'Autonomie et des Personnes handicapées"],
  ],
  ["d87a9ffa-6ea4-4717-bfce-f84e67746ddb", ["Médiation du crédit aux entreprises"]],
  ["da1d6275-6710-485d-a249-282cac69dfe7", ["Ministère de la Culture"]],
  ["f130ad96-4a81-4eb4-a40c-0539edad5fff", ["Ministère du Travail et des Solidarités"]],
  ["fa33b07a-3f71-46d4-b682-569c9faf211e", ["Ministère de l'Intérieur"]],
]);

/**
 * The ministries that the directory no longer lists, by their identifier, each with the identifier of the one whose page
 * its old addresses lead to; null when none took its place (its addresses then answer « not found », on purpose).
 */
export const MINISTERES_REMPLACES: ReadonlyMap<string, string | null> = new Map<string, string | null>([]);

/** What a published name may hold: letters, digits, spaces and a few signs, and nothing that an issue would interpret. */
const NOM_LISIBLE = /^[\p{L}\d '’(),.-]{1,200}$/u;

const lisible = (nom: string, id: string): string =>
  NOM_LISIBLE.test(nom) ? nom : `nom illisible (${id.slice(0, 36)})`;

/** What the day's names (index/ministeres.json) say that the table above does not. */
export type EcartsDesMinisteres = {
  /** New, or under another name: the page follows alone, its English words and the address it leaves do not. */
  nouveaux: string[];
  /** Known, and no longer listed: the page is gone. */
  disparus: string[];
  /** Listed without a name: no page is made. */
  sansNom: string[];
};

/** Null: this is not the index. */
export function ecartsDesMinisteres(
  index: unknown,
  remplaces: ReadonlyMap<string, string | null> = MINISTERES_REMPLACES,
): EcartsDesMinisteres | null {
  if (typeof index !== "object" || index === null || Array.isArray(index)) return null;
  const ecarts: EcartsDesMinisteres = { nouveaux: [], disparus: [], sansNom: [] };
  const presents = new Set<string>();
  for (const [id, brut] of Object.entries(index) as [string, unknown][]) {
    presents.add(id);
    const nom = (brut as { nom?: unknown } | null)?.nom;
    if (typeof nom !== "string" || nom.trim() === "") ecarts.sansNom.push(id.slice(0, 36));
    // The table first: a name written there is known, whatever signs it holds.
    else if (MINISTERES_CONNUS.get(id)?.[0] !== nom.replaceAll("’", "'")) ecarts.nouveaux.push(lisible(nom, id));
  }
  for (const [id, [nom]] of MINISTERES_CONNUS)
    if (!presents.has(id) && !remplaces.has(id)) ecarts.disparus.push(lisible(nom, id));
  return ecarts;
}
