import { requetePropre } from "@/lib/adresse-propre";
import { lireChiffres } from "@/lib/donnees/atlas";
import { lecteur } from "@/lib/donnees/lecture";
import { donneesOuvertesDe } from "@/lib/donnees/ouvertes";
import { reponsesDe } from "@/lib/donnees/reponses";
import { llmsTxt } from "@/lib/llms";
import { CACHE_PLANS } from "@/lib/referencement";
import { indexingOpen, origineDuSite } from "@/lib/site";

// /llms.txt (brief of chantier 3, E.4, and of chantier 4, G.4): with indexing closed, one sentence, made at build time
// and read from nothing. With indexing open, rendered on demand with the day's headline figure, read from the day's
// data by the functions the pages use, and shared an hour by the CDN like the sitemaps (D.4). Behind a closed door it
// answers 404 like any other address (lib/porte.ts). When the day's data cannot be read, the file is served without
// its figure, never kept (a read again at the next request): an AI that fetches it always gets the day's whole files.
const CLES = ["jour", "domaines", "auMoins", "probable", "nonDetermine", "mereNonTrouvee"] as const;
const TEXTE = "text/plain; charset=utf-8";

export async function GET(requete: Request): Promise<Response> {
  if (!indexingOpen()) return new Response(llmsTxt(origineDuSite(), false), { headers: { "Content-Type": TEXTE } });
  // Any query answers a 308 to the file's own address, with nothing read (G.9: each would be a new entry of the CDN).
  const sale = requetePropre(requete);
  if (sale !== null) return sale;
  const origine = origineDuSite();
  try {
    const etat = await lecteur.etat();
    const lu = etat.statut === "ok" ? await lecteur.fichier("agregats/chiffres.json") : null;
    const chiffres = lu?.statut === "ok" ? lireChiffres(lu.donnees) : null;
    if (etat.statut === "ok" && chiffres !== null) {
      const ouvertes = donneesOuvertesDe(etat.donnees);
      const f = reponsesDe("fr", { date: etat.donnees.date, ouvertes, chiffres }, CLES);
      if (f !== null) {
        const jour = {
          jour: f["jour"] ?? "",
          domaines: f["domaines"] ?? "",
          auMoins: f["auMoins"] ?? "",
          probable: f["probable"] ?? "",
          nonDetermine: f["nonDetermine"] ?? "",
          mereNonTrouvee: f["mereNonTrouvee"] ?? "",
          reference: ouvertes.citer,
        };
        return new Response(llmsTxt(origine, true, jour), {
          headers: { "Content-Type": TEXTE, "Cache-Control": CACHE_PLANS },
        });
      }
    }
  } catch {
    // Unreadable today: the file without its figure, below.
  }
  return new Response(llmsTxt(origine, true), { headers: { "Content-Type": TEXTE, "Cache-Control": "no-store" } });
}
