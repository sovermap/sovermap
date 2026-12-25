// What one weekly re-reading makes of its readings: the file to publish (relecture/sources.json) and the report in French.
// Pure: no network, no file. A record that did not read keeps the marks, the notes and the landmark it had, and the day
// since when it has not read; so does every record of a register left aside (regles.ts, registreDouteux).
import { ficheDe, REGISTRES, type Registre } from "../../pipeline/relecture";
import {
  type Attendu,
  comparer,
  type Comparaison,
  joursApres,
  registreDe,
  registreDouteux,
  type Repere,
  type Seconde,
  secondeRevenue,
} from "./regles";
import type { Faits } from "./registres";

/** « Si plus de dix domaines de l'État changent de case d'un coup, rien ne part » (docs/sources.md). */
export const SITES_AU_PLUS = 10;
/** Days without reading a record before a person is told. */
export const ILLISIBLE_JOURS = 28;

/** The published file, less its checksum (pipeline/relecture.ts, ecrireRelecture). */
export type EtatRelecture = {
  version: 1;
  date: string;
  /** What the collection applies (pipeline/relecture.ts). */
  marques: string[];
  /** Everything that is not as expected, marks included: « <record>:<what> ». */
  notes: string[];
  reperes: Record<string, Repere>;
  /** The records that did not read, and since which day. */
  illisibles: Record<string, string>;
};

export type Relue = {
  etat: EtatRelecture;
  /** The marks that the last file did not have. */
  nouvelles: string[];
  /** The notes that the last file did not have. */
  notesNouvelles: string[];
  /** The records that have just passed four weeks without reading. */
  tropLongtemps: string[];
  /** The registers left aside this time, whole. */
  ecartes: Registre[];
  /** Records read, by register. */
  lues: Record<string, { fiches: number; illisibles: number }>;
};

export function relectureDe(o: {
  date: string;
  attendus: ReadonlyMap<string, Attendu>;
  secondes: readonly Seconde[];
  ancien: EtatRelecture | null;
  lus: ReadonlyMap<string, Faits | null>;
}): Relue {
  const { date, attendus, secondes, ancien, lus } = o;
  const enVigueur = new Set(ancien?.marques ?? []);
  const etat: EtatRelecture = { version: 1, date, marques: [], notes: [], reperes: {}, illisibles: {} };
  const marques = new Set<string>();
  const ecartes: Registre[] = [];
  const lues: Relue["lues"] = {};
  const suivies = [...new Set([...attendus.keys(), ...secondes.flatMap((s) => ficheDe(s.adresse) ?? [])])].sort();
  for (const registre of REGISTRES) {
    const fiches = suivies.filter((f) => registreDe(f) === registre);
    const comparees = new Map<string, Comparaison>();
    for (const fiche of fiches) {
      const [attendu, faits] = [attendus.get(fiche), lus.get(fiche) ?? null];
      if (attendu !== undefined && faits !== null)
        comparees.set(fiche, comparer(fiche, attendu, faits, ancien?.reperes[fiche], date));
    }
    const illisibles = fiches.filter((f) => (lus.get(f) ?? null) === null);
    const contredites = [...comparees.values()].filter((c) =>
      c.marques.some((m) => m.startsWith("-") && !enVigueur.has(m)),
    );
    const ecarte = registreDouteux(fiches.length, illisibles.length + contredites.length);
    if (ecarte) ecartes.push(registre);
    lues[registre] = { fiches: fiches.length, illisibles: ecarte ? fiches.length : illisibles.length };
    for (const fiche of ecarte ? fiches : illisibles) {
      for (const m of [`-${fiche}`, `-${fiche}:mere`, `~${fiche}`]) if (enVigueur.has(m)) marques.add(m);
      etat.notes.push(...(ancien?.notes ?? []).filter((n) => n.startsWith(`${fiche}:`)));
      const repere = ancien?.reperes[fiche];
      if (repere !== undefined) etat.reperes[fiche] = repere;
      etat.illisibles[fiche] = ancien?.illisibles[fiche] ?? date;
    }
    if (!ecarte)
      for (const [fiche, c] of comparees) {
        for (const m of c.marques) marques.add(m);
        etat.notes.push(...c.notes);
        if (c.repere !== undefined) etat.reperes[fiche] = c.repere;
      }
  }
  for (const s of secondes) {
    const fiche = ficheDe(s.adresse) ?? "";
    const marque = `+${s.usage}:${s.producteur}:${fiche}`;
    const faits = etat.illisibles[fiche] === undefined ? (lus.get(fiche) ?? null) : null;
    if (faits === null ? enVigueur.has(marque) : secondeRevenue(s, faits, date)) marques.add(marque);
  }
  etat.marques = [...marques].sort();
  etat.notes = [...new Set(etat.notes)].sort();
  const notesConnues = new Set(ancien?.notes ?? []);
  const seuil = joursApres(date, -ILLISIBLE_JOURS);
  return {
    etat,
    nouvelles: etat.marques.filter((m) => !enVigueur.has(m)),
    notesNouvelles: etat.notes.filter((n) => !notesConnues.has(n)),
    tropLongtemps: Object.entries(etat.illisibles)
      .filter(
        ([, depuis]) => depuis <= seuil && (ancien === null || depuis > joursApres(ancien.date, -ILLISIBLE_JOURS)),
      )
      .map(([fiche]) => fiche),
    ecartes,
    lues,
  };
}

const NOMS: Record<Registre, string> = {
  ripe: "RIPE NCC (réseaux)",
  sirene: "Sirene (sociétés françaises)",
  gleif: "GLEIF (codes LEI)",
  "companies-house": "Companies House (Royaume-Uni)",
  colorado: "registre du Colorado",
};
/** What each note says (regles.ts, `comparer`). */
const PHRASES: Record<string, string> = {
  fermee: "le registre dit la société fermée : cette fiche ne prouve plus rien",
  absente: "la fiche n'est plus au registre : elle ne prouve plus rien",
  titulaire: "le registre nomme un autre titulaire : le réseau sort de nos tables",
  "autre-pays": "le siège a changé de pays : cette fiche ne prouve plus rien",
  meres: "la société mère déclarée n'est plus la même",
  pays: "le registre écrit un pays de plus ou de moins",
  nom: "le nom écrit au registre a changé",
  code: "le titulaire a une nouvelle fiche, sous le même nom",
  echue: "le LEI n'a pas été renouvelé à temps",
  "ecart-pays": "le registre et notre table ne disent pas le même pays",
  "ecart-titulaire": "le registre et notre table n'écrivent pas le même titulaire",
};

/** The notes that a person has to look at: the others are for the record. */
const A_REGARDER = /:(?:fermee|absente|titulaire|autre-pays|meres|ecart-pays|ecart-titulaire)$/;
export const aRegarder = (relu: Relue, sites: readonly string[]): boolean =>
  sites.length > 0 || relu.tropLongtemps.length > 0 || relu.notesNouvelles.some((n) => A_REGARDER.test(n));

const jourDit = (date: string) => date.split("-").reverse().join("/");
const MAX_LIGNES = 40;
const lignes = (toutes: readonly string[]): string[] => [
  ...toutes.slice(0, MAX_LIGNES).map((l) => `- ${l}`),
  ...(toutes.length > MAX_LIGNES ? [`- et ${toutes.length - MAX_LIGNES} de plus.`] : []),
];

/** The report: the run's summary and the issue. `usages`: what our tables use a record for (« société x », « AS64496 »). */
export function rapportDe(
  relu: Relue,
  { sites, publier, usages }: { sites: readonly string[]; publier: boolean; usages: ReadonlyMap<string, string[]> },
): string {
  const phrase = (note: string) => {
    const fin = note.lastIndexOf(":");
    const [fiche, quoi] = [note.slice(0, fin), note.slice(fin + 1)];
    return `\`${fiche}\` (${usages.get(fiche)?.join(", ") ?? "seconde source"}) : ${PHRASES[quoi] ?? quoi}.`;
  };
  const revenues = relu.nouvelles.filter((m) => m.startsWith("+"));
  const bloc = (titre: string, contenu: string[]) => (contenu.length === 0 ? [] : [`## ${titre}`, "", ...contenu, ""]);
  return [
    `# Relecture des sources du ${jourDit(relu.etat.date)}`,
    "",
    ...REGISTRES.map((r) => {
      const { fiches, illisibles } = relu.lues[r] ?? { fiches: 0, illisibles: 0 };
      if (relu.ecartes.includes(r)) return `- ${NOMS[r]} : ${fiches} fiches, laissées de côté cette fois.`;
      return `- ${NOMS[r]} : ${fiches} fiches${illisibles === 0 ? "" : `, dont ${illisibles} illisibles cette fois`}.`;
    }),
    "",
    ...bloc(
      "Ce qui a changé",
      lignes([
        ...relu.notesNouvelles.map(phrase),
        ...revenues.map((m) => `\`${m}\` : cette source compte de nouveau.`),
      ]),
    ),
    ...bloc(
      "Les sites de l'État",
      sites.length === 0
        ? []
        : [
            publier
              ? `${sites.length === 1 ? "1 site de l'État change" : `${sites.length} sites de l'État changent`} de case, dès que cette relecture s'applique : ${sites.join(", ")}.`
              : `${sites.length} sites de l'État changeraient de case d'un coup, plus de ${SITES_AU_PLUS} : rien n'est publié. Il faut relire ces fiches à la main. Les premiers : ${sites.slice(0, 20).join(", ")}.`,
          ],
    ),
    ...bloc(
      "Illisibles depuis quatre semaines",
      lignes(relu.tropLongtemps.map((f) => `\`${f}\` (${usages.get(f)?.join(", ") ?? "seconde source"})`)),
    ),
  ].join("\n");
}
