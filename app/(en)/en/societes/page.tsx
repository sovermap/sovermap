// /en/societes, in English: the page itself is components/pages/Societes.tsx, which receives its language.
import { PageSocietes } from "@/components/pages/Societes";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageSocietes langue="en" {...props} />;
}
