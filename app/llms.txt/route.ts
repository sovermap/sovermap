import { llmsTxt } from "@/lib/llms";
import { indexingOpen, origineDuSite } from "@/lib/site";

// /llms.txt (brief of chantier 3, E.4): made once at build time and served as a file. Behind a closed door it answers
// 404 like any other address (lib/porte.ts); with indexing closed, one sentence. No data is read.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(llmsTxt(origineDuSite(), indexingOpen()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
