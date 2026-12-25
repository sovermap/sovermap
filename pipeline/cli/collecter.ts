// The daily collection (plan § 4 to § 13):
//   npx tsx pipeline/cli/collecter.ts --travail <dir> [--veille <dir>] [--donnees <dir>] [--resolveur 127.0.0.1:5300]
//     [--controle 9.9.9.9] [--temoins 1.1.1.1] [--conteneur <docker name>] [--date AAAA-MM-JJ] [--limite N]
//     [--noms-par-seconde 25] [--iptoasn <ip2asn-combined-AAAA-MM-JJ.tsv.gz>] [--essai] [--essai-disjoncteur]
// Downloads of the day, the reference list, the DNS measurement at the polite pace with its controls, the
// classification, yesterday classified again with today's rules, the guards, and the state to publish, written to
// <travail>/sortie/. Exit 0: every guard passes and <travail>/sortie/ may be published; exit 2: a guard failed and
// nothing may be published (<travail>/resume.md says why); exit 1: an error. Outside GitHub Actions, 200 names at most.
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { gunzipSync, gzipSync } from "node:zlib";
import type { PlagesOfficielles, ReferentielCdn } from "../cdn";
import { collecter, type OptionsCollecte, POLITESSE, type UrgenceDuJour } from "../collecte";
import {
  ClientCadence,
  ControleEnContinu,
  controler,
  planDeControle,
  type ReferentielTemoins,
  verifierTemoins,
} from "../controle";
import { donneesPubliees, referenceACiter, statutDe } from "../citer";
import { coucheAdresses, type ContexteV1, coucheReseauPubliable } from "../couches";
import { CompteurServeurs, type DebitServeurs } from "../debit-serveurs";
import { cheminDiagnostic, diagnosticDesEchecs } from "../diagnostic";
import { lireDila, type ReferentielDila } from "../dila";
import { ClientUdp } from "../dns-bas";
import {
  type AccordReporte,
  construireEtat,
  type Controles,
  type Mesures,
  type ObservationsDuJour,
  type Pannes,
  veilleEtAccords,
} from "../etat-du-jour";
import { type Garde, gardesPannes, gardeTerme, veilleUtilisable as veilleUtilisableDe, verifierLimite } from "../garde";
import { gunzipBorne } from "../gzip";
import { journalPublie } from "../journal-publie";
import { type MesureNom, type MesureZone, mesurerNom } from "../mesure";
import { REGLES_EXCLUSION } from "../noms";
import { lireReferentielDemarches } from "../observatoire";
import { fichiersOuverts, verifierOuvertes } from "../ouvertes";
import {
  type AdressesDemarches,
  cleDemarches,
  construireListe,
  type CopieListe,
  type CopiePerimetre,
  lireCopiePerimetre,
} from "../perimetre";
import { ajouterEcarts, donneesPersonnelles, type Ecarts, textesAs } from "../personnelles";
import { appliquerDeclarations, lireDeclarations, marqueurRegles, resumeDeclarations } from "../plages-fournisseurs";
import { plagesDesRelais } from "../plages-relais";
import {
  controleDu,
  type EtatRegleInterne,
  lireEtatRegleInterne,
  reposerNoms,
  TEXTE_REGLE_INTERNE,
} from "../regle-interne";
import { generateur, melanger } from "../politesse";
import { domaineEnregistrable, lireListeSuffixes } from "../psl";
import {
  bilan,
  chiffres,
  type EnregistrementDomaine,
  type EnregistrementNom,
  type Etat,
  type Fichiers,
  fragments,
  historique,
  historiqueRelu,
  index,
  joursDeChangement,
  journal,
  jsonStable,
  SEUIL_DISJONCTEUR,
  SEUIL_ECHECS,
  sha256,
  VERSION_SCHEMA,
  domaineAJour,
  nomAJour,
} from "../publication";
import { paysDesAs, titulairesRipe } from "../registres";
import { TableIpToAsn, TableRis } from "../reseau";
import { fichiersSchemas, schemaDe, valider } from "../schemas";
import {
  chaineDepuisSociete,
  maillonsDe,
  mereCherchee,
  type ReferentielAs,
  type ReferentielSocietes,
  siegeRetenu,
  validerReferentiels,
} from "../societes";
import { avecRelecture, CHEMIN_RELECTURE, lireRelecture, marquesLues } from "../relecture";
import { fusionnerSecondAvis, lireSecondAvis, type SecondAvis } from "../second-avis";
import { agentUtilisateur, Telechargeur } from "../sources";
import type { ResultatSpf } from "../spf";
import { type EtatSource, releverManuel, sirensDuJour, telechargerSources } from "../telechargements";
import { joursDeCollecte } from "../collectes";
import { ligneEchecsParRegistre } from "../echecs-par-registre";
import { fusionnerTranches, lireTranche, type ResultatTranche, type Tranche, trancheDe } from "../tranches";
import { lireCopieAnnuaire } from "../annuaire-local";
import { communesSeules, indexCommunes, lireGuichetsPublies, territoiresDesDomaines } from "../territoires";
import { indexTerritoires, lireNomsCog } from "../territoires-index";
import { lireZip } from "../zip";

/** Records built reduced (an error, or a value their schema refuses): above 0.1 % of all, nothing is published. */
const SEUIL_REDUITES = 0.001;

/** The version of the records' building (couches.ts, etat-du-jour.ts): a change rebases the state like new rules. */
const VERSION_CLASSEMENT = 2;

/** After an emergency stop, the failures asked again to Quad9, for the diagnosis only (the day is never published). */
const CONFIRMATIONS_APRES_ARRET = 50;

/** The method's version (docs/methode.md § 11): 0.7, the written producer of every source, and the relays' own proof. */
const METHODE = "0.7";
const RACINE = process.cwd();

const { values: o } = parseArgs({
  options: {
    travail: { type: "string" },
    veille: { type: "string" },
    // The second opinion of the pass that followed yesterday's publication (C.2): read with yesterday's observations.
    "second-avis": { type: "string" },
    donnees: { type: "string" },
    resolveur: { type: "string", default: "127.0.0.1:5300" },
    controle: { type: "string", default: "9.9.9.9" },
    temoins: { type: "string", default: "1.1.1.1" },
    conteneur: { type: "string" },
    date: { type: "string" },
    limite: { type: "string" },
    "noms-par-seconde": { type: "string", default: "25" },
    // A local trial may wait less between two attempts (the collection on the runners keeps 10 minutes).
    "delai-reprise-minutes": { type: "string", default: "10" },
    // The time limits of the day's job (330 minutes); a trial, capped at 60 minutes, passes shorter ones (collecte.yml).
    "echeance-minutes": { type: "string", default: "255" },
    "fin-reprises-minutes": { type: "string", default: "290" },
    "fin-controles-minutes": { type: "string", default: "300" },
    // Past it the first pass's end is of no use: ten minutes before the job's own limit, for its files (collecte.yml).
    "fin-utile-minutes": { type: "string", default: "320" },
    // The start of the job, when its time limits count from there rather than from this process (collecte.yml: the
    // wait for a trial and the preparation come first).
    "debut-tache": { type: "string" },
    // IPtoASN, surveyed by hand (docs/sources.md, card 18): its files are closed to robots, never downloaded here.
    iptoasn: { type: "string" },
    essai: { type: "boolean", default: false },
    // A trial that trips the circuit breaker on purpose (nothing is published).
    "essai-disjoncteur": { type: "boolean", default: false },
    // The collection split into jobs of one run: « --tranche 1 » then « --tranche 2 » measure each half of
    // the list (pipeline/tranches.ts), one job after the other; « --assembler » puts them together and builds the day.
    // Without either, one job does it all (a local trial).
    tranche: { type: "string" },
    assembler: { type: "boolean", default: false },
  },
});

/** The half this job measures (B.8), or null: the whole list, in one job (or the assembly, which measures nothing). */
const TRANCHE = ((): Tranche | null => {
  if (o.tranche === undefined) return null;
  if (o.assembler) throw new Error("--tranche et --assembler ne vont pas ensemble");
  if (o.tranche !== "1" && o.tranche !== "2") throw new Error(`--tranche : 1 ou 2 (reçu « ${o.tranche} »)`);
  return o.tranche === "1" ? 1 : 2;
})();

/**
 * What the first half keeps for the second half and the assembly (B.8), in its work folder (the run's artifact): the
 * day and the start of its measurement, the sources' states (their files beside it, never downloaded twice a day) and
 * the fourth rule's state (asked to Quad9 once a day), so that every job builds the same list.
 */
type JourTranche1 = { date: string; debut: string; sources: EtatSource[]; regleInterne: EtatRegleInterne };

/**
 * The start of the job (--debut-tache, an instant of UTC), checked as soon as it is read: at most 3 hours before now
 * (a job's own preparation never lasts so long) and never after it. Without it, this process's start.
 */
function debutDeLaTache(valeur: string | undefined, maintenant: Date): Date {
  if (valeur === undefined) return maintenant;
  const debut = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(valeur) ? new Date(valeur) : null;
  const ecart = debut === null ? Number.NaN : maintenant.getTime() - debut.getTime();
  if (debut === null || !(ecart >= -60_000 && ecart <= 3 * 3_600_000)) {
    throw new Error(`--debut-tache : un instant UTC des 3 dernières heures (reçu « ${valeur.slice(0, 40)} »)`);
  }
  return debut;
}

function lireJourTranche1(travail: string): JourTranche1 {
  const j = json<Partial<JourTranche1>>(travail, "jour.json");
  const regle = lireEtatRegleInterne(j.regleInterne);
  if (typeof j.date !== "string" || typeof j.debut !== "string" || !Array.isArray(j.sources) || regle === null) {
    throw new Error("jour.json de la tranche 1 : illisible");
  }
  if (Number.isNaN(Date.parse(j.debut))) throw new Error("jour.json de la tranche 1 : début illisible");
  return { date: j.date, debut: j.debut, sources: j.sources, regleInterne: regle };
}

/**
 * The time limits, in whole minutes, checked as soon as they are read: a wrong value stops the
 * run before any download, any question and the mark « measurement started ».
 */
const LIMITES = ((): readonly [number, number, number, number] => {
  const [echeance = 0, finReprises = 0, finControles = 0, finUtile = 0] = (
    ["echeance-minutes", "fin-reprises-minutes", "fin-controles-minutes", "fin-utile-minutes"] as const
  ).map((nom) => {
    const minutes = Number(o[nom]);
    if (!Number.isInteger(minutes) || minutes < 1) {
      throw new Error(`--${nom} : un nombre entier de minutes, au moins 1 (reçu « ${o[nom] ?? ""} »)`);
    }
    return minutes;
  });
  if (!(echeance <= finReprises && finReprises <= finControles)) {
    throw new Error("--echeance-minutes, --fin-reprises-minutes et --fin-controles-minutes doivent aller croissant");
  }
  if (finUtile < finControles) throw new Error("--fin-utile-minutes ne peut pas venir avant --fin-controles-minutes");
  return [echeance, finReprises, finControles, finUtile];
})();

/** The best pace a half has kept over its whole first pass, in domains a second (3.3 on 20/12/2026), rounded up. */
const MEILLEUR_DEBIT = 3.5;

const lire = (...morceaux: string[]) => readFileSync(path.join(...morceaux), "utf8");
const json = <T>(...morceaux: string[]) => JSON.parse(lire(...morceaux)) as T;
/** A published file of the « donnees » branch, parsed; null when it is absent or unreadable (checked by its user). */
const lireJsonPublie = (donnees: string, chemin: string): unknown => {
  const p = path.join(donnees, chemin);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as unknown;
  } catch {
    return null;
  }
};
const adresseEtPort = (valeur: string): [string, number] => {
  const [hote, port] = valeur.split(":");
  return [hote ?? valeur, port === undefined ? 53 : Number(port)];
};

// ---------------------------------------------------------------------------------------------------------------
// The referentials of the repository (the rules of the day).

function referentiels() {
  const copies: CopieListe[] = readdirSync(path.join(RACINE, "referentiels/listes"))
    .flatMap((f) => {
      const date = /^liste-dinum-(\d{4}-\d{2}-\d{2})\.csv$/.exec(f)?.[1];
      return date === undefined ? [] : [{ date, csv: lire(RACINE, "referentiels/listes", f) }];
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  // The dated copies of the « État » perimeter's open lists: the latest of each source, read and checked
  // (pipeline/perimetre.ts, lireCopiePerimetre).
  const FICHIERS_PERIMETRE = {
    sig: /^sig-(\d{4}-\d{2}-\d{2})\.csv$/,
    mesr: /^mesr-(\d{4}-\d{2}-\d{2})\.csv$/,
  } as const;
  const fichiersPerimetre = readdirSync(path.join(RACINE, "referentiels/perimetre"));
  const perimetre: CopiePerimetre[] = (["sig", "mesr"] as const).flatMap((source) => {
    const fichier = fichiersPerimetre
      .filter((f) => FICHIERS_PERIMETRE[source].test(f))
      .sort()
      .at(-1);
    const date = fichier === undefined ? undefined : FICHIERS_PERIMETRE[source].exec(fichier)?.[1];
    if (fichier === undefined || date === undefined) return [];
    return [lireCopiePerimetre(source, date, lire(RACINE, "referentiels/perimetre", fichier))];
  });
  const fichierPsl = readdirSync(path.join(RACINE, "referentiels/psl"))
    .filter((f) => /^public_suffix_list-\d{4}-\d{2}-\d{2}\.dat$/.test(f))
    .sort()
    .at(-1);
  if (fichierPsl === undefined) throw new Error("referentiels/psl : aucune Public Suffix List épinglée");
  const psl = lireListeSuffixes(lire(RACINE, "referentiels/psl", fichierPsl));
  const plateformes = json<{ version: string; domaines: string[] }>(RACINE, "referentiels/plateformes-tierces.json");
  const temoins = json<ReferentielTemoins>(RACINE, "referentiels/temoins.json");
  const cdn = json<ReferentielCdn>(RACINE, "referentiels/cdn.json");
  const societes = json<ReferentielSocietes>(RACINE, "referentiels/societes.json");
  const tableAs = json<ReferentielAs>(RACINE, "referentiels/as-societes.json");
  const erreurs = validerReferentiels(cdn, tableAs, societes);
  if (erreurs.length > 0) throw new Error(`référentiels invalides :\n- ${erreurs.join("\n- ")}`);
  // The démarches of the Observatoire's latest edition (fiche 55, C.8), read and checked at the border
  // (pipeline/observatoire.ts): their addresses enter the list, and the day's index of the démarches (D.2) is made from
  // them (pipeline/publication.ts).
  const observatoire = lireReferentielDemarches(json<unknown>(RACINE, "referentiels/demarches.json"));
  const { edition } = observatoire;
  const demarches: AdressesDemarches = {
    date: observatoire.publiee,
    hotes: [...new Set(observatoire.demarches.flatMap((d) => (d.hote === null ? [] : [d.hote])))].sort(),
  };
  const regles = {
    listes: copies.map((c) => c.date),
    perimetre: perimetre.map((c) => `${c.source}:${c.date}:${c.empreinte}`),
    // A new edition, or the same one read again with other addresses, is a change of list (B.7 bis): nothing goes to
    // the journal that day (pipeline/perimetre.ts, cleDemarches).
    demarches: cleDemarches(edition, demarches),
    psl: psl.version,
    plateformes: plateformes.version,
    cdn: cdn.version,
    societes: societes.version,
    as: tableAs.version,
    methode: METHODE,
    schema: VERSION_SCHEMA,
    classement: VERSION_CLASSEMENT,
  };
  return {
    copies,
    perimetre,
    demarches,
    observatoire,
    psl,
    plateformes: new Set(plateformes.domaines),
    temoins,
    cdn,
    societes,
    tableAs,
    regles,
  };
}
type Referentiels = ReturnType<typeof referentiels>;

/**
 * The tables of the day as the weekly re-reading of the registers leaves them (pipeline/relecture.ts), and its marks among
 * the rules of the day: a change of them is a day of new rules, never a move. A file that does not read changes no level:
 * the marks of the last published state stay.
 */
function relues(
  ref: Referentiels,
  donnees: string | undefined,
  reglesPubliees: Record<string, unknown> | undefined,
  date: string,
): Referentiels {
  const fichier = donnees === undefined ? null : path.join(donnees, CHEMIN_RELECTURE);
  if (fichier === null || !existsSync(fichier)) return ref;
  const lue = lireRelecture(readFileSync(fichier, "utf8"));
  if (lue === null) console.log(`::warning::${CHEMIN_RELECTURE} ne se lit pas : les marques du dernier jour restent`);
  const { cdn, societes, tableAs } = ref;
  const { tables, utiles } = avecRelecture(
    { cdn, societes, tableAs },
    lue ?? { date, marques: marquesLues(reglesPubliees?.["relecture"]) ?? [] },
  );
  return { ...ref, ...tables, regles: { ...ref.regles, ...(utiles.length > 0 ? { relecture: utiles } : {}) } };
}

// ---------------------------------------------------------------------------------------------------------------
// The classification context, from a folder of downloaded sources (today's or yesterday's).

// IPtoASN is the day's copy for yesterday too: a new copy surveyed by hand is a change of rules, never
// a move of the hosting. So is the AS table of the day, with the links that the providers' own files corroborate
// (pipeline/plages-fournisseurs.ts): a new file of a provider is never a move either. Nor is a list of a relay
// (pipeline/plages-relais.ts): one that is read for the first time proves the same relay better, on both days.
function contexteDe(
  dossier: string,
  ref: Referentiels,
  risDuJour: boolean,
  iptoasn: string,
  tableAs: ReferentielAs = ref.tableAs,
  plagesDuJour: PlagesOfficielles | null = null,
): ContexteV1 {
  const fichier = (id: string) => path.join(dossier, "sources", id);

  const texte = (id: string) => (existsSync(fichier(id)) ? readFileSync(fichier(id), "utf8") : "");
  const gz = (id: string) => (existsSync(fichier(id)) ? gunzipBorne(readFileSync(fichier(id))).toString("utf8") : "");
  return {
    iptoasn: new TableIpToAsn(existsSync(iptoasn) ? gunzipBorne(readFileSync(iptoasn)).toString("utf8") : ""),
    // Without the day's RIS files, the network layer cannot be « confirmé » (plan § 13.4).
    ris: new TableRis(risDuJour ? [gz("ris-ipv4"), gz("ris-ipv6")] : []),
    cdn: ref.cdn,
    plages:
      plagesDuJour ?? plagesDesRelais((id) => (existsSync(fichier(id)) ? readFileSync(fichier(id), "utf8") : null)),
    coucheReseau: coucheReseauPubliable,
    tableAs,
    societes: ref.societes,
    paysAs: paysDesAs(["ripencc", "arin", "apnic", "lacnic", "afrinic"].map((r) => texte(`rir-${r}`))),
    titulairesRipe: new Map(),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Observations kept for tomorrow (the Actions cache, never published: they hold RIS's answers).

type Observations = {
  date: string;
  noms: [string, MesureNom][];
  domaines: [string, Mesures["domaines"] extends Map<string, infer Z> ? Z : never][];
  hotes: [string, MesureNom][];
  spf: [string, ResultatSpf][];
  controleNoms: [string, { resolveur: string; mesure: MesureNom }][];
  controleMx: [string, string[] | null][];
  /** The failures Quad9 confirmed. */
  pannes?: { noms: string[]; zones: string[] };
  /** The day's share of domains with a confirmed breakdown: tomorrow's guard compares with it. */
  tauxPannes?: number;
  /** The agreements the day's names carried (B.6): tomorrow classifies this day again with them. */
  reports?: [string, AccordReporte][];
};

/** The agreements a day carried (B.6), read back from its observations: only what has their form. */
function lireReports(valeur: unknown): Map<string, AccordReporte> {
  const reports = new Map<string, AccordReporte>();
  if (!Array.isArray(valeur)) return reports;
  for (const paire of valeur as unknown[]) {
    if (!Array.isArray(paire) || paire.length !== 2) continue;
    const [nom, a] = paire as [unknown, unknown];
    if (typeof nom !== "string" || typeof a !== "object" || a === null) continue;
    const { resolveur, le, servi } = a as Record<string, unknown>;
    if (typeof resolveur !== "string" || typeof servi !== "string") continue;
    if (typeof le !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(le)) continue;
    reports.set(nom, { resolveur: resolveur.slice(0, 60), le, servi: servi.slice(0, 2000) });
  }
  return reports;
}

function lireObservations(
  dossier: string,
  secondAvis: SecondAvis | null = null,
): (ObservationsDuJour & { tauxPannes: number | null }) | null {
  const fichier = path.join(dossier, "observations.json.gz");
  if (!existsSync(fichier)) return null;
  const o = JSON.parse(gunzipSync(readFileSync(fichier)).toString("utf8")) as Observations;
  // The second opinion made for that day (C.2) counts as its control, where the day's own control did not answer.
  const controleNoms = new Map(o.controleNoms);
  if (secondAvis !== null) {
    const ajoutes = fusionnerSecondAvis(controleNoms, secondAvis, o.date);
    console.log(`second avis du ${secondAvis.date} : ${ajoutes} réponses ajoutées aux contrôles de la veille`);
  }
  return {
    date: o.date,
    mesures: { noms: new Map(o.noms), domaines: new Map(o.domaines), hotes: new Map(o.hotes), spf: new Map(o.spf) },
    controles: {
      noms: controleNoms,
      mx: new Map(o.controleMx),
      jour: o.date,
      reports: lireReports(o.reports),
    },
    pannes: { noms: new Set(o.pannes?.noms ?? []), zones: new Set(o.pannes?.zones ?? []), resolveur: "quad9" },
    tauxPannes:
      typeof o.tauxPannes === "number" && Number.isFinite(o.tauxPannes) && o.tauxPannes >= 0 && o.tauxPannes <= 1
        ? o.tauxPannes
        : null,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The published state (the « donnees » branch, checked out read-only).

type EtatJson = {
  date: string;
  jours: number;
  versions: { regles: Record<string, unknown> };
  qualite?: { pannesConfirmeesPourcent?: number; regleSousZoneInterne?: unknown };
  /** The days published so far (pipeline/collectes.ts): read back with care, never trusted. */
  collectes?: unknown;
};

function lirePublie(dossier: string | undefined): { etat: Etat; meta: EtatJson } | null {
  if (dossier === undefined || !existsSync(path.join(dossier, "etat.json"))) return null;
  const meta = json<EtatJson>(dossier, "etat.json");
  const noms = new Map<string, EnregistrementNom>();
  const domaines = new Map<string, EnregistrementDomaine>();
  for (const sorte of ["noms", "domaines"] as const) {
    const racine = path.join(dossier, sorte);
    if (!existsSync(racine)) continue;
    for (const haut of readdirSync(racine)) {
      for (const f of readdirSync(path.join(racine, haut))) {
        // A bucket and its parts (<bb>.json, <bb>.1.json…).
        if (!/^[0-9a-f]{2}(\.\d+)?\.json$/.test(f)) continue;
        const contenu = json<Record<string, unknown[]>>(racine, haut, f);
        for (const e of contenu[sorte] ?? []) {
          // Read again in today's schema (a record of schema 2 has no niveauSociete).
          if (sorte === "noms") noms.set((e as EnregistrementNom).nom, nomAJour(e as EnregistrementNom));
          else domaines.set((e as EnregistrementDomaine).domaine, domaineAJour(e as EnregistrementDomaine));
        }
      }
    }
  }
  return { etat: { noms, domaines }, meta };
}

// ---------------------------------------------------------------------------------------------------------------

/** The brake's waits, for the summary: how many questions waited, and for how long in all. */
type Attentes = { ouvertures: number; questions: number; secondes: number };

function suivreDebit(
  conteneur: string | undefined,
  zoneDe: (nom: string) => string,
  estSuffixe: (zone: string) => boolean,
  estUnite: (zone: string) => boolean,
): {
  frein: OptionsCollecte["frein"];
  journal: OptionsCollecte["journal"];
  arreter: () => { debit: DebitServeurs | null; attentes: Attentes };
} {
  const attentes: Attentes = { ouvertures: 0, questions: 0, secondes: 0 };
  if (conteneur === undefined) {
    return { frein: undefined, journal: undefined, arreter: () => ({ debit: null, attentes }) };
  }
  const compteur = new CompteurServeurs(zoneDe, estSuffixe, estUnite);
  const enfant = spawn("docker", ["logs", "-f", "--timestamps", "--since", "1s", conteneur], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const flux of [enfant.stdout, enfant.stderr])
    createInterface({ input: flux }).on("line", (l) => compteur.lire(l));
  let enErreur = false;
  enfant.on("error", () => {
    enErreur = true;
  });
  return {
    // The brake: a question that would go to a server already at SEUIL_FREIN questions within
    // the current second waits, and every question waits at SEUIL_ARRET (debit-serveurs.ts); 10 seconds at most, so
    // a stalled log never stops the collection.
    frein: async (nom, zone, ouverture) => {
      if (!compteur.freine(nom, zone, ouverture, Date.now())) return false;
      const debut = Date.now();
      if (ouverture) attentes.ouvertures += 1;
      else attentes.questions += 1;
      // A random step (100 to 300 ms) spreads the questions that waited, instead of releasing them all at once.
      while (Date.now() - debut < 10_000 && compteur.freine(nom, zone, ouverture, Date.now())) {
        await new Promise((resolve) => setTimeout(resolve, 100 + Math.floor(Math.random() * 200)));
      }
      attentes.secondes += (Date.now() - debut) / 1000;
      return true;
    },
    // What the logs tell the pace: the cost of a zone's questions, our questions, the servers' addresses.
    journal: {
      cout: (zone) => compteur.cout(zone, Date.now()),
      envoi: (zone) => compteur.noterEnvoi(zone, Date.now()),
      adresses: (hote) => compteur.adresses(hote),
      adressesDeCoupe: (coupe) => compteur.adressesDeCoupe(coupe),
    },
    arreter: () => {
      enfant.kill();
      return { debit: enErreur ? null : compteur.resultat(), attentes };
    },
  };
}

async function principal(): Promise<number> {
  const travail = o.travail;
  if (travail === undefined) throw new Error("option manquante : --travail <dossier>");
  // The second half and the assembly (B.8) start from what the first half kept: its day, the start of the day's
  // measurement, its sources and the fourth rule's state. The job's own start sets its time limits only.
  const debutJob = debutDeLaTache(o["debut-tache"], new Date());
  const repris = TRANCHE === 2 || o.assembler ? lireJourTranche1(travail) : null;
  const maintenant = repris === null ? debutJob : new Date(repris.debut);
  const date = repris?.date ?? o.date ?? maintenant.toISOString().slice(0, 10);
  if (o.date !== undefined && o.date !== date) throw new Error(`--date ${o.date} : la tranche 1 a mesuré le ${date}`);
  const heure = maintenant.toISOString();
  rmSync(path.join(travail, "sortie"), { recursive: true, force: true });
  mkdirSync(path.join(travail, "sortie"), { recursive: true });
  const version = json<{ version: string }>(RACINE, "package.json").version;
  const agent = agentUtilisateur(version);
  let ref = referentiels();

  // Downloads (once a day: the second half and the assembly read the first half's files), then the reference list.
  const sources: EtatSource[] =
    repris !== null
      ? repris.sources
      : await telechargerSources(new Telechargeur({ agent }), travail, o.veille ?? null, maintenant, undefined, {
          rapport: (ligne) => console.log(`collecte : ${ligne}`),
        });
  // IPtoASN: the copy surveyed by hand (the workflow takes the latest one from the release « sources-iptoasn »);
  // without it, the last copy kept in the cache; never a download from iptoasn.com.
  const copieVeille = o.veille === undefined ? null : path.join(o.veille, "sources", "iptoasn");
  if (repris !== null) {
    // Its state is in the first half's sources, its file in the work folder.
  } else if (o.iptoasn !== undefined) {
    sources.push(releverManuel(travail, "iptoasn", 18, o.iptoasn, maintenant));
  } else if (copieVeille !== null && existsSync(copieVeille) && existsSync(`${copieVeille}.meta.json`)) {
    const meta = json<{ date: string; telecharge: string; octets: number; sha256: string }>(`${copieVeille}.meta.json`);
    if (path.resolve(copieVeille) !== path.resolve(travail, "sources", "iptoasn")) {
      copyFileSync(copieVeille, path.join(travail, "sources", "iptoasn"));
      copyFileSync(`${copieVeille}.meta.json`, path.join(travail, "sources", "iptoasn.meta.json"));
    }
    sources.push({
      id: "iptoasn",
      fiche: 18,
      url: "relevé manuel",
      etat: "de la veille",
      date: meta.date,
      lue: meta.telecharge,
      octets: meta.octets,
      sha256: meta.sha256,
    });
  } else {
    sources.push({
      id: "iptoasn",
      fiche: 18,
      url: "relevé manuel",
      etat: "en échec",
      date: null,
      lue: null,
      octets: 0,
      sha256: null,
    });
  }
  const ageJours = (date: string | null) =>
    date === null ? null : Math.floor((maintenant.getTime() - Date.parse(date)) / 86_400_000);
  const source = (id: string) => sources.find((s) => s.id === id);
  let dila: ReferentielDila | null = null;
  if (source("dila")?.etat !== "en échec") {
    const entrees = lireZip(readFileSync(path.join(travail, "sources", "dila")), (n) => n.endsWith(".json"));
    const [nom, contenu] = [...entrees.entries()].find(([n]) => n.endsWith(".json")) ?? [];
    if (nom !== undefined && contenu !== undefined) dila = lireDila(contenu.toString("utf8"), nom);
  }
  const graine = Number(date.replaceAll("-", ""));
  const quad9 = new ClientCadence(new ClientUdp("quad9", o.controle, 53, 8_000), 2);
  // The fourth rule of the method (§ 3): at each new list, 20 of its names are asked again to Quad9; if one
  // answers, the rule is suspended and its names are measured, until it is reviewed.
  const listeAvecRegle = construireListe(
    ref.copies,
    dila,
    ref.psl,
    ref.plateformes,
    ".gouv.fr",
    REGLES_EXCLUSION,
    ref.perimetre,
    ref.demarches,
  );
  const nomsRegle = [...(listeAvecRegle.ecartes.get("sous-zone interne") ?? [])];
  const derniereListe = ref.copies.at(-1)?.date ?? "";
  const etatVeille =
    o.donnees !== undefined && existsSync(path.join(o.donnees, "etat.json"))
      ? json<EtatJson>(o.donnees, "etat.json")
      : null;
  const regleVeille = lireEtatRegleInterne(etatVeille?.qualite?.regleSousZoneInterne);
  const regleInterne: EtatRegleInterne =
    repris !== null
      ? repris.regleInterne
      : regleVeille !== null && controleDu(regleVeille, derniereListe, METHODE) === "garder"
        ? regleVeille
        : // Drawn by the list, not by the day: a check that a red day did not publish draws the same names again.
          await reposerNoms(
            quad9,
            nomsRegle,
            generateur(Number(derniereListe.replaceAll("-", "")) + 2),
            date,
            derniereListe,
            METHODE,
            regleVeille,
          );
  const liste =
    regleInterne.etat === "suspendue"
      ? construireListe(
          ref.copies,
          dila,
          ref.psl,
          ref.plateformes,
          ".gouv.fr",
          { sousZoneInterne: false },
          ref.perimetre,
          ref.demarches,
        )
      : listeAvecRegle;
  const zoneDe = (nom: string) => domaineEnregistrable(nom, ref.psl) ?? nom;
  // Each unit's web name is measured too (it carries the domain's addresses layer); a trial draws a sample whose
  // names, web names included, never exceed its limit.
  const echantillon = (nombre: number) => {
    const tires = melanger([...liste.noms.values()], generateur(graine)).slice(0, nombre);
    const unites = new Set(tires.map((e) => e.domaine));
    const domaines = [...liste.domaines.values()].filter((d) => unites.has(d.domaine));
    const choisis = new Map<string, string>(tires.map((e) => [e.nom, e.domaine]));
    for (const d of domaines) choisis.set(d.nomWeb, d.domaine);
    return { domaines, noms: choisis };
  };
  let tirage = echantillon(liste.noms.size);
  if (o.limite !== undefined) {
    const limite = Number(o.limite);
    if (!Number.isInteger(limite) || limite < 1) {
      throw new Error(`--limite : un nombre entier de noms, au moins 1 (reçu « ${o.limite} »)`);
    }
    for (let nombre = limite; nombre > 0; nombre = Math.floor(nombre * 0.9)) {
      tirage = echantillon(nombre);
      if (tirage.noms.size <= limite) break;
    }
    if (tirage.noms.size > limite) throw new Error(`--limite ${limite} : trop petite pour un nom et son nom web`);
  }
  const domainesMesures = tirage.domaines;
  const noms = tirage.noms;
  verifierLimite(noms.size);
  if (TRANCHE === 1) {
    const jourTranche1: JourTranche1 = { date, debut: heure, sources, regleInterne };
    writeFileSync(path.join(travail, "jour.json"), `${JSON.stringify(jourTranche1)}\n`);
  }

  /**
   * The measurement of the list, or of one half of it (B.8), with Quad9 and Cloudflare alongside, at their own pace;
   * it gives what the rest of the job, or the next job, needs of it. In a half: its domains only (by a stable hash of
   * their name), their names with them, the control plan drawn among them; the witnesses in the first half only.
   */
  const mesurerTranche = async (
    tranche: Tranche | null,
    /**
     * The first half, for the second: its emergency counts (the day keeps its 3 pauses), and the
     * hosts it measured and gave to Quad9, never asked again.
     */
    premiere?: ResultatTranche,
  ): Promise<ResultatTranche> => {
    const urgenceDuJour: UrgenceDuJour | undefined = premiere?.urgence;
    const hotesConnus = new Map(premiere?.hotes ?? []);
    const hotesDejaControles = new Set((premiere?.controleNoms ?? []).map(([nom]) => nom));
    const dansLaTranche = (domaine: string) => tranche === null || trancheDe(domaine) === tranche;
    const domainesDeLaTranche = domainesMesures.filter((d) => dansLaTranche(d.domaine));
    const nomsDeLaTranche = new Map([...noms].filter(([, domaine]) => dansLaTranche(domaine)));
    if (tranche !== null) {
      console.log(
        `collecte : tranche ${tranche} : ${domainesDeLaTranche.length} domaines et ${nomsDeLaTranche.size} noms`,
      );
    }
    const [hote, port] = adresseEtPort(o.resolveur);
    const knot = new ClientUdp("knot", hote, port, 12_000);
    const cloudflare = new ClientCadence(new ClientUdp("cloudflare", o.temoins, 53, 8_000), 2);
    // The witnesses, asked in each half: each half's resolver, on its own machine and network, must find them
    // (methode § 7).
    const nomsTemoins = ref.temoins.temoins.map((t) => t.nom);
    // The day's turn in the control cycle (B.6): the same domains every 33 days, whatever the run or its tranche.
    const plan = planDeControle(domainesDeLaTranche, nomsTemoins, date);
    // Only the ICANN section's suffixes (such as gouv.fr) name a server: never the private section's, which are
    // companies' platforms. Only the units of the list name a busy second's zones.
    const debit = suivreDebit(
      o.conteneur,
      zoneDe,
      (zone) => ref.psl.icann?.has(zone) === true,
      (zone) => liste.domaines.has(zone),
    );
    const suivi = (ligne: string) => console.log(`collecte : ${ligne}`);
    const minutes = () => Math.round((Date.now() - debutJob.getTime()) / 60_000);
    // The controls after the measurement stop at 300 minutes: what is left keeps its level without control (« probable »),
    // and the job always has time to build and keep the day (it stops at 330 minutes, within GitHub's 6 hours). Day 2's
    // first pass took 216 minutes on a slow network, and its retries were dropped: the margins leave room for them. A
    // retry starts until 255 minutes, and none of its tasks is taken after 290 (one already taken may still end); the
    // options were checked as soon as they were read (LIMITES).
    const [echeanceMinutes, finReprisesMinutes, finControlesMinutes, finUtileMinutes] = LIMITES;
    // A day's time limits are its job's own (each half has its job's, collecte.yml: --debut-tache). A trial's count from
    // the start of its measurement, so that the first half's downloads never eat its first pass; its job keeps room
    // for them.
    const origine = o.essai ? Date.now() : debutJob.getTime();
    const minutesDe = (minutes: number) => origine + minutes * 60_000;
    // The emergency stop brings the controls' deadline to its instant: Quad9 is asked nothing more for a lost day.
    let finControles = minutesDe(finControlesMinutes);
    const finDesControles = () => finControles;
    /** The confirmations of the failures keep their own deadline: after a stop, a few of them are still asked. */
    const finConfirmations = minutesDe(finControlesMinutes);
    // The hosts of the « État » domains (name servers, mail exchangers), asked to Quad9 as soon as each domain is
    // measured: Quad9's pace is shared with the control of the plan, which ends long before the first pass, so the hosts
    // fill the time Quad9 would otherwise wait (the day's tail was this control, run after the first pass).
    const domainesEtat = new Set(domainesDeLaTranche.filter((d) => d.perimetre === "État").map((d) => d.domaine));
    const nomsWeb = new Map(domainesDeLaTranche.map((d) => [d.domaine, d.nomWeb] as const));
    const controleHotesEnCours = new ControleEnContinu(quad9, 8, finDesControles);
    const hotesDeZone = (zone: MesureZone) => [...zone.ns.slice(0, 13), ...zone.mx.slice(0, 10).map((x) => x.hote)];
    const [mesures, controleQuad9, controleCloudflare] = await Promise.all([
      collecter(nomsDeLaTranche, knot, {
        ...POLITESSE,
        ...(urgenceDuJour === undefined ? {} : { urgenceDuJour }),
        ...(hotesConnus.size === 0 ? {} : { hotesConnus }),
        nomsParSeconde: Number(o["noms-par-seconde"]),
        delaiRepriseMs: Number(o["delai-reprise-minutes"]) * 60_000,
        echeance: minutesDe(echeanceMinutes),
        finReprises: minutesDe(finReprisesMinutes),
        // A trial's first pass ends at its deadline too, so that the trial always writes its diagnosis within its job's
        // 60 minutes (23/11/2026, 07:07); a day's collection keeps its whole first pass.
        // A day's half stops at a breach once it could not end before its job's limit (OptionsCollecte.finUtile).
        ...(o.essai
          ? { finPremierePasse: minutesDe(echeanceMinutes) }
          : { finUtile: { a: minutesDe(finUtileMinutes), parSeconde: MEILLEUR_DEBIT } }),
        zoneDe,
        suivi,
        nomWebDe: (domaine) => nomsWeb.get(domaine),
        // The fallback: a domain that fails in the first pass is asked to Quad9 before the stop counts it (methode § 7).
        // The same client as the controls: everything the collection asks Quad9 shares its 2 questions a second.
        repli: quad9,
        surArret: () => {
          finControles = Date.now();
        },
        apresDomaine: (domaine, zone) => {
          if (domainesEtat.has(domaine))
            controleHotesEnCours.ajouter(hotesDeZone(zone).filter((h) => !hotesDejaControles.has(h)));
        },
        apresPremierePasse: () =>
          suivi(
            `première passe finie à ${minutes()} min ; ${controleHotesEnCours.noms.length} hôtes de l'État au contrôle`,
          ),
        ...(debit.frein === undefined ? {} : { frein: debit.frein }),
        ...(debit.journal === undefined ? {} : { journal: debit.journal }),
      }),
      controler(quad9, plan.noms, plan.mx, 8, finDesControles),
      controler(cloudflare, nomsTemoins, []),
    ]);
    suivi(`mesure, reprises et contrôles parallèles finis à ${minutes()} min`);
    // Every « État » domain was announced by the measurement (first pass and attempts): nothing more is added.
    const controleHotes = await controleHotesEnCours.fermer();
    const hotesControles = controleHotesEnCours.noms;
    suivi(`contrôle de ${hotesControles.length} hôtes de l'État fini à ${minutes()} min`);
    const temoinsKnot = new Map(
      await Promise.all(nomsTemoins.map(async (n) => [n, await mesurerNom(n, knot)] as const)),
    );
    // Every domain still failing after its attempts is asked once to Quad9 (NS when its zone fails, the
    // web name's address otherwise). A failure Quad9 shares is the domain's own breakdown, published « échec, confirmé
    // par Quad9 »; the others are the collection's, and only they count in the guard of 2 %.
    const ECHECS_DNS = new Set(["SERVFAIL", "TIMEOUT", "REFUSED", "ERREUR"]);
    const pannes: Pannes = { noms: new Set<string>(), zones: new Set<string>(), resolveur: "quad9" };
    const aConfirmer = domainesDeLaTranche.filter(
      (d) =>
        mesures.domaines.get(d.domaine)?.etat === "echec" ||
        mesures.domaines.get(d.domaine)?.mxEtat === "echec" ||
        mesures.noms.get(d.nomWeb)?.etat === "echec",
    );
    // The domains whose MX question alone failed, and Quad9's too (for the guard only: nothing else is published).
    const pannesMx = new Set<string>();
    // The domains Quad9 was asked about (the diagnosis tells « not confirmed » from « not asked »).
    const demandes = new Set<string>();
    const confirmer = async () => {
      for (let d = aConfirmer.shift(); d !== undefined && Date.now() < finConfirmations; d = aConfirmer.shift()) {
        const zoneEnEchec = mesures.domaines.get(d.domaine)?.etat === "echec";
        const webEnEchec = mesures.noms.get(d.nomWeb)?.etat === "echec";
        const [nom, type] = zoneEnEchec
          ? [d.domaine, "NS" as const]
          : webEnEchec
            ? [d.nomWeb, "A" as const]
            : [d.domaine, "MX" as const];
        const r = await quad9.demander(nom, type);
        demandes.add(d.domaine);
        if (!ECHECS_DNS.has(r.code)) continue;
        if (zoneEnEchec) (pannes.zones as Set<string>).add(d.domaine);
        if (webEnEchec) (pannes.noms as Set<string>).add(d.nomWeb);
        if (type === "MX") pannesMx.add(d.domaine);
      }
    };
    // A stopped day is never published: a few confirmations, drawn at random, are kept for the diagnosis, the rest is not
    // asked; the domains under way at the stop failed for want of being asked, so Quad9 is asked about the others only.
    if (mesures.arret !== null) {
      const retenus = aConfirmer.filter((d) => !mesures.inacheves.has(d.domaine));
      const ecartes = aConfirmer.length - retenus.length;
      aConfirmer.splice(
        0,
        aConfirmer.length,
        ...melanger(retenus, generateur(graine + 3)).slice(0, CONFIRMATIONS_APRES_ARRET),
      );
      suivi(
        `arrêt d'urgence : ${aConfirmer.length} des ${retenus.length} pannes seulement reposées à Quad9 ` +
          `(${ecartes} domaines inachevés écartés)`,
      );
    }
    const nombreAConfirmer = aConfirmer.length;
    await Promise.all(Array.from({ length: 8 }, confirmer));
    suivi(`confirmation de ${nombreAConfirmer} pannes finie à ${minutes()} min`);
    const { debit: debitServeurs, attentes: attentesFrein } = debit.arreter();
    for (const c of [knot, quad9, cloudflare]) c.fermer();
    const controleNoms = new Map(
      [...controleQuad9.noms, ...controleHotes.noms].map(([n, m]) => [
        n,
        { resolveur: controleQuad9.resolveur, mesure: m },
      ]),
    );
    return {
      tranche: tranche ?? 1,
      date,
      noms: [...mesures.noms],
      domaines: [...mesures.domaines],
      hotes: [...mesures.hotes],
      spf: [...mesures.spf],
      controleNoms: [...controleNoms],
      controleMx: [...controleQuad9.mx],
      pannes: { noms: [...pannes.noms].sort(), zones: [...pannes.zones].sort() },
      pannesMx: [...pannesMx].sort(),
      demandes: [...demandes].sort(),
      aConfirmer: nombreAConfirmer,
      arret: mesures.arret,
      inacheves: [...mesures.inacheves].sort(),
      premierePasseCoupee: mesures.premierePasseCoupee,
      temoinsKnot: [...temoinsKnot],
      temoinsCloudflare: [...controleCloudflare.noms],
      controle: { noms: plan.noms.length, mx: plan.mx.length, hotes: hotesControles.length },
      debit: debitServeurs,
      attentes: attentesFrein,
      urgence: mesures.urgence,
      minutes: minutes(),
    };
  };

  // One job measures the whole list; a half (B.8) hands its measurement on to the next job and stops there; the
  // assembly reads the two halves (or a first half stopped by the emergency stop: the second never ran, and the day,
  // never published, is built from the first for its diagnosis).
  const fichierTranche = (t: Tranche) => path.join(travail, `tranche-${t}.json.gz`);
  const lireFichierTranche = (t: Tranche) =>
    existsSync(fichierTranche(t))
      ? lireTranche(gunzipSync(readFileSync(fichierTranche(t))).toString("utf8"), t, date)
      : null;
  let r: ResultatTranche;
  /** The day's halves as measured (one for a single job): each one's witnesses are checked on their own. */
  let tranchesDuJour: ResultatTranche[];
  if (o.assembler) {
    const premiere = lireFichierTranche(1);
    const seconde = lireFichierTranche(2);
    if (premiere === null) throw new Error("assemblage : le fichier de la tranche 1 manque");
    if (seconde === null && premiere.arret === null) throw new Error("assemblage : le fichier de la tranche 2 manque");
    r = seconde === null ? premiere : fusionnerTranches(premiere, seconde);
    tranchesDuJour = seconde === null ? [premiere] : [premiere, seconde];
  } else {
    // The second half starts from the first: its emergency counts (the day has 3 pauses, not 3 per half, methode § 7),
    // and the hosts it measured and controlled, never asked again.
    const premiere = TRANCHE === 2 ? lireFichierTranche(1) : null;
    if (TRANCHE === 2 && premiere === null) throw new Error("tranche 2 : le fichier de la tranche 1 manque");
    r = await mesurerTranche(TRANCHE, premiere ?? undefined);
    tranchesDuJour = [r];
  }
  if (TRANCHE !== null) {
    writeFileSync(fichierTranche(TRANCHE), gzipSync(JSON.stringify(r)));
    const arret = r.arret === null ? "" : ` ; **arrêt d'urgence** : ${r.arret} ; la tranche 2 ne part pas`;
    writeFileSync(
      path.join(travail, `resume-tranche-${TRANCHE}.md`),
      `- Tranche ${TRANCHE} : ${r.domaines.length} domaines et ${r.noms.length} noms mesurés en ${r.minutes} min${arret}.\n`,
    );
    // Where the failures are, by registry: an unexplained day of 15 % of failed domains was undiagnosable without it.
    console.log(ligneEchecsParRegistre(r.domaines));
    console.log(`collecte : tranche ${TRANCHE} écrite (${r.minutes} min)`);
    // Exit 2: the half stopped (the emergency stop); the next half does not run, the assembly keeps the diagnosis.
    return r.arret === null ? 0 : 2;
  }
  // The day, from its one job or its two halves.
  const mesures = {
    noms: new Map(r.noms),
    domaines: new Map(r.domaines),
    hotes: new Map(r.hotes),
    spf: new Map(r.spf),
    arret: r.arret,
    inacheves: new Set(r.inacheves),
    premierePasseCoupee: r.premierePasseCoupee,
  };
  // The published state (yesterday's, as a rule): the base of the hysteresis and of the journal.
  const publie = lirePublie(o.donnees);
  // From here on, the tables as the weekly re-reading of the registers leaves them: today and yesterday are classified with
  // the same ones.
  ref = relues(ref, o.donnees, publie?.meta.versions.regles, date);
  // Yesterday's observations, classified again with today's rules, with their own day and the agreements they carried
  // (B.6): the hysteresis compares today with them, and the agreements they hold may be carried today by the names not
  // controlled today, while what serves them is the same.
  const fichierSecondAvis = o["second-avis"] === undefined ? null : path.join(o["second-avis"], "second-avis.json.gz");
  const secondAvis =
    fichierSecondAvis !== null && existsSync(fichierSecondAvis)
      ? lireSecondAvis(readFileSync(fichierSecondAvis))
      : null;
  const veilleObs = o.veille === undefined ? null : lireObservations(o.veille, secondAvis);
  // A « yesterday » of the same day, or of a later one, is the day itself: a re-run of the assembly after the day was
  // kept as tomorrow's yesterday. Compared with itself, the day would pass the circuit breaker and the hysteresis at
  // once: refused, the run stops in red.
  if (veilleObs !== null && !(veilleObs.date < date)) {
    throw new Error(`veille du ${veilleObs.date} pour le jour du ${date} : jamais le jour comparé à lui-même`);
  }
  // Today's context first: the providers' own files are read with today's IPtoASN and RIS (pipeline/plages-fournisseurs.ts),
  // and the AS table they give serves yesterday's context too, as do the relays' lists.
  const risDuJour = source("ris-ipv4")?.etat === "du jour" && source("ris-ipv6")?.etat === "du jour";
  const copieIptoasn = path.join(travail, "sources", "iptoasn");
  const contexteBrut = contexteDe(travail, ref, risDuJour, copieIptoasn);
  const { declarations, ecartes } = lireDeclarations(travail, contexteBrut.iptoasn, contexteBrut.ris, maintenant);
  const { tableAs: tableAsDuJour, effets } = appliquerDeclarations(ref.tableAs, declarations);
  const contexte = { ...contexteBrut, tableAs: tableAsDuJour };
  const { etat: veille, accords } =
    veilleObs === null || o.veille === undefined
      ? { etat: null, accords: new Map<string, AccordReporte>() }
      : veilleEtAccords(
          liste,
          veilleObs,
          contexteDe(o.veille, ref, true, copieIptoasn, tableAsDuJour, contexteBrut.plages),
          heure,
        );
  const controles: Controles = {
    noms: new Map(r.controleNoms),
    mx: new Map(r.controleMx),
    jour: date,
    reports: accords,
  };
  const pannes: Pannes = { noms: new Set(r.pannes.noms), zones: new Set(r.pannes.zones), resolveur: "quad9" };
  const pannesMx = new Set(r.pannesMx);
  const demandes = new Set(r.demandes);
  const debitServeurs = r.debit;
  const attentesFrein = r.attentes;
  const observations: Observations = {
    date,
    noms: r.noms,
    domaines: r.domaines,
    hotes: r.hotes,
    spf: r.spf,
    controleNoms: r.controleNoms,
    controleMx: r.controleMx,
    pannes: r.pannes,
    reports: [...accords],
  };

  // Today's state.
  const rapportJour = { erreurs: 0, reduits: 0 };
  const jour = construireEtat(liste, mesures, controles, contexte, heure, pannes, rapportJour);

  // The guards: witnesses, DNS failures, circuit breaker, schemas.
  const profil = (m: MesureNom) => {
    const c = coucheAdresses(m, null, "hors État", contexte, heure);
    return { etat: m.etat, cdn: c.cdn?.id ?? null, as: [...new Set(c.reseaux.map((r) => r.as))] };
  };
  // The witnesses, half by half (B.8): each half's resolver ran on its own machine and network,
  // and each must find them, as one job had to; a half that never ran (after an emergency stop) has nothing to check.
  const verdictsParTranche = tranchesDuJour.map((t) => {
    const moitie = tranchesDuJour.length > 1 ? `, moitié ${t.tranche}` : "";
    return verifierTemoins(
      ref.temoins.temoins,
      [
        { resolveur: `knot${moitie}`, noms: new Map(t.temoinsKnot) },
        { resolveur: `quad9${moitie}`, noms: new Map(t.controleNoms.map(([n, c]) => [n, c.mesure])) },
        { resolveur: `cloudflare${moitie}`, noms: new Map(t.temoinsCloudflare) },
      ],
      profil,
    );
  });
  const temoins = {
    concordants: verdictsParTranche.length > 0 && verdictsParTranche.every((v) => v.concordants),
    verdicts: verdictsParTranche.flatMap((v) => v.verdicts),
  };
  const mesuresNoms = [...jour.noms.values()];
  const echecs = mesuresNoms.filter((n) => n.etat === "echec").length;
  // The names that work with one family of addresses while the other's question failed (never asked again).
  const famillesEnEchec = [...mesures.noms.values()].filter((m) => m.echecFamille !== undefined).length;
  const echecsParCode: Record<string, number> = {};
  for (const m of mesures.noms.values())
    if (m.etat === "echec") echecsParCode[m.echec ?? "ERREUR"] = (echecsParCode[m.echec ?? "ERREUR"] ?? 0) + 1;
  const tauxEchec = mesuresNoms.length === 0 ? 1 : echecs / mesuresNoms.length;
  // What the fallback (Quad9) answered in place of a failure of the collection's resolver (methode § 7): the zones and
  // the names whose answer carries the path « quad9 ». The guards below count the failures that remain after it.
  const cheminQuad9 = {
    domaines: [...mesures.domaines.values()].filter((z) => z.chemin === "quad9").length,
    noms: [...mesures.noms.values()].filter((m) => m.chemin === "quad9").length,
  };
  // The guard counts the units (the domains of decision D1): a domain fails when its zone, its mail exchangers' question
  // or its web name fails. One
  // broken zone that holds hundreds of names of the list does not block the publication by itself.
  const unitesEnEchec = [...jour.domaines.values()].filter(
    (d) => d.zone.etat === "echec" || d.messagerie.etat === "echec" || jour.noms.get(d.nomWeb)?.etat === "echec",
  );
  const domainesEnEchec = unitesEnEchec.length;
  const pannesConfirmees = unitesEnEchec.filter(
    (d) =>
      (d.zone.echec?.confirmePar ?? null) !== null ||
      (jour.noms.get(d.nomWeb)?.echec?.confirmePar ?? null) !== null ||
      pannesMx.has(d.domaine),
  ).length;
  const echecsNonConfirmes = domainesEnEchec - pannesConfirmees;
  const part = (x: number) => (jour.domaines.size === 0 ? 1 : x / jour.domaines.size);
  const tauxEchecDomaines = part(echecsNonConfirmes);
  const tauxPannes = part(pannesConfirmees);
  // The day's observations, kept as tomorrow's yesterday when the day is trustworthy, with its breakdowns' share.
  observations.tauxPannes = tauxPannes;
  writeFileSync(path.join(travail, "observations.json.gz"), gzipSync(JSON.stringify(observations)));
  // The failing domains, for the diagnosis of a degraded day: beside the output, never in it (the run's artifact only).
  writeFileSync(
    cheminDiagnostic(travail),
    `${JSON.stringify({
      date,
      essai: o.essai,
      arret: mesures.arret,
      domaines: diagnosticDesEchecs(jour, { pannesMx, inacheves: mesures.inacheves, demandes }),
    })}\n`,
  );

  // The rules: the lists and referentials of the repository, and the date of the IPtoASN copy.
  // A suspended fourth rule changes the rules of the day (B.7 bis): its names coming back are never moves.
  // The links the providers' files raised are a rule of the day, like the referentials: a change of them rebases the
  // day. When the day could not read them all (no RIS table of the day, a file missing), the published ones are kept:
  // a degraded day is never a day of new rules (its levels pass the usual hysteresis).
  const fournisseurs: unknown =
    risDuJour && ecartes.every((e) => e.raison === "trop ancien")
      ? marqueurRegles(effets)
      : (publie?.meta.versions.regles["fournisseurs"] ?? marqueurRegles(effets));
  const regles = {
    ...ref.regles,
    iptoasn: source("iptoasn")?.date ?? null,
    sousZoneInterne: regleInterne.etat,
    ...(Array.isArray(fournisseurs) && fournisseurs.length > 0 ? { fournisseurs } : {}),
  };
  const reglesChangees = publie !== null && jsonStable(publie.meta.versions.regles) !== jsonStable(regles);
  // New rules without yesterday (the cache was lost): the records keep the published classification, so etat.json keeps
  // the published rules too, and the rebase happens on the next day that has a yesterday.
  const reglesPubliees = reglesChangees && veille === null ? (publie?.meta.versions.regles ?? regles) : regles;
  // The confirmed breakdowns of the day before, for the second safety: yesterday's kept measurement
  // when there is one (a day stopped by this guard alone is kept: a lasting change passes the next day), else the last
  // published day.
  const pannesVeille =
    veilleObs?.tauxPannes ??
    (publie?.meta.qualite?.pannesConfirmeesPourcent === undefined
      ? null
      : publie.meta.qualite.pannesConfirmeesPourcent / 100);
  const gardePannes = gardesPannes(tauxPannes, pannesVeille);
  // On a day of new rules, a move is certain only when the networks were read with the same table (method § 7).
  const memesReseaux =
    publie !== null &&
    publie.meta.versions.regles.iptoasn === regles.iptoasn &&
    publie.meta.versions.regles.sousZoneInterne === regles.sousZoneInterne;
  const b = bilan(
    jour,
    veille,
    publie?.etat ?? null,
    reglesChangees,
    memesReseaux,
    (as) => ref.tableAs.as[String(as)]?.societe,
  );

  // The territories (C.6): each domain's, from the local directory's offices whose websites are among its names
  // (territoires/annuaire/, published by annuaire.yml), the official communes of the COG (referentiels/cog/) and their
  // SIREN numbers (among the day's sources, card 51). Not a measured layer: computed again each day from these copies,
  // after the comparison with yesterday, so it never enters the journal or the circuit breaker; a domain without a
  // territory has none.
  const annuaire = o.donnees === undefined ? null : path.join(o.donnees, "territoires", "annuaire", "guichets.jsonl");
  // The offices' free text passes the control of personal data again (P13), counted with the others in etat.json.
  const ecartsGuichets: Ecarts = {};
  const publies = lireGuichetsPublies(
    annuaire !== null && existsSync(annuaire) ? readFileSync(annuaire, "utf8") : "",
    ecartsGuichets,
  );
  // The date of the directory's state (its own description of the copy), for the attribution (card 50).
  const copieAnnuaire = annuaire === null ? null : path.join(path.dirname(annuaire), "copie.json");
  const copieLue =
    copieAnnuaire !== null && existsSync(copieAnnuaire) ? lireCopieAnnuaire(readFileSync(copieAnnuaire, "utf8")) : null;
  const etatAnnuaire = copieLue?.etat ?? null;
  // And the date of the DINUM's copy that was read (its latest commit), which the attribution names too.
  const dateCopie =
    copieLue?.fichiers
      .map((f) => f.date.slice(0, 10))
      .sort()
      .at(-1) ?? null;
  const nomsParDomaine = new Map<string, string[]>([...b.etat.domaines.keys()].map((d) => [d, [d]]));
  for (const [nom, e] of b.etat.noms) nomsParDomaine.get(e.domaine)?.push(nom);
  const cog = (fichier: string) => readFileSync(path.join(RACINE, "referentiels", "cog", fichier), "utf8");
  const communesCog = indexCommunes(cog("communes-2026.csv"));
  const territoires = territoiresDesDomaines(
    nomsParDomaine,
    publies.guichets,
    communesCog,
    sirensDuJour(travail, sources, communesCog),
  );
  for (const [domaine, d] of b.etat.domaines) {
    const sans = { ...d };
    delete sans.territoire;
    const t = territoires.get(domaine);
    b.etat.domaines.set(domaine, t === undefined ? sans : { ...sans, territoire: t });
  }

  // The files.
  const asVus = new Set<number>();
  for (const n of b.etat.noms.values()) for (const r of n.reseaux) asVus.add(r.as);
  for (const d of b.etat.domaines.values())
    for (const h of [...d.serveursDeNoms.hotes, ...d.messagerie.hotes]) for (const a of h.as) asVus.add(a);
  const ripe: ReadonlyMap<number, { orgName: string | null }> =
    source("ripe-aut-num")?.etat !== "en échec" && source("ripe-organisation")?.etat !== "en échec"
      ? titulairesRipe(
          gunzipBorne(readFileSync(path.join(travail, "sources", "ripe-aut-num"))).toString("utf8"),
          gunzipBorne(readFileSync(path.join(travail, "sources", "ripe-organisation"))).toString("utf8"),
          asVus,
        )
      : new Map();
  // The free text of the AS kept (P13), counted with the Référentiel's in etat.json.
  const ecartsAs: Ecarts = {};
  const descriptions = new Map<number, string | null>();
  for (const a of asVus) {
    descriptions.set(a, contexte.iptoasn.descriptionAs(a));
  }
  const organismes = new Map(
    [...(dila?.services.values() ?? [])].map((s) => [s.id, { nom: s.nom, sigle: s.sigle, ministere: s.ministere }]),
  );
  // Each company with its ultimate parent, both seats, and the category of the farther one (societes.ts).
  const societes = new Map(
    Object.entries(ref.societes.societes).map(([cle, s]) => {
      const chaine = chaineDepuisSociete(cle, ref.societes);
      return [
        cle,
        {
          nom: s.nom,
          pays: s.pays,
          mere: chaine.mere?.cle ?? null,
          paysMere: chaine.mere?.pays ?? null,
          ...(({ pays, categorie }) => ({ paysRetenu: pays, categorie }))(
            siegeRetenu(s.pays, chaine.mere?.pays ?? null),
          ),
          maillons: maillonsDe(cle, ref.societes),
          controle: chaine.mere?.controle ?? null,
          // The day the parent was searched for without result (« maison mère non trouvée au JJ/MM »; D.2, method 0.4).
          mereCherchee: chaine.mere === null ? mereCherchee(cle, ref.societes) : null,
        },
      ] as const;
    }),
  );
  // The territories' index (D.2): the régions and départements with their official names, then each département's
  // communes and groups of communes (pipeline/territoires-index.ts).
  const nomsCog = lireNomsCog(cog("regions-2026.csv"), cog("departements-2026.csv"), cog("comer-2026.csv"));
  // Published, with the reference to cite, once the door of the site is open (the variable PORTE), never for a trial;
  // « en préparation » until then (pipeline/citer.ts).
  const publiees = donneesPubliees(process.env, o.essai);
  const figures = chiffres(b.etat, METHODE, date, publiees);
  // The day of each domain's last change on the site (D.7, the sitemaps' lastmod).
  const jours = joursDeChangement(
    b.etat,
    publie?.etat ?? null,
    date,
    o.donnees === undefined ? null : lireJsonPublie(o.donnees, "index/domaines.json"),
    publie?.meta.date ?? null,
  );
  const fichiers: Fichiers = new Map([
    ...fragments("noms", b.etat.noms),
    ...fragments("domaines", b.etat.domaines),
    ...indexTerritoires(b.etat, nomsCog, communesSeules(communesCog)),
    ...index(b.etat, {
      as: new Map(
        [...asVus].map((a) => {
          // A description or a holder's name may name a person (an AS held by an individual): both are published only
          // for the AS of the companies of referentiels/ (no personal data), after the control (P13).
          const textes = textesAs(
            ref.tableAs.as[String(a)] !== undefined,
            descriptions.get(a) ?? null,
            ripe.get(a)?.orgName ?? null,
            ecartsAs,
          );
          return [
            a,
            {
              description: textes.description,
              paysEnregistrement: contexte.paysAs.get(a) ?? null,
              titulaire: textes.titulaire,
            },
          ];
        }),
      ),
      societes,
      organismes,
      organismesDe: new Map([...liste.domaines].map(([cle, d]) => [cle, d.organismes])),
      jours,
      demarches: ref.observatoire,
      nomsEcartes: new Set([...liste.ecartes.values()].flatMap((noms) => [...noms])),
    }),
    ["agregats/chiffres.json", `${jsonStable(figures)}\n`],
    [
      "agregats/historique.json",
      historique(
        o.donnees === undefined
          ? null
          : {
              historique: lireJsonPublie(o.donnees, "agregats/historique.json"),
              chiffres: lireJsonPublie(o.donnees, "agregats/chiffres.json"),
              etat: lireJsonPublie(o.donnees, "etat.json"),
            },
        date,
        METHODE,
        b.reglesChangees,
        figures,
        b.preuves,
      ),
    ],
    [`journal/${date.slice(0, 4)}/${date.slice(5, 7)}/${date}.json`, journal(date, b)],
    ...fichiersSchemas(),
    ["README.md", readFileSync(path.join(RACINE, "pipeline/donnees/README.md"), "utf8")],
    ["vercel.json", `${JSON.stringify({ git: { deploymentEnabled: false } }, null, 2)}\n`],
  ]);
  const erreursSchema = [...fichiers].flatMap(([chemin, texte]) => {
    const schema = schemaDe(chemin);
    return schema === null ? [] : valider(JSON.parse(texte), schema).map((e) => `${chemin} ${e.chemin} : ${e.attendu}`);
  });

  // The open files of the day, made here so that the guards see them: the publishing job puts them in the
  // « donnees-courant » release, never into the history of the « donnees » branch.
  const ouvertes = fichiersOuverts(
    b.etat,
    { societes, organismes, jours },
    {
      date,
      heure: new Date().toISOString(),
      methode: METHODE,
      sources: sources.map((s) => ({ id: s.id, fiche: s.fiche, etat: s.etat, date: s.date })),
      publiees,
    },
  );
  const erreursOuvertes = verifierOuvertes(ouvertes);
  // The figures' history, published since the index of D.2: a file that is there but cannot be read again would restart
  // the series without a word; the day is then held (a red guard), never published on a shortened history.
  const historiqueIllisible =
    o.donnees !== undefined &&
    existsSync(path.join(o.donnees, "agregats", "historique.json")) &&
    !historiqueRelu(lireJsonPublie(o.donnees, "agregats/historique.json"));
  // No personal data in anything published: the state's files and the open files (etat.json, written
  // below, holds only the run's counters and these guards).
  const personnelles = donneesPersonnelles([...fichiers, ...ouvertes]);

  const partReduites = (rapportJour.reduits + rapportJour.erreurs) / Math.max(1, jour.noms.size + jour.domaines.size);
  const gardes: Garde[] = [
    // The emergency stop (collecte.ts): a collection stopped before its end is never published.
    gardeTerme(mesures.arret),
    {
      nom: "témoins concordants",
      ok: temoins.concordants,
      detail: temoins.verdicts
        .filter((v) => !v.ok)
        .map((v) => `${v.nom} (${v.resolveur})`)
        .join(", "),
    },
    {
      nom: "échecs non confirmés sous 2 %",
      ok: tauxEchecDomaines < SEUIL_ECHECS,
      detail:
        `domaines : ${echecsNonConfirmes} sur ${jour.domaines.size} (${(100 * tauxEchecDomaines).toFixed(2)} %) ; ` +
        `noms en échec : ${echecs} sur ${mesuresNoms.length} ; comptés après le repli par Quad9 ` +
        `(${cheminQuad9.domaines} zones et ${cheminQuad9.noms} noms répondus par lui)`,
    },
    {
      nom: "pannes confirmées sous 8 %",
      ok: gardePannes.plafond,
      detail: `${pannesConfirmees} sur ${jour.domaines.size} (${(100 * tauxPannes).toFixed(2)} %)`,
    },
    {
      nom: "pannes confirmées à moins de 2 points de la veille",
      ok: gardePannes.hausse,
      relatifALaVeille: true,
      detail:
        pannesVeille === null
          ? "veille absente : sans objet"
          : `${(100 * tauxPannes).toFixed(2)} % ; la veille : ${(100 * pannesVeille).toFixed(2)} %`,
    },
    {
      nom: "disjoncteur sous 2 %",
      relatifALaVeille: true,
      ok: !o["essai-disjoncteur"] && (b.disjoncteur.part === null || b.disjoncteur.part < SEUIL_DISJONCTEUR),
      detail: o["essai-disjoncteur"]
        ? "essai : disjoncteur déclenché exprès"
        : b.disjoncteur.part === null
          ? "veille absente : sans objet"
          : `${b.disjoncteur.changes} sur ${b.disjoncteur.compares} (${(100 * b.disjoncteur.part).toFixed(2)} %)`,
    },
    {
      nom: "fiches réduites sous 0,1 %",
      ok: partReduites < SEUIL_REDUITES,
      detail: `${rapportJour.reduits + rapportJour.erreurs} sur ${jour.noms.size + jour.domaines.size} (schéma refusé : ${rapportJour.reduits} ; erreur : ${rapportJour.erreurs})`,
    },
    { nom: "schémas valides", ok: erreursSchema.length === 0, detail: erreursSchema.slice(0, 5).join(" ; ") },
    {
      nom: "fichiers ouverts conformes à leur schéma",
      ok: erreursOuvertes.length === 0,
      detail: erreursOuvertes.join(" ; "),
    },
    {
      nom: "historique des chiffres relu",
      ok: !historiqueIllisible,
      detail: historiqueIllisible
        ? "agregats/historique.json est publié mais ne se relit pas en entier : réparer par le code (docs/methode.md, § 7)"
        : "",
    },
    {
      nom: "aucune donnée personnelle",
      ok: personnelles.length === 0,
      detail: personnelles
        .slice(0, 5)
        .map((p) => `${p.fichier} : ${p.extrait}`)
        .join(" ; "),
    },
  ];
  const publiable = gardes.every((g) => g.ok);
  // A trustworthy measurement (every guard green but, maybe, those that compare with yesterday: the circuit breaker,
  // the breakdowns' day-to-day rise) becomes tomorrow's yesterday: after a real change, the next day compares with it,
  // and the change is confirmed (no manual gesture, never red for ever).
  const veilleUtilisable = veilleUtilisableDe(gardes);

  const sommes = Object.fromEntries(
    [
      // The journal's earlier days stay listed beside today's, so that the site shows them all.
      ...journalPublie(o.donnees, date),
      ...[...fichiers].filter(
        ([chemin]) =>
          /^(noms|domaines)\/[0-9a-f]{2}\/sommes\.json$/.test(chemin) || /^(index|agregats|journal)\//.test(chemin),
      ),
    ]
      .map(([chemin, texte]) => [chemin, sha256(texte)])
      .sort(([a], [b2]) => ((a ?? "") < (b2 ?? "") ? -1 : 1)),
  );
  const fin = new Date();
  const hier = new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const etatJson = {
    ...statutDe(
      publiees,
      referenceACiter(date),
      "En préparation : le site n'est pas ouvert ; ne pas citer avant l'ouverture.",
    ),
    schema: VERSION_SCHEMA,
    date,
    essai: o.essai,
    collecte: {
      debut: heure,
      fin: fin.toISOString(),
      dureeMinutes: Math.round((fin.getTime() - maintenant.getTime()) / 60_000),
      pointDeMesure: "serveur de GitHub Actions (ubuntu-24.04)",
      resolveur: "Knot Resolver 6.5.1, validation DNSSEC",
    },
    // The days published, the last 60 (the Quality page shows the last 30): this day joins the list the published state
    // holds, or the days of the data branch's history when it holds none yet (pipeline/collectes.ts).
    collectes: joursDeCollecte(publie?.meta.collectes, {
      date,
      debut: heure,
      fin: fin.toISOString(),
      dureeMinutes: Math.round((fin.getTime() - maintenant.getTime()) / 60_000),
    }),
    versions: { regles: reglesPubliees, dila: dila?.fichier ?? null, schema: VERSION_SCHEMA },
    sources: sources.map((s) => ({
      id: s.id,
      fiche: s.fiche,
      etat: s.etat,
      date: s.date,
      ageJours: ageJours(s.date),
      // How long it has not read: a producer may leave a file as it is for months, and it still reads every day.
      nonLueDepuisJours: ageJours(s.lue ?? null),
      octets: s.octets,
      sha256: s.sha256,
    })),
    lecturesEnEchec: sources.filter((s) => s.etat === "de la veille" || s.etat === "en échec").length,
    qualite: {
      nomsDeLaListe: liste.noms.size,
      nomsMesures: mesuresNoms.length,
      couverturePourcent: liste.noms.size === 0 ? 0 : Math.round((1000 * mesuresNoms.length) / liste.noms.size) / 10,
      echecs,
      echecsParCode,
      nomsUneFamilleEnEchec: famillesEnEchec,
      tauxEchecPourcent: Math.round(10000 * tauxEchec) / 100,
      enregistrementsReduits: rapportJour.reduits,
      nomsDilaNeutralises: dila?.neutralises ?? 0,
      // The free text left out because it held an e-mail address, a phone or a person's name (P13), by source.
      texteLibreEcarte: ajouterEcarts(ajouterEcarts(dila?.ecarts ?? {}, ecartsAs), ecartsGuichets),
      enregistrementsEnErreur: rapportJour.erreurs,
      domainesEnEchec,
      echecsNonConfirmes,
      tauxEchecNonConfirmesPourcent: Math.round(10000 * tauxEchecDomaines) / 100,
      pannesConfirmees,
      pannesConfirmeesPourcent: Math.round(10000 * tauxPannes) / 100,
      // The zones and the names answered by Quad9, the fallback, in place of a failure of the collection's resolver.
      cheminQuad9,
      domaines: b.etat.domaines.size,
      domainesEtat: [...b.etat.domaines.values()].filter((d) => d.perimetre === "État").length,
      exclus: Object.fromEntries(liste.exclus),
      // The fourth rule, its text and the names it sets aside (0 while suspended), with its last check at Quad9.
      regleSousZoneInterne: {
        texte: TEXTE_REGLE_INTERNE,
        noms: liste.exclus.get("sous-zone interne") ?? 0,
        nomsConcernes: nomsRegle.length,
        ...regleInterne,
      },
      temoins: {
        concordants: temoins.concordants,
        ecarts: temoins.verdicts.filter((v) => !v.ok).map((v) => `${v.nom} (${v.resolveur})`),
      },
      controle: { resolveur: "quad9", noms: r.controle.noms + r.controle.hotes, mx: r.controle.mx },
      debitMaxParServeur:
        debitServeurs === null
          ? null
          : {
              questions: debitServeurs.questions,
              // The two figures of the tolerance (methode B.3): the share of seconds above 10, and the highest count.
              secondes: debitServeurs.secondes,
              secondesAuDela: debitServeurs.secondesAuDela,
              partAuDelaPourcent:
                debitServeurs.secondes === 0
                  ? 0
                  : Math.round((100_000 * debitServeurs.secondesAuDela) / debitServeurs.secondes) / 1000,
              max: debitServeurs.max,
              // The server's top-level zones, never its address.
              serveur: debitServeurs.tldsMax,
              seconde: debitServeurs.seconde,
            },
      disjoncteur: b.disjoncteur,
    },
    // The territories' coverage (C.6): the published offices read, and the domains given a territory, by kind. A site
    // shared by a city and its group counts in both kinds, and once in `domaines`.
    territoires: {
      guichets: publies.guichets.length,
      lignesEcartees: publies.ecartees,
      ...(etatAnnuaire === null ? {} : { annuaire: etatAnnuaire }),
      ...(dateCopie === null ? {} : { annuaireCopie: dateCopie }),
      domaines: territoires.size,
      communes: [...territoires.values()].filter((t) => t.commune !== null).length,
      groupements: [...territoires.values()].filter((t) => t.groupement !== null).length,
      departementsSeuls: [...territoires.values()].filter(
        (t) => t.commune === null && t.groupement === null && t.departement !== null,
      ).length,
      regionsSeules: [...territoires.values()].filter((t) => t.departement === null && t.region !== null).length,
    },
    journal: { etatInitial: b.etatInitial, reglesChangees: b.reglesChangees, changements: b.changements.length },
    jours:
      publie === null
        ? 1
        : publie.meta.date === hier
          ? publie.meta.jours + 1
          : publie.meta.date === date
            ? publie.meta.jours
            : 1,
    sommes,
  };
  fichiers.set("etat.json", `${JSON.stringify(etatJson, null, 2)}\n`);

  // The run's artifact is public, like the repository: when a personal datum is found, neither the state nor the open
  // files are written, and the report alone says where, masked.
  rmSync(path.join(travail, "ouvertes"), { recursive: true, force: true });
  mkdirSync(path.join(travail, "ouvertes"), { recursive: true });
  if (personnelles.length === 0) {
    for (const [chemin, texte] of fichiers) {
      const cible = path.join(travail, "sortie", chemin);
      mkdirSync(path.dirname(cible), { recursive: true });
      writeFileSync(cible, texte);
    }
    for (const [nom, texte] of ouvertes) writeFileSync(path.join(travail, "ouvertes", nom), texte);
  }
  // The registered zones of a busy second that are units of the list (public bodies' domains, published anyway): named;
  // never a third party's.
  const dontListe = (zones: readonly string[]) => {
    const nommees = zones.filter((z) => liste.domaines.has(z));
    return nommees.length === 0 ? "" : `, dont ${nommees.map((z) => `« ${z} »`).join(", ")}`;
  };
  const resume = [
    `## Collecte du ${date}${o.essai ? " (essai)" : ""}`,
    "",
    ...(mesures.premierePasseCoupee > 0
      ? [
          `- **Essai partiel** : sa première passe s'est arrêtée à son échéance ; ${mesures.premierePasseCoupee} domaines n'ont pas été mesurés : ce n'est pas la preuve complète d'une version.`,
        ]
      : []),
    `- Noms mesurés : ${mesuresNoms.length} sur ${liste.noms.size} ; domaines : ${b.etat.domaines.size} ; durée : ${etatJson.collecte.dureeMinutes} min.`,
    `- Repli par Quad9 (méthode § 7) : ${cheminQuad9.domaines} zones et ${cheminQuad9.noms} noms web répondus par Quad9, gardés et marqués « quad9 », là où le résolveur de la collecte avait échoué en première passe (${
      b.etat.domaines.size === 0
        ? "0"
        : String(Math.round((1000 * cheminQuad9.domaines) / b.etat.domaines.size) / 10).replace(".", ",")
    } % des domaines) ; les échecs et les gardes-fous qui suivent comptent ce qui échoue encore après lui.`,
    `- Règle « sous-zone interne » (méthode § 3) : ${
      regleInterne.etat === "appliquée"
        ? `${liste.exclus.get("sous-zone interne") ?? 0} noms écartés`
        : `suspendue, ses ${nomsRegle.length} noms sont mesurés (à revoir au point suivant)`
    } ; noms reposés à Quad9 le ${regleInterne.controle.date} (liste du ${regleInterne.liste || "?"}) : ${regleInterne.controle.poses} noms, dont avec adresse ${regleInterne.controle.codes.avecAdresse}, NXDOMAIN ${regleInterne.controle.codes.nxdomain}, NOERROR sans adresse ${regleInterne.controle.codes.sansAdresse}, SERVFAIL ${regleInterne.controle.codes.servfail}, délais ${regleInterne.controle.codes.delai}, autres ${regleInterne.controle.codes.autre}.`,
    `- Changements confirmés : ${b.changements.length}${b.etatInitial ? " (état initial)" : ""}${b.reglesChangees ? (b.certainsSeulement ? " (règles nouvelles : déménagements sûrs seulement)" : " (règles nouvelles : rien au journal)") : ""}.`,
    `- Débit maximal vers un même serveur faisant autorité : ${
      debitServeurs === null
        ? "non mesuré"
        : `${debitServeurs.max} questions en une seconde (${debitServeurs.tldsMax.length > 0 ? `un serveur de « ${debitServeurs.tldsMax.join(", ")} »` : "un serveur d'une autre zone"}, ${debitServeurs.seconde ?? "?"}) ; secondes au-delà de 10 : ${debitServeurs.secondesAuDela} sur ${debitServeurs.secondes} (${
            debitServeurs.secondes === 0
              ? "0"
              : String(Math.round((100_000 * debitServeurs.secondesAuDela) / debitServeurs.secondes) / 1000).replace(
                  ".",
                  ",",
                )
          } %) ; tolérance d'une collecte (jamais plus de 15, et au plus une seconde au-delà de 10, ou 0,1 % des secondes si c'est plus) : ${
            debitServeurs.max <= 15 &&
            debitServeurs.secondesAuDela <= Math.max(1, Math.floor(debitServeurs.secondes / 1000))
              ? "tenue"
              : "dépassée"
          }`
    }.`,
    // The servers above 10, by the top-level zones they serve, never by their address: in their worst second, how many
    // zone cuts and registered zones they were asked about (the units of the list named), how many distinct names, how
    // many questions to a parent of their zone (a DS asked again and again), and which questions: what tells a shared
    // server, a zone's retries and a burst of sub-zones apart.
    `- Au-delà de 10, par serveur : ${
      (debitServeurs?.auDela ?? [])
        .map(
          (s) =>
            `${s.tlds.length > 0 ? `un serveur de « ${s.tlds.join(", ")} »` : "un serveur d'une autre zone"} : ${s.secondes} s, au plus ${s.max} (pire seconde : ${s.coupes} coupures de zone, ${s.zones} zones${dontListe(s.zonesVues)}, ${s.noms} noms distincts, ${s.auParent} au parent de leur zone, ${Object.entries(
              s.parType,
            )
              .map(([type, n]) => `${type} ${n}`)
              .join(", ")})`,
        )
        .join(" ; ") || "aucun"
    }.`,
    // The zones whose servers got the most questions per question of ours, which the pace weighs: named only when they
    // are units of the list (public bodies' domains, published anyway), never a third party's.
    `- Questions du résolveur par question de la collecte (les zones qui en ajoutent le plus) : ${
      (debitServeurs?.amplifications ?? [])
        .map(
          (a) =>
            `${liste.domaines.has(a.zone) ? a.zone : "une autre zone"} : ${String(Math.round((10 * a.amont) / a.envois) / 10).replace(".", ",")} (${a.amont} pour ${a.envois} ; ${Object.entries(
              a.parType,
            )
              .map(([type, n]) => `${type} ${n}`)
              .join(", ")})`,
        )
        .join(" ; ") || "aucune"
    }.`,
    // Only the top-level zones are named in this public summary; the others (a host's customers, a CDN…) are counted.
    `- Frein : ${attentesFrein.ouvertures} questions vers une zone parente (ouverture d’un domaine, première question d’une zone) et ${attentesFrein.questions} autres questions ont attendu (${Math.round(attentesFrein.secondes)} s en tout) ; secondes chargées par zone : ${
      [
        ...(debitServeurs?.coupesChaudes ?? [])
          .filter((c) => !c.coupe.includes(".") || c.coupe === ".")
          .map((c) => `${c.coupe} (${c.secondes} s)`),
        ...(debitServeurs?.coupesChaudes ?? [])
          .filter((c) => c.coupe.includes(".") && c.coupe !== ".")
          .map((c) => `une autre zone (${c.secondes} s)`),
      ].join(", ") || "aucune"
    }.`,
    // The busiest servers named by the top-level zones they serve, never by their address (a ministry's, a host's).
    `- Serveurs les plus demandés : ${
      (debitServeurs?.adressesChargees ?? [])
        .map(
          (a) =>
            `${a.tlds.length > 0 ? `un serveur de « ${a.tlds.join(", ")} »` : "un serveur d'une autre zone"} (${a.questions} questions : ${Object.entries(
              a.parType,
            )
              .map(([type, n]) => `${type} ${n}`)
              .join(", ")})`,
        )
        .join(" ; ") || "non mesuré"
    }.`,
    `- Sources lues de la veille ou en échec : ${etatJson.lecturesEnEchec}.`,
    `- Enregistrements réduits (schéma) : ${rapportJour.reduits} ; en erreur : ${rapportJour.erreurs}.`,
    `- Plages publiées par les fournisseurs (fiches 80 et suivantes) : ${resumeDeclarations(declarations, effets, ecartes)}.`,
    `- IPtoASN (relevé manuel) : ${(() => {
      const ip = sources.find((s) => s.id === "iptoasn");
      const age = ageJours(ip?.date ?? null);
      return age === null ? "absent" : `copie du ${(ip?.date ?? "").slice(0, 10)}, âgée de ${age} jours`;
    })()}.`,
    `- Échecs DNS par code : ${
      Object.entries(echecsParCode)
        .map(([c, n]) => `${c} ${n}`)
        .join(", ") || "aucun"
    } ; noms qui marchent avec une seule famille d'adresses (l'autre en échec, jamais reprise) : ${famillesEnEchec}.`,
    "",
    "| Garde-fou | Résultat | Détail |",
    "|---|---|---|",
    ...gardes.map((g) => `| ${g.nom} | ${g.ok ? "vert" : "**rouge**"} | ${g.detail || "—"} |`),
    "",
    publiable
      ? "Tous les garde-fous sont verts : l'état du jour peut être publié."
      : "**Un garde-fou est rouge : rien n'est publié, l'état de la veille reste.**",
  ].join("\n");
  writeFileSync(path.join(travail, "resume.md"), `${resume}\n`);
  writeFileSync(
    path.join(travail, "rapport.json"),
    `${JSON.stringify({ date, publiable, veilleUtilisable, gardes }, null, 2)}\n`,
  );
  console.log(resume);
  return publiable ? 0 : 2;
}

principal().then(
  (code) => process.exit(code),
  (erreur: unknown) => {
    console.error(`collecte : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    process.exit(1);
  },
);
