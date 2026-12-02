// /en/mentions-legales, in English: a text page (part E), its words in lib/i18n/en-textes.ts, shown by components/pages/Texte.tsx.
// The publisher and director of the publication is named here and on the French page only, from the server's
// environment (lib/editeur-nom.ts; the owner's point 05). Its metadata never name the publisher: the version without the
// name, « noindex, follow » (lib/textes.ts, horsIndex).
import type { PropsRoute } from "@/components/pages/proprietes";
import { PageDeTexteSimple } from "@/components/pages/Texte";
import { nomDeLEditeur } from "@/lib/editeur-nom";
import { mentionsLegales as page, mentionsLegalesAvec } from "@/lib/i18n/en-textes";
import { metadonneesTexte } from "@/lib/referencement";

export const metadata = metadonneesTexte(page, "en");

export default function Page(props: PropsRoute) {
  return <PageDeTexteSimple page={mentionsLegalesAvec(nomDeLEditeur())} langue="en" {...props} />;
}
