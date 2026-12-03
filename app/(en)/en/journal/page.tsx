// /en/journal, in English: the page itself is components/pages/Journal.tsx, which receives its language.
import { metadonneesJournal, PageJournal } from "@/components/pages/Journal";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesJournal("en");

export default function Page(props: PropsRoute) {
  return <PageJournal langue="en" {...props} />;
}
