import { llmsFullTxt } from "@/lib/llms-full";
import { indexingOpen, origineDuSite } from "@/lib/site";

// /llms-full.txt (chantier 6, H.4): the main pages in ONE text, French then English (lib/llms-full.ts). Static: built
// once at build time, so no function runs per request (nothing counted in the shared quotas, plan.md § 11); like the
// door's rules, it follows the deployment's own variables, and a deployment built closed stays closed: one sentence
// while indexing is closed, and 404 behind a closed door like any address that is not on the white list (lib/porte.ts).
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(llmsFullTxt(origineDuSite(), indexingOpen()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
