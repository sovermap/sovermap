// /en/radiographie/[domaine], in English: the page itself is components/pages/Radiographie.tsx, which receives its language.
import { PageRadiographie } from "@/components/pages/Radiographie";
import type { PropsRouteA } from "@/components/pages/proprietes";

export default function Page(props: PropsRouteA<"domaine">) {
  return <PageRadiographie langue="en" {...props} />;
}
