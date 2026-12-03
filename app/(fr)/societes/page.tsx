// /societes, in French: the page itself is components/pages/Societes.tsx, which receives its language.
import { metadonneesSocietes, PageSocietes } from "@/components/pages/Societes";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesSocietes("fr");

export default function Page(props: PropsRoute) {
  return <PageSocietes langue="fr" {...props} />;
}
