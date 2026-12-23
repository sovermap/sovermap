// /en/donnees, in English: the page itself is components/pages/Donnees.tsx, which receives its language.
import { PageDonnees } from "@/components/pages/Donnees";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageDonnees langue="en" {...props} />;
}
