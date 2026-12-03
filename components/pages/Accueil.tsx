import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Atlas } from "@/components/atlas/Atlas";
import { Coque } from "@/components/coque/Coque";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { fr } from "@/lib/i18n/fr";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";

// The share image of the waiting page (public/partage.png, drawn by scripts/design/icones.ts) behind a closed door; the
// Atlas's behind an open one (public/partage/accueil.png, scripts/design/partage.ts). The door is read at build time.
export function metadonneesAccueil(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  return {
    alternates: alternatesDe(langue, "/"),
    openGraph: sitePublic()
      ? partageDe("accueil", d.meta.accueil, d.site.description, langue)
      : {
          type: "website",
          siteName: fr.site.name,
          title: fr.meta.accueil,
          description: fr.site.description,
          locale: "fr_FR",
          images: [{ url: "/partage.png", width: 1200, height: 630, alt: fr.attente.partage }],
        },
  };
}

// Production shows only this sober waiting page, without any data, until the launch (brief B.5 and E.2): behind a
// closed door, the French home page is the static waiting page and reads nothing, and the English one answers « not
// found », like every English page (lib/porte.ts). Behind an open door (a local build or a protected preview, then the
// launch), the Atlas (D.2), in its language.
export async function PageAccueil({ langue, searchParams }: PropsPage) {
  // The waiting page reads nothing, its query neither: it stays frozen at build time, served whole by the CDN.
  if (sitePublic()) {
    await exigerAdressePropre(chemin(langue, "/"), searchParams);
    return <Atlas langue={langue} />;
  }
  if (langue !== "fr") notFound();
  return (
    <Coque langue="fr">
      <p className="etiquette-capitales">{fr.attente.title}</p>
      <h1 className="titre-page">{fr.site.question}</h1>
      <p className="chapo">{fr.attente.lead}</p>
      <p className="note">{fr.attente.status}</p>
    </Coque>
  );
}
