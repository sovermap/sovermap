import { notFound } from "next/navigation";
import { Atlas } from "@/components/atlas/Atlas";
import { Coque } from "@/components/coque/Coque";
import { TitrePage } from "@/components/coque/TitrePage";
import { fr } from "@/lib/i18n/fr";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";

// Production shows only this sober waiting page, without any data, until the launch: behind a
// closed door, the French home page is the static waiting page and reads nothing, and the English one answers « not
// found », like every English page (lib/porte.ts). Behind an open door (a local build or a protected preview, then the
// launch), the Atlas (D.2), in its language.
export async function PageAccueil({ langue }: PropsPage) {
  // Behind a closed door, the waiting page, which reads nothing; behind an open one, the Atlas, prepared at build.
  if (sitePublic()) return <Atlas langue={langue} />;
  if (langue !== "fr") notFound();
  return (
    // Its share image is its own (public/partage.png, drawn by scripts/design/icones.ts).
    <Coque langue="fr" entete={{ adresse: "/", attente: true }}>
      <p className="etiquette-capitales">{fr.attente.title}</p>
      <TitrePage>{fr.site.question}</TitrePage>
      <p className="chapo">{fr.attente.lead}</p>
      <p className="note">{fr.attente.status}</p>
    </Coque>
  );
}
