// /en/radiographie-de-sovermap, in English: a text page (part E), its words in lib/i18n/en-textes.ts, shown by components/pages/Texte.tsx.
import type { PropsRoute } from "@/components/pages/proprietes";
import { PageDeTexteSimple } from "@/components/pages/Texte";
import { radiographieDeSovermap as page } from "@/lib/i18n/en-textes";
import { metadonneesTexte } from "@/lib/referencement";

export const metadata = metadonneesTexte(page, "en");

export default function Page(props: PropsRoute) {
  return <PageDeTexteSimple page={page} langue="en" {...props} />;
}
