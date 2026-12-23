// /en/communes/[cle], in English: the page itself is components/pages/Commune.tsx, which receives its language.
import { PageCommune } from "@/components/pages/Commune";
import type { PropsRouteA } from "@/components/pages/proprietes";

export default function Page(props: PropsRouteA<"cle">) {
  return <PageCommune langue="en" {...props} />;
}
