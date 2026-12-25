import { Fragment } from "react";

/** A separator « · » never starts a line: a non-breaking space glues it to the word before it. */
const INSECABLE = "\u00a0";
const ADRESSE_WEB = /^https?:\/\//;
const HEURE = /^\(?\d{1,2}:\d{2}(:\d{2})?\)?[,.;]?$/;
const IPV6 = /^[0-9a-f]{0,4}(:[0-9a-f]{0,4}){2,7}(\/\d{1,3})?[,.;)]?$/i;
const NOM_DE_DOMAINE = /^(\*\.)?(?=[a-z0-9-]*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)+\.?[,;)]?$/i;

/** Where a domain name may break: after a dot, never before its last ending (« .fr », « .com »). */
const APRES_UN_POINT = /(?<=\.)(?=.*\.[a-z0-9-])/i;
/** The same for a web address, and after a slash, never between the two of « https:// ». */
const APRES_UN_SIGNE = /(?<=\/)(?!\/)|(?<=\.)(?![a-z0-9-]+(?:[/,;)]|$))/i;

/** The longest piece that the narrowest line of a phone holds, in characters (IBM Plex Mono at 16 px, in a layer of a profile). */
const LIGNE = 26;

/**
 * The pieces of a raw word that never break, in order. Only a web address (after a slash or a dot), a domain name
 * (after a dot, never before its last ending) and an IPv6 address (after a colon) may break; an IPv4 address, a prefix, a date, a time, an AS or
 * LEI number, a name with a hyphen always go whole to the next line. A piece longer than a phone's line breaks after
 * its hyphens too.
 */
export const morceaux = (mot: string): string[] =>
  parSesPoints(mot).flatMap((m) => (m.length > LIGNE ? m.split(/(?<=-)(?!-)/) : [m]));

function parSesPoints(mot: string): string[] {
  if (ADRESSE_WEB.test(mot)) return mot.split(APRES_UN_SIGNE);
  if (HEURE.test(mot)) return [mot];
  if (IPV6.test(mot)) return mot.split(/(?<=:)/);
  if (NOM_DE_DOMAINE.test(mot)) return mot.split(APRES_UN_POINT);
  return [mot];
}

/** Pieces that stay whole, each on one line: only one that is longer than a phone's line breaks where it must. */
export function Morceaux({ de }: { de: readonly string[] }) {
  return de.map((m, i) => (
    <Fragment key={i}>
      {i > 0 ? <wbr /> : null}
      <span className={m.length > LIGNE ? "nb-long" : "nb"}>{m}</span>
    </Fragment>
  ));
}

/** A raw value (domain name, address, prefix, date, number), which wraps only at its spaces and at its allowed points. */
export function Valeur({ texte }: { texte: string }) {
  const mots = texte.split(" ");
  return (
    <>
      {mots.map((mot, i) => (
        <Fragment key={i}>
          {i > 0 ? (mot === "·" ? INSECABLE : " ") : null}
          <Morceaux de={morceaux(mot)} />
        </Fragment>
      ))}
    </>
  );
}
