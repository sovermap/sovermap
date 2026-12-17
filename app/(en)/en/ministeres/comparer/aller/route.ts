// /en/ministeres/comparer/aller, in English: sends two ministries to the page of their pair (a form sent without JavaScript, an old
// address with its query). It reads no data: see lib/comparer-aller.ts.
import { reponseAller } from "@/lib/comparer-aller";

export function GET(requete: Request): Response {
  return reponseAller("en", requete.url);
}
