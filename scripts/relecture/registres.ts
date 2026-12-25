// The open registers read again each week, and what is kept of a record: whether it is still in force, its country, and
// prints of its names. Each answer is read here, at the border: a form that is not the expected one is « not read », never
// guessed. No text of a register leaves this folder: names and handles are compared as prints (sha256, 12 characters), and
// a holder who is a natural person is never read (docs/sources.md, cards 23, 31, 32, 37 and 96).
import { sha256 } from "../../pipeline/publication";
import type { Registre } from "../../pipeline/relecture";

/** What a register says of one record. */
export type Faits = {
  etat: "en-vigueur" | "fermee" | "absente";
  /** The countries of the record (ISO 3166-1 alpha-2), « CA US »; « ?? » for a seat abroad that the register codes its own way. */
  pays?: string;
  /** The name of the company or of the network's holder, as a print. */
  nom?: string;
  /** The handle of the network's holder, as a print. */
  code?: string;
  /** The parents declared to GLEIF, « direct ultimate »: a LEI, or the reason why there is none. */
  meres?: string;
  /** The day before which the record must be renewed (GLEIF). */
  echeance?: string;
  /** The number of the company in its own register (GLEIF). */
  numero?: string;
};
export type Reponse = { statut: number; texte: string };
/** One request to a register; the caller holds the pace, and robots.txt is read before the first one. */
export type Obtenir = (adresse: string) => Promise<Reponse>;

const objet = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const mot = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
const json = (texte: string): unknown => {
  try {
    return JSON.parse(texte);
  } catch {
    return undefined;
  }
};

/** A name without its accents, its case and its punctuation: « OVH S.A.S. » and « Ovh SAS » are one name. */
export const nomNormalise = (nom: string): string =>
  nom
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/(?<=\b\p{L})\.(?=\p{L}\b)/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export const empreinte = (texte: string): string => sha256(texte).slice(0, 12);
const empreinteDuNom = (nom: string | undefined) => (nom === undefined ? {} : { nom: empreinte(nomNormalise(nom)) });

/** The organisation of a RDAP answer of the RIPE NCC: never a person, never a maintainer. */
function organisation(entite: unknown): { code: string; nom: string } | null {
  const e = objet(entite);
  const code = mot(e["handle"]);
  if (code === undefined || !/^ORG-[A-Za-z0-9]{1,12}-RIPE$/.test(code)) return null;
  const champs = liste(liste(e["vcardArray"])[1]).map(liste);
  const nom = mot(champs.find((c) => c[0] === "fn")?.[3]);
  return nom === undefined || champs.find((c) => c[0] === "kind")?.[3] !== "org" ? null : { code, nom };
}

/**
 * RIPE NCC, RDAP: an organisation, or the holder of a network. A network that names no organisation (a person's, or a
 * maintainer's alone) is in force, without a holder that is read here.
 */
export function lireRipe(r: Reponse, fiche: string): Faits | null {
  if (r.statut === 404) return { etat: "absente" };
  const o = objet(json(r.texte));
  if (r.statut !== 200) return null;
  const numero = /^ripe:as(\d+)$/.exec(fiche)?.[1];
  if (numero !== undefined && mot(o["handle"])?.toUpperCase() !== `AS${numero}`) return null;
  const titulaire =
    numero === undefined
      ? organisation(o)
      : liste(o["entities"])
          .filter((e) => liste(objet(e)["roles"]).includes("registrant"))
          .map(organisation)
          .find((x) => x !== null);
  if (titulaire === null) return null;
  if (titulaire === undefined) return { etat: "en-vigueur" };
  return { etat: "en-vigueur", ...empreinteDuNom(titulaire.nom), code: empreinte(titulaire.code.toUpperCase()) };
}

/** Sirene (API Recherche d'entreprises): a company by its number. A sole trader's name is a person's: never kept. */
export function lireSirene(r: Reponse, siren: string): Faits | null {
  const o = objet(json(r.texte));
  if (r.statut !== 200 || !Array.isArray(o["results"])) return null;
  const e = o["results"].map(objet).find((x) => x["siren"] === siren);
  if (e === undefined) return { etat: "absente" };
  const etat = e["etat_administratif"];
  if (etat !== "A" && etat !== "C") return null;
  if (etat === "C") return { etat: "fermee" };
  const etranger = objet(e["siege"])["code_pays_etranger"];
  return {
    etat: "en-vigueur",
    pays: mot(etranger) === undefined ? "FR" : "??",
    ...(e["nature_juridique"] === "1000" ? {} : empreinteDuNom(mot(e["nom_raison_sociale"]))),
  };
}

/** A company of the United Kingdom, and not one from abroad that is only entered there (« FC… »). */
const DU_ROYAUME_UNI = /^(?:\d{8}|(?:sc|ni|oc|so|nc)\d{6})$/i;
/** The most characters a register's page of one company can hold. */
const PAGE_AU_PLUS = 500_000;
/** Companies House: the public page of a company, its state and its name; its country when it was created there. */
export function lireCompaniesHouse(r: Reponse, numero: string): Faits | null {
  if (r.statut === 404) return { etat: "absente" };
  // A company's page weighs some tens of kilobytes: a page far heavier is not one, and is not searched.
  if (r.statut !== 200 || r.texte.length > PAGE_AU_PLUS) return null;
  const texteDe = (motif: RegExp) =>
    motif
      .exec(r.texte)?.[1]
      ?.split(/[<>]/)
      .filter((_, i) => i % 2 === 0)
      .join("")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
  const etat = texteDe(/id="company-status"[^<>]*>([\s\S]*?)<\/dd>/);
  const nom = texteDe(/<h1 [^<>]*class="heading-xlarge"[^<>]*>([\s\S]*?)<\/h1>/);
  if (etat === undefined || nom === undefined || nom === "") return null;
  if (/^(dissolved|closed|converted|removed)\b/i.test(etat)) return { etat: "fermee" };
  // A company in liquidation still exists; a state this list does not know is not read, never guessed.
  if (!/^(active|open|registered|liquidation|receivership|in administration|voluntary arrangement)\b/i.test(etat))
    return null;
  return { etat: "en-vigueur", ...(DU_ROYAUME_UNI.test(numero) ? { pays: "GB" } : {}), ...empreinteDuNom(nom) };
}

/** Colorado's register: a company by its number. One that withdrew from the State is no longer in the register. */
export function lireColorado(r: Reponse, numero: string): Faits | null {
  const lignes = json(r.texte);
  if (r.statut !== 200 || !Array.isArray(lignes)) return null;
  const e = lignes.map(objet).find((x) => String(x["entityid"]) === numero);
  if (e === undefined) return { etat: "absente" };
  const etat = mot(e["entitystatus"]);
  const nom = mot(e["entityname"]);
  if (etat === undefined || nom === undefined) return null;
  if (/^(withdrawn|merged|converted|relinquished|revoked)$|dissolved$/i.test(etat)) return { etat: "fermee" };
  if (!/^(good standing|exists|delinquent|noncompliant)$/i.test(etat)) return null;
  const pays = mot(e["principalcountry"]);
  return { etat: "en-vigueur", ...(pays === undefined ? {} : { pays }), ...empreinteDuNom(nom) };
}

/** GLEIF, by lots of records: the state, the countries and the day of renewal of each. */
export function lireGleif(r: Reponse, demandes: readonly string[]): Map<string, Faits | null> | null {
  const o = objet(json(r.texte));
  if (r.statut !== 200 || !Array.isArray(o["data"])) return null;
  const lus = new Map<string, Faits | null>(demandes.map((lei) => [lei, { etat: "absente" }]));
  for (const brut of o["data"]) {
    const a = objet(objet(brut)["attributes"]);
    const lei = mot(a["lei"]);
    if (lei === undefined || !lus.has(lei)) continue;
    const entite = objet(a["entity"]);
    const enregistrement = objet(a["registration"]);
    const pays = ["legalAddress", "headquartersAddress"].flatMap((x) => mot(objet(entite[x])["country"]) ?? []);
    const echeance = mot(enregistrement["nextRenewalDate"])?.slice(0, 10);
    const statut = mot(enregistrement["status"]);
    const vivante = entite["status"];
    if (statut === undefined || (vivante !== "ACTIVE" && vivante !== "INACTIVE") || echeance === undefined) {
      lus.set(lei, null);
      continue;
    }
    // « LAPSED »: nobody renewed it, nothing says that it is wrong. Every other state but these two ends the record.
    if (vivante !== "ACTIVE" || !["ISSUED", "LAPSED", "PENDING_TRANSFER", "PENDING_ARCHIVAL"].includes(statut)) {
      lus.set(lei, { etat: "fermee" });
      continue;
    }
    const numero = mot(entite["registeredAs"]);
    lus.set(lei, {
      etat: "en-vigueur",
      pays: [...new Set(pays)].sort().join(" "),
      ...empreinteDuNom(mot(objet(entite["legalName"])["name"])),
      echeance,
      ...(numero === undefined ? {} : { numero }),
    });
  }
  return lus;
}

/**
 * One declared parent of a LEI: its LEI, or « aucune » when none is declared; null when the answer does not read. The
 * reason given for having none is not kept: another reason is still no parent, and would look like another parent.
 */
export function lireMere(r: Reponse): string | null {
  if (r.statut === 404) return "aucune";
  const a = objet(objet(objet(json(r.texte))["data"])["attributes"]);
  if (r.statut !== 200) return null;
  const mere = mot(objet(objet(a["relationship"])["endNode"])["id"]);
  if (mere !== undefined) return /^[A-Z0-9]{20}$/.test(mere) ? mere : null;
  const raison = mot(a["reason"]) ?? mot(a["reasonCode"]);
  return raison !== undefined && /^[A-Z_]{3,60}$/.test(raison) ? "aucune" : null;
}

const GLEIF = "https://api.gleif.org/api/v1/lei-records";
/** The records asked to GLEIF in one request. */
const PAR_LOT = 100;

async function relireGleif(fiches: readonly string[], liens: ReadonlySet<string>, obtenir: Obtenir) {
  const lus = new Map<string, Faits | null>();
  const leis = fiches.map((f) => f.slice("gleif:".length).toUpperCase());
  for (let i = 0; i < leis.length; i += PAR_LOT) {
    const lot = leis.slice(i, i + PAR_LOT);
    const reponse = lireGleif(
      await obtenir(`${GLEIF}?filter%5Blei%5D=${lot.join(",")}&page%5Bsize%5D=${PAR_LOT}`),
      lot,
    );
    for (const lei of lot) lus.set(`gleif:${lei.toLowerCase()}`, reponse?.get(lei) ?? null);
  }
  // The parents only where a link of the tables rests on them: two more requests for each.
  for (const [fiche, faits] of lus) {
    if (!liens.has(fiche) || faits?.etat !== "en-vigueur") continue;
    const lei = fiche.slice("gleif:".length).toUpperCase();
    const meres: (string | null)[] = [];
    for (const degre of ["direct", "ultimate"]) {
      let mere = lireMere(await obtenir(`${GLEIF}/${lei}/${degre}-parent-relationship`));
      if (mere === "aucune") mere = lireMere(await obtenir(`${GLEIF}/${lei}/${degre}-parent-reporting-exception`));
      meres.push(mere);
    }
    lus.set(fiche, meres.includes(null) ? null : { ...faits, meres: meres.join(" ") });
  }
  return lus;
}

const UNE_A_UNE: Record<
  Exclude<Registre, "gleif">,
  { adresse: (numero: string) => string; lire: (r: Reponse, fiche: string, numero: string) => Faits | null }
> = {
  ripe: {
    adresse: (n) =>
      `https://rdap.db.ripe.net/${n.startsWith("as") ? `autnum/${n.slice(2)}` : `entity/${n.toUpperCase()}`}`,
    lire: (r, fiche) => lireRipe(r, fiche),
  },
  sirene: {
    adresse: (n) => `https://recherche-entreprises.api.gouv.fr/search?q=${n}&minimal=true&include=siege`,
    lire: (r, _, n) => lireSirene(r, n),
  },
  "companies-house": {
    adresse: (n) => `https://find-and-update.company-information.service.gov.uk/company/${n.toUpperCase()}`,
    lire: (r, _, n) => lireCompaniesHouse(r, n),
  },
  colorado: {
    adresse: (n) =>
      `https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=${n}&$select=entityid,entityname,entitystatus,principalcountry`,
    lire: (r, _, n) => lireColorado(r, n),
  },
};

/** The records of one register, read one after the other; null for a record that could not be read this time. */
export async function relireRegistre(
  registre: Registre,
  fiches: readonly string[],
  liens: ReadonlySet<string>,
  obtenir: Obtenir,
): Promise<Map<string, Faits | null>> {
  if (registre === "gleif") return relireGleif(fiches, liens, obtenir);
  const lus = new Map<string, Faits | null>();
  const { adresse, lire } = UNE_A_UNE[registre];
  for (const fiche of fiches) {
    const numero = fiche.slice(registre.length + 1);
    lus.set(fiche, lire(await obtenir(adresse(numero)), fiche, numero));
  }
  return lus;
}
