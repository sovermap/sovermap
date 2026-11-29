import { securityTxt } from "@/lib/securite-txt";

// security.txt (RFC 9116; brief of chantier 3, C.8): made once at build time and served as a file, behind a closed door
// too (lib/porte.ts). No data is read.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(securityTxt(new Date()), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
