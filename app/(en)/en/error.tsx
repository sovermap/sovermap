"use client";

import { TitrePage } from "@/components/coque/TitrePage";
import { EnTete } from "@/components/entete/EnTete";
import { erreur } from "@/lib/i18n/en-erreur";

// An English page whose data could not be read answers an error (lib/donnees/indisponible.ts): this page, with an error
// status that Vercel's CDN never keeps (D.4). No detail of the error is ever shown.
export default function Erreur() {
  return (
    <main id="contenu" className="contenu">
      <EnTete langue="en" entete={{ titre: erreur.titre }} />
      <TitrePage>{erreur.titre}</TitrePage>
      <p className="chapo">{erreur.texte}</p>
    </main>
  );
}
