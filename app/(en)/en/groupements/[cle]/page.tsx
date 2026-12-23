// /en/groupements/[cle], in English: the page itself is components/pages/Groupement.tsx, which receives its language.
import { PageGroupement } from "@/components/pages/Groupement";
import type { PropsRouteA } from "@/components/pages/proprietes";

export default function Page(props: PropsRouteA<"cle">) {
  return <PageGroupement langue="en" {...props} />;
}
