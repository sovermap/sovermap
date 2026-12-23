"use client";

import { CHEMIN_FLUX, dossierPartage, type EnTeteEcrit } from "@/lib/entete";
import { chemin, type Langue, LANGUES } from "@/lib/i18n/langue";
import { ENTETE } from "@/lib/i18n/navigateur-entete";
import { ORIGINE } from "@/lib/site";

const absolue = (adresse: string) => `${ORIGINE}${adresse}`;

/** The locale of each language's Open Graph data. */
const LOCALES: Readonly<Record<Langue, string>> = { fr: "fr_FR", en: "en_GB" };

/**
 * The tags of a page's <head>: React puts them there, in the HTML that the server writes as after a click. A component of
 * the browser, so that a page carries the few words that are its own, once, instead of some thirty tags copied with it (its
 * title three times, its description three times). The tags that every page shares are the document's
 * (components/design/Document.tsx).
 */
export function EnTete({ langue, entete }: { langue: Langue; entete: EnTeteEcrit }) {
  const t = ENTETE[langue];
  const { titre, description = t.description, adresse, partage = "accueil", robots, seule, flux, attente } = entete;
  const titreEntier = titre === undefined ? t.accueil : t.titre(titre);
  const image = t.partage[partage];
  return (
    <>
      <title>{titreEntier}</title>
      <meta name="description" content={description} />
      {robots === undefined ? null : <meta name="robots" content={robots} />}
      {adresse === undefined ? null : (
        <>
          <link rel="canonical" href={absolue(chemin(langue, adresse))} />
          {seule === true ? null : (
            <>
              {LANGUES.map((l) => (
                <link key={l} rel="alternate" hrefLang={l} href={absolue(chemin(l, adresse))} />
              ))}
              <link rel="alternate" hrefLang="x-default" href={absolue(adresse)} />
            </>
          )}
          {flux === true ? (
            <link
              rel="alternate"
              type="application/atom+xml"
              href={absolue(chemin(langue, CHEMIN_FLUX))}
              title={t.flux}
            />
          ) : null}
          <meta property="og:title" content={titreEntier} />
          <meta property="og:description" content={description} />
          <meta property="og:url" content={absolue(chemin(langue, adresse))} />
          <meta property="og:site_name" content="Sovermap" />
          <meta property="og:locale" content={LOCALES[langue]} />
          <meta
            property="og:image"
            content={absolue(attente === true ? "/partage.png" : `${dossierPartage(langue)}/${partage}.png`)}
          />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta
            property="og:image:alt"
            content={attente === true ? t.attente : t.alt(image.etiquette, image.question)}
          />
          <meta property="og:type" content="website" />
        </>
      )}
    </>
  );
}
