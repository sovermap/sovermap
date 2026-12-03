// /en/societes, in English: the page itself is components/pages/Societes.tsx, which receives its language.
import { metadonneesSocietes, PageSocietes } from "@/components/pages/Societes";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesSocietes("en");

export default function Page(props: PropsRoute) {
  return <PageSocietes langue="en" {...props} />;
}
