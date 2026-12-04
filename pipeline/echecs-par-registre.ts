// The failures of a measurement by registry (the last label of the domain: « fr », « com », « org »…), for the line of
// the collection's log (brief of chantier 4, B.2/C of the point 12: the log did not say where the failures are, so that
// the day of 04/12/2026, stopped at 15 % of the domains in failure, could not be told apart from a registry that limits
// the rate of a shared address). Pure: the measured zones in, a sentence out; nothing is published.
import type { MesureZone } from "./mesure";

/** The registry of a domain: its last label, in lower case (« mairie-x.fr » → « fr »). */
export function registreDe(domaine: string): string {
  const etiquettes = domaine.toLowerCase().split(".");
  return etiquettes[etiquettes.length - 1] ?? "";
}

export type EchecsDuRegistre = {
  registre: string;
  domaines: number;
  enEchec: number;
  /** The codes of the failures, most frequent first. */
  codes: [string, number][];
};

/** The registries with at least one failed domain, the most failed first (then the biggest, then by name). */
export function echecsParRegistre(
  zones: readonly (readonly [string, Pick<MesureZone, "etat" | "echec">])[],
): EchecsDuRegistre[] {
  const parRegistre = new Map<string, { domaines: number; enEchec: number; codes: Map<string, number> }>();
  for (const [domaine, zone] of zones) {
    const registre = registreDe(domaine);
    const entree = parRegistre.get(registre) ?? { domaines: 0, enEchec: 0, codes: new Map<string, number>() };
    entree.domaines += 1;
    if (zone.etat === "echec") {
      entree.enEchec += 1;
      const code = zone.echec ?? "ERREUR";
      entree.codes.set(code, (entree.codes.get(code) ?? 0) + 1);
    }
    parRegistre.set(registre, entree);
  }
  return [...parRegistre.entries()]
    .filter(([, e]) => e.enEchec > 0)
    .map(([registre, e]) => ({
      registre,
      domaines: e.domaines,
      enEchec: e.enEchec,
      codes: [...e.codes.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)),
    }))
    .sort((a, b) => b.enEchec - a.enEchec || b.domaines - a.domaines || (a.registre < b.registre ? -1 : 1));
}

/** The log line: the `limite` registries with the most failed domains, each with its share and its codes. */
export function ligneEchecsParRegistre(
  zones: readonly (readonly [string, Pick<MesureZone, "etat" | "echec">])[],
  limite = 8,
): string {
  const liste = echecsParRegistre(zones);
  if (liste.length === 0) return "collecte : échecs par registre : aucun domaine en échec";
  const total = zones.length;
  const echecs = liste.reduce((somme, e) => somme + e.enEchec, 0);
  const pourcent = (a: number, b: number) => `${((100 * a) / Math.max(b, 1)).toFixed(1)} %`;
  const parties = liste.slice(0, limite).map((e) => {
    const codes = e.codes.map(([code, n]) => `${code} ${n}`).join(", ");
    return `${e.registre} ${e.enEchec} sur ${e.domaines} (${pourcent(e.enEchec, e.domaines)} ; ${codes})`;
  });
  const reste = liste.length > limite ? ` ; ${liste.length - limite} autres registres` : "";
  return `collecte : échecs par registre (dernière étiquette du domaine) : ${echecs} domaines sur ${total} (${pourcent(echecs, total)}) : ${parties.join(" ; ")}${reste}`;
}
