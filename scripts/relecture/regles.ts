// From what the registers say to the marks of the weekly re-reading (pipeline/relecture.ts says what each mark does). Pure:
// no network, no file. A record is compared with the first reading made after its row was last read by hand: its
// « landmark », kept in the published file as codes and prints, never a name. What the tables say of it (its country, the
// holder of a network) is compared with that first reading: a gap there is for a person to look at, never a mark.
import { ficheDe, type Registre } from "../../pipeline/relecture";
import type { Source } from "../../pipeline/societes";
import type { Referentiels } from "../historique/rejouer";
import { empreinte, type Faits, nomNormalise } from "./registres";

/** What the tables expect of a record, from every row that cites it. */
export type Attendu = {
  /** The last day a person read it: a newer reading by hand starts a new landmark. */
  lu_le: string;
  /** The countries of the companies that it identifies: a record may identify a company and name another. */
  pays: string[];
  /** The holder's name written in the row of the network. */
  titulaire?: string;
  /** Whether a link to a parent rests on it. */
  lien: boolean;
  /** The rows of our tables that cite it, for the report: « société exemple », « AS64496 ». */
  usages: string[];
};
export type Repere = { lu_le: string; pays?: string; nom?: string; code?: string; meres?: string };

/**
 * A second source that may count again: a LEI that had lapsed when the tables were written. It counts from the day its
 * record is renewed and says again what is written here, word for word: the name, the country and the number of the company
 * in its own register.
 */
export type Seconde = {
  /** What it proves: « societe:<key> » (who the company is, and where), or « as:<number> » (who holds the network). */
  usage: string;
  producteur: string;
  adresse: string;
  attendu: { nom: string; pays: string; numero: string };
};
export type ReferentielRelecture = { version: string; secondes: Seconde[] };

/** Days after its renewal date before a LEI stops counting: a renewal is often a few days late. */
export const RETARD_ADMIS_JOURS = 30;

export function attendusDe({ societes, tableAs, cdn }: Referentiels): Map<string, Attendu> {
  const attendus = new Map<string, Attendu>();
  const noter = (usage: string, source: Source, plus: (a: Attendu, fiche: string) => void = () => undefined) => {
    const fiche = ficheDe(source.url);
    if (fiche === null) return;
    const a = attendus.get(fiche) ?? { lu_le: source.lu_le, pays: [], lien: false, usages: [] };
    if (source.lu_le > a.lu_le) a.lu_le = source.lu_le;
    if (!a.usages.includes(usage)) a.usages.push(usage);
    plus(a, fiche);
    attendus.set(fiche, a);
  };
  for (const [cle, s] of Object.entries(societes.societes)) {
    for (const source of s.sources)
      noter(`société ${cle}`, source, (a) => {
        if (!a.pays.includes(s.pays)) a.pays.push(s.pays);
      });
    for (const source of s.sources_mere) noter(`société ${cle}`, source, (a) => (a.lien = true));
  }
  for (const [asn, l] of Object.entries(tableAs.as))
    for (const source of l.sources)
      noter(`AS${asn}`, source, (a, fiche) => {
        if (fiche === `ripe:as${asn}`) a.titulaire = l.titulaire_registre;
      });
  for (const f of cdn.fournisseurs) for (const source of f.sources_societe ?? []) noter(`relais ${f.id}`, source);
  return attendus;
}

export const joursApres = (date: string, jours: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + jours * 86_400_000).toISOString().slice(0, 10);

/** Whether a country expected is one of the record's: « ?? » is a seat abroad, so any country but France. */
const paysAttendu = (attendus: readonly string[], lus = ""): boolean =>
  attendus.length === 0 ||
  lus === "" ||
  attendus.some((p) => lus.split(" ").includes(p) || (lus === "??" && p !== "FR"));

/** What a landmark keeps of a record, and what a later reading compares. */
const SUIVIS = ["pays", "nom", "code", "meres"] as const;

export type Comparaison = { marques: string[]; notes: string[]; repere: Repere | undefined };

/** One record against what the tables expect of it. `date`: the day of the reading. */
export function comparer(
  fiche: string,
  attendu: Attendu,
  faits: Faits,
  ancien: Repere | undefined,
  date: string,
): Comparaison {
  const memeLecture = ancien?.lu_le === attendu.lu_le ? ancien : undefined;
  if (faits.etat !== "en-vigueur")
    return { marques: [`-${fiche}`], notes: [`${fiche}:${faits.etat}`], repere: memeLecture };
  // A field that the landmark does not have yet joins it, and contradicts nothing: a register that had left it empty, or a
  // link to a parent written since. A field that it has and that the register no longer gives is a change.
  const repere: Repere = {
    ...Object.fromEntries(SUIVIS.flatMap((k) => (faits[k] === undefined ? [] : [[k, faits[k]]]))),
    ...memeLecture,
    lu_le: attendu.lu_le,
  };
  const change = SUIVIS.filter((k) => faits[k] !== repere[k]);
  const marques: string[] = [];
  const notes = change.map((k) => `${fiche}:${k}`);
  // The holder of a network has a handle and a name: when both are others, it is another holder. One alone is a new name, or
  // a new record of the same organisation.
  if (change.includes("nom") && change.includes("code")) notes.push(`${fiche}:titulaire`);
  if (change.includes("pays") && !paysAttendu(attendu.pays, faits.pays)) notes.push(`${fiche}:autre-pays`);
  if (notes.length > change.length) marques.push(`-${fiche}`);
  else if (change.includes("meres") && attendu.lien) marques.push(`-${fiche}:mere`);
  // The first time that a field reads, it is compared with the table.
  const premiere = (k: (typeof SUIVIS)[number]) =>
    memeLecture === undefined || (memeLecture[k] === undefined && faits[k] !== undefined);
  if (premiere("pays") && !paysAttendu(attendu.pays, faits.pays)) notes.push(`${fiche}:ecart-pays`);
  if (premiere("nom") && attendu.titulaire !== undefined && faits.nom !== empreinte(nomNormalise(attendu.titulaire)))
    notes.push(`${fiche}:ecart-titulaire`);
  if (faits.echeance !== undefined && faits.echeance < date) {
    notes.push(`${fiche}:echue`);
    if (joursApres(faits.echeance, RETARD_ADMIS_JOURS) < date) marques.push(`~${fiche}`);
  }
  return { marques, notes, repere };
}

/** Whether the record of a source of the written list is renewed, and says again exactly what the list expects. */
export const secondeRevenue = (s: Seconde, faits: Faits, date: string): boolean =>
  faits.etat === "en-vigueur" &&
  faits.echeance !== undefined &&
  faits.echeance >= date &&
  faits.nom === empreinte(nomNormalise(s.attendu.nom)) &&
  faits.pays?.split(" ").includes(s.attendu.pays) === true &&
  faits.numero === s.attendu.numero;

const MOTS_ATTENDUS = ["nom", "pays", "numero"] as const;

/** The written list, checked against the tables: what is wrong in it, in French; nothing when all of it can serve. */
export function verifierSecondes(liste: ReferentielRelecture, { societes, tableAs }: Referentiels): string[] {
  return liste.secondes.flatMap((s, i) => {
    const ou = `seconde source ${i + 1} (${s.usage})`;
    const [sorte = "", cle = ""] = s.usage.split(":");
    const ligne = sorte === "societe" ? societes.societes[cle] : sorte === "as" ? tableAs.as[cle] : undefined;
    const fiche = ficheDe(s.adresse);
    return [
      ...(ligne === undefined ? [`${ou} : aucune ligne de nos tables`] : []),
      ...(Object.hasOwn(societes.producteurs, s.producteur) ? [] : [`${ou} : producteur absent de la liste`]),
      ...(fiche?.startsWith("gleif:") === true ? [] : [`${ou} : l'adresse n'est pas celle d'une fiche LEI`]),
      ...MOTS_ATTENDUS.filter((m) => typeof s.attendu[m] !== "string" || s.attendu[m] === "").map(
        (m) => `${ou} : ${m} attendu absent`,
      ),
      ...(fiche !== null && ligne !== undefined && ligne.sources.some((x) => ficheDe(x.url) === fiche)
        ? [`${ou} : cette fiche soutient déjà la ligne`]
        : []),
    ];
  });
}

/** Above this share of a register's records that cannot be read or say something else at once, the register is not trusted. */
const PART_DOUTEUSE = 0.05;
const AU_MOINS_DOUTEUSES = 5;

/** Whether a register must be left aside this time: a changed page or a breakdown is not hundreds of closed companies. */
export const registreDouteux = (lues: number, douteuses: number): boolean =>
  douteuses >= AU_MOINS_DOUTEUSES && douteuses > PART_DOUTEUSE * lues;

/** The register of a record: « gleif:… ». */
export const registreDe = (fiche: string): Registre => fiche.slice(0, fiche.indexOf(":")) as Registre;
