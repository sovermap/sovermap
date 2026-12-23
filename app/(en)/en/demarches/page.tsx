// /en/demarches, in English: the page itself is components/pages/Demarches.tsx, which receives its language.
import { PageDemarches } from "@/components/pages/Demarches";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageDemarches langue="en" {...props} />;
}
