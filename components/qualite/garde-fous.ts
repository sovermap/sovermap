// The guards of the day's collection that a reader needs, with their limits (methode § 7, plan § 6): the failures and the
// freshness. A value not published gives null, and no verdict. The pace towards the servers is published in the data, never
// on the page.
import { type Fraicheur, RETARD_HEURES } from "@/lib/donnees/fraicheur";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

export type GardeFou = {
  cle: "echecs" | "pannes" | "fraicheur";
  libelle: string;
  valeur: number | null;
  texte: string | null;
  limite: number;
  texteLimite: string;
  /** Within the limit; null when the value is not published. */
  tenu: boolean | null;
};

export function gardeFous(q: Qualite, f: Fraicheur, langue: Langue = "fr"): GardeFou[] {
  const { nombre, pourcent } = formats(langue);
  const g = dictionnaire(langue).qualite.gardeFous;
  const garde = (
    cle: GardeFou["cle"],
    libelle: string,
    valeur: number | null,
    ecrire: (v: number) => string,
    limite: number,
    inclus: boolean,
  ): GardeFou => ({
    cle,
    libelle,
    valeur,
    texte: valeur === null ? null : ecrire(valeur),
    limite,
    texteLimite: ecrire(limite),
    tenu: valeur === null ? null : inclus ? valeur <= limite : valeur < limite,
  });
  // In hours and minutes, counted up: « 36 h » beside « beyond its limit of 36 h » would contradict itself.
  const heures = (v: number) => {
    const minutes = Math.max(0, Math.ceil(v * 60 - 1e-6));
    return g.heures(nombre(Math.floor(minutes / 60)), String(minutes % 60).padStart(2, "0"));
  };
  return [
    garde("echecs", g.echecs, q.echecs.nonConfirmesPourcent, (v) => pourcent(v), 2, false),
    garde("pannes", g.pannes, q.echecs.pannesPourcent, (v) => pourcent(v), 8, false),
    garde("fraicheur", g.fraicheur, f.ageHeures, heures, RETARD_HEURES, true),
  ];
}
