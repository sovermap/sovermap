// /en/mentions-legales, in English: a text page (part E), its words in lib/i18n/en-textes.ts, shown by components/pages/Texte.tsx.
// The publisher and director of the publication is named here and on the French page only, from the server's
// environment (lib/editeur-nom.ts). Its <head> never names the publisher (tests/entete.test.ts), and
// keeps the page out of the indexes: « noindex, follow » (lib/textes.ts, horsIndex).
import type { PropsRoute } from "@/components/pages/proprietes";
import { PageDeTexteSimple } from "@/components/pages/Texte";
import { nomDeLEditeur } from "@/lib/editeur-nom";
import { mentionsLegalesAvec } from "@/lib/i18n/en-textes";

export default function Page(props: PropsRoute) {
  return <PageDeTexteSimple page={mentionsLegalesAvec(nomDeLEditeur())} langue="en" {...props} />;
}
