// /en/radiographie/[domaine], in English: the page itself is components/pages/Radiographie.tsx, which receives its language.
import { metadonneesRadiographie, PageRadiographie } from "@/components/pages/Radiographie";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"domaine">) {
  return metadonneesRadiographie("en", props);
}

export default function Page(props: PropsRouteA<"domaine">) {
  return <PageRadiographie langue="en" {...props} />;
}
