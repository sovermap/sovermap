// Every record of the day is bounded before it is compared or published: what comes from the DNS is written by the
// measured domains themselves, and a single domain must never be able to stop the publication of all the others (an
// invalid name failing the schema, a record too large for its 8 KB fragment). A value that is not a DNS name is
// dropped; every list is capped; a record still larger than 3 KB is shortened and marked « tronque ». The same bounds
// apply to today's records and to yesterday's, so the hysteresis and the journal compare like with like. A record that is
// shortened keeps first the hosts whose verdict is « non déterminé » (chantier 6, C.4): they hold the reason why a layer is
// undetermined (the network with no company, the company with no parent found), which a cut at the first hosts lost.
import type { EnregistrementDomaine, EnregistrementNom, Hote } from "./publication";
import { jsonStable } from "./publication";
import { estNomDns } from "./schemas";

export const TAILLE_MAX_ENREGISTREMENT = 3 * 1024;

const taille = (e: unknown) => Buffer.byteLength(jsonStable(e));
const noms = (liste: readonly string[], max: number) => liste.filter(estNomDns).slice(0, max);

export function bornerNom(e: EnregistrementNom): EnregistrementNom {
  const borne: EnregistrementNom = {
    ...e,
    cname: noms(e.cname, 10),
    reseaux: e.reseaux.slice(0, 20),
    exploitants: e.exploitants.slice(0, 10),
  };
  if (taille(borne) <= TAILLE_MAX_ENREGISTREMENT) return borne;
  const court: EnregistrementNom = {
    ...borne,
    cname: borne.cname.length > 2 ? [borne.cname[0] as string, borne.cname.at(-1) as string] : borne.cname,
    reseaux: borne.reseaux.slice(0, 3),
    exploitants: borne.exploitants.slice(0, 3),
    tronque: true,
  };
  return taille(court) <= TAILLE_MAX_ENREGISTREMENT ? court : { ...court, cname: [], reseaux: [], exploitants: [] };
}

const hote = (h: Hote, max: number): Hote => ({
  ...h,
  as: h.as.slice(0, max),
  exploitants: h.exploitants.slice(0, max),
});

/**
 * A host that says why its layer is undetermined: its own verdict is « non déterminé ». A host that did not answer
 * says nothing of the layer (the verdict reads the hosts that answered): it is never one of them.
 */
const sansVerdict = (h: Hote) => h.etat !== "echec" && (h.niveau === "non déterminé" || h.raison !== undefined);
/**
 * The hosts of a shortened layer. A layer that is undetermined keeps first the hosts without a verdict, then the
 * others, each group in its order; a layer that has a verdict keeps its hosts in their order, as before.
 */
const dAbord = (hotes: readonly Hote[], couche: { niveau: string }): Hote[] =>
  couche.niveau === "non déterminé"
    ? [...hotes.filter(sansVerdict), ...hotes.filter((h) => !sansVerdict(h))]
    : [...hotes];
/** A list within its cap is kept as it is; a longer one is cut after `dAbord`. */
const plafonnes = (hotes: readonly Hote[], max: number, couche: { niveau: string }): Hote[] =>
  hotes.length > max ? dAbord(hotes, couche).slice(0, max) : [...hotes];

export function bornerDomaine(d: EnregistrementDomaine): EnregistrementDomaine {
  const spf = d.messagerie.spf;
  const borne: EnregistrementDomaine = {
    ...d,
    // At most 20 ministries (a domain named by services of many ministries keeps the first ones, sorted).
    ministeres: d.ministeres.slice(0, 20),
    zone: {
      ...d.zone,
      ns: noms(d.zone.ns, 13),
      soa: d.zone.soa !== null && estNomDns(d.zone.soa) ? d.zone.soa : null,
      caa: d.zone.caa === null ? null : d.zone.caa.slice(0, 10),
    },
    serveursDeNoms: {
      ...d.serveursDeNoms,
      hotes: plafonnes(
        d.serveursDeNoms.hotes.filter((h) => estNomDns(h.hote)),
        13,
        d.serveursDeNoms,
      ).map((h) => hote(h, 10)),
    },
    messagerie: {
      ...d.messagerie,
      mx: d.messagerie.mx.filter((m) => estNomDns(m.hote)).slice(0, 10),
      hotes: plafonnes(
        d.messagerie.hotes.filter((h) => estNomDns(h.hote)),
        10,
        d.messagerie,
      ).map((h) => hote(h, 10)),
      spf: spf === null ? null : { ...spf, inclus: noms(spf.inclus, 20), reseaux: spf.reseaux.slice(0, 50) },
    },
  };
  if (taille(borne) <= TAILLE_MAX_ENREGISTREMENT) return borne;
  const court: EnregistrementDomaine = {
    ...borne,
    zone: {
      ...borne.zone,
      ns: borne.zone.ns.slice(0, 4),
      caa: borne.zone.caa === null ? null : borne.zone.caa.slice(0, 3),
    },
    serveursDeNoms: {
      ...borne.serveursDeNoms,
      hotes: dAbord(borne.serveursDeNoms.hotes, borne.serveursDeNoms)
        .slice(0, 4)
        .map((h) => hote(h, 2)),
    },
    messagerie: {
      ...borne.messagerie,
      mx: borne.messagerie.mx.slice(0, 4),
      hotes: dAbord(borne.messagerie.hotes, borne.messagerie)
        .slice(0, 4)
        .map((h) => hote(h, 2)),
      spf:
        borne.messagerie.spf === null
          ? null
          : {
              ...borne.messagerie.spf,
              inclus: borne.messagerie.spf.inclus.slice(0, 5),
              reseaux: borne.messagerie.spf.reseaux.slice(0, 10),
            },
    },
    tronque: true,
  };
  if (taille(court) <= TAILLE_MAX_ENREGISTREMENT) return court;
  const minimal: EnregistrementDomaine = {
    ...court,
    zone: { ...court.zone, ns: [], caa: court.zone.caa === null ? null : [] },
    serveursDeNoms: { ...court.serveursDeNoms, hotes: [] },
    messagerie: {
      ...court.messagerie,
      mx: [],
      hotes: [],
      spf: court.messagerie.spf === null ? null : { ...court.messagerie.spf, inclus: [], reseaux: [] },
    },
  };
  // The last cut empties the lists; a layer that is undetermined still keeps the one host that says why, as small as
  // possible, if the record then stays within its size.
  const unSeul = (hotes: readonly Hote[], couche: { niveau: string }): Hote[] => {
    const premier = couche.niveau === "non déterminé" ? hotes.find(sansVerdict) : undefined;
    return premier === undefined ? [] : [hote(premier, 1)];
  };
  const avecCause: EnregistrementDomaine = {
    ...minimal,
    serveursDeNoms: { ...minimal.serveursDeNoms, hotes: unSeul(court.serveursDeNoms.hotes, court.serveursDeNoms) },
    messagerie: { ...minimal.messagerie, hotes: unSeul(court.messagerie.hotes, court.messagerie) },
  };
  return taille(avecCause) <= TAILLE_MAX_ENREGISTREMENT ? avecCause : minimal;
}
