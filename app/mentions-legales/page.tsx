import { notFound } from "next/navigation";
import { PageTexte } from "@/components/texte/PageTexte";
import { exigerAdressePropre, type RequetePage } from "@/lib/adresse-propre";
import { nomDeLEditeur } from "@/lib/editeur-nom";
import { mentionsLegales, mentionsLegalesAvec } from "@/lib/i18n/fr-textes";
import { metadonneesTexte } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";

// Its metadata never name the publisher: the version without the name, « noindex, follow » (lib/textes.ts, horsIndex).
export const metadata = metadonneesTexte(mentionsLegales);

// The legal notices (brief of chantier 3, F.1; the owner's point 05): the publisher and director of the publication,
// named here only, from the server's environment (lib/editeur-nom.ts); the host, the other services, the right of
// reply. Behind a closed door, « not found ».
export default async function Page({ searchParams }: { searchParams: RequetePage }) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(mentionsLegales.chemin, searchParams);
  return <PageTexte page={mentionsLegalesAvec(nomDeLEditeur())} />;
}
