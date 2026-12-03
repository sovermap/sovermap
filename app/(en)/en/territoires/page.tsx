// /en/territoires, in English: the page itself is components/pages/Territoires.tsx, which receives its language.
import { metadonneesTerritoires, PageTerritoires } from "@/components/pages/Territoires";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesTerritoires("en");

export default function Page(props: PropsRoute) {
  return <PageTerritoires langue="en" {...props} />;
}
