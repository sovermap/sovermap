// /en/journal, in English: the page itself is components/pages/Journal.tsx, which receives its language.
import { PageJournal } from "@/components/pages/Journal";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageJournal langue="en" {...props} />;
}
