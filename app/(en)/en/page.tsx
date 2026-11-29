// /en, in English: the page itself is components/pages/Accueil.tsx, which receives its language.
import { metadonneesAccueil, PageAccueil } from "@/components/pages/Accueil";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesAccueil("en");

export default function Page(props: PropsRoute) {
  return <PageAccueil langue="en" {...props} />;
}
