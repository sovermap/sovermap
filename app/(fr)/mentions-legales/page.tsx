import { notFound } from "next/navigation";
import { PageTexte } from "@/components/texte/PageTexte";
import { exigerAdressePropre, type RequetePage } from "@/lib/adresse-propre";
import { mentionsLegales } from "@/lib/i18n/fr-textes";
import { metadonneesTexte } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";

export const metadata = metadonneesTexte(mentionsLegales);

// The legal notices (brief of chantier 3, F.1): an anonymous publisher, the host, the other services, the right of
// reply. Behind a closed door, « not found ».
export default async function Page({ searchParams }: { searchParams: RequetePage }) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(mentionsLegales.chemin, searchParams);
  return <PageTexte page={mentionsLegales} />;
}
