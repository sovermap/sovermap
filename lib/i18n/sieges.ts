// A seat in words, the same on every table: the country, then whether it is in the European Union (« Luxembourg · dans
// l'Union », « Mali · hors de l'Union »); « France » alone; « inconnu » when none is retained.
import { type Categorie, estHorsUE, type IndexSocietes, nomPays, type SocieteIndex } from "@/lib/donnees/radiographie";
import { siegeHorsUE } from "@/lib/donnees/pays";
import type { Raison } from "@/pipeline/types";
import { dictionnaire } from "./dictionnaire";
import type { Langue } from "./langue";

export type SiegeDit = { texte: string; horsUE: boolean; connu: boolean };

/** What a separator « · » and the words after it never do: start a line, or break. */
const lie = (pays: string, zone: string): string => `${pays}\u00a0· ${zone.replaceAll(" ", "\u00a0")}`;

/**
 * The seat of a company: the retained one. Its own is enough to say « outside the Union » when its parent was not found:
 * wherever the parent is, the farther of the two is retained; the country is not known. Outside Europe, that alone decides
 * its category: it is said why no country is retained, and where its own seat is, unless the row says both (`aCote`).
 */
export function siegeDeSociete(
  s: Pick<SocieteIndex, "categorie" | "pays" | "paysRetenu">,
  langue: Langue,
  aCote = false,
): SiegeDit {
  const { fiche: t, radiographie } = dictionnaire(langue);
  if (s.categorie === "non déterminé") {
    const dehors = siegeHorsUE(s);
    return { texte: dehors ? t.horsUE.replaceAll(" ", "\u00a0") : t.inconnu, horsUE: dehors, connu: false };
  }
  const pays = nomPays(s.paysRetenu ?? s.pays, langue) ?? s.paysRetenu ?? s.pays;
  if (s.paysRetenu === null) {
    const zone = t.horsUE.replaceAll(" ", "\u00a0");
    const pourquoi = `, ${radiographie.raisonsCourtes["mere-non-trouvee"]} (${t.siegePropre.toLowerCase()}${t.deuxPoints}${pays})`;
    return { texte: `${zone}${aCote ? "" : pourquoi}`, horsUE: true, connu: true };
  }
  if (s.categorie === "France") return { texte: pays, horsUE: false, connu: true };
  const horsUE = estHorsUE(s.categorie);
  return { texte: lie(pays, horsUE ? t.horsUE : t.dansUE), horsUE, connu: true };
}

/** The seat of a site of which the page knows the zone alone, or why there is none. */
export function siegeDeZone(categorie: Categorie, raison: string | null, langue: Langue): SiegeDit {
  const t = dictionnaire(langue).fiche;
  const connu = categorie !== "non déterminé";
  return { texte: raison ?? t.zones[categorie], horsUE: estHorsUE(categorie), connu };
}

/**
 * The seat of a name that one company serves, or several: the countries of those that give the name its category (the
 * farthest decides), or the zone when the day's index names none of them.
 */
export function siegeDeMesure(
  mesure: { categorie: Categorie; raison: Raison | null; societes: readonly string[] },
  societes: IndexSocietes,
  langue: Langue,
): SiegeDit {
  const d = dictionnaire(langue);
  if (mesure.categorie === "non déterminé") {
    const raison = mesure.raison === null || mesure.raison === "exploitant-inconnu" ? null : mesure.raison;
    return {
      texte: raison === null ? d.fiche.inconnu : `${d.fiche.inconnu}, ${d.radiographie.raisonsCourtes[raison]}`,
      horsUE: false,
      connu: false,
    };
  }
  const siennes = mesure.societes.flatMap((cle) => {
    const s = societes.get(cle);
    return s !== undefined && s.categorie === mesure.categorie ? [siegeDeSociete(s, langue).texte] : [];
  });
  if (siennes.length === 0) return siegeDeZone(mesure.categorie, null, langue);
  return { texte: [...new Set(siennes)].join(", "), horsUE: estHorsUE(mesure.categorie), connu: true };
}
