// /plan-du-site, in French: a text page (part E), its words in lib/i18n/fr-textes.ts, shown by components/pages/PlanDuSite.tsx.
import { PagePlanDuSite } from "@/components/pages/PlanDuSite";
import { planDuSite as page } from "@/lib/i18n/fr-textes";

export default function Page() {
  return <PagePlanDuSite page={page} langue="fr" />;
}
