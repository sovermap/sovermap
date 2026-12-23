// /sources, in French: a text page (part E), its words in lib/i18n/fr-textes.ts, shown by components/pages/Texte.tsx.
import type { PropsRoute } from "@/components/pages/proprietes";
import { PageSources } from "@/components/pages/Texte";
import { sources as page } from "@/lib/i18n/fr-textes";

export default function Page(props: PropsRoute) {
  return <PageSources page={page} langue="fr" {...props} />;
}
