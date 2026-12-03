// /en/donnees, in English: the page itself is components/pages/Donnees.tsx, which receives its language.
import { metadonneesDonnees, PageDonnees } from "@/components/pages/Donnees";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesDonnees("en");

export default function Page(props: PropsRoute) {
  return <PageDonnees langue="en" {...props} />;
}
