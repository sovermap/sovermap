// /en, in English: the page itself is components/pages/Accueil.tsx, which receives its language.
import { PageAccueil } from "@/components/pages/Accueil";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageAccueil langue="en" {...props} />;
}
