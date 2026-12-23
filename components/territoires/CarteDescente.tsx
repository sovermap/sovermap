import { type LigneDeListe, lignesDeCarte } from "@/lib/donnees/carte-territoires";
import type { IndexTerritoires } from "@/lib/donnees/territoires";
import type { PartsDuJour } from "@/lib/donnees/territoires-parts";
import type { Langue } from "@/lib/i18n/langue";
import { CarteDescenteClient } from "./CarteDescenteClient";

/**
 * The territories' map that descends: the map of France, each département in its own colour from the first
 * view, coloured by the share of its domains served outside the EU; the overseas départements as medallions in the frame.
 * It adds the zoom, the move and the descent (région, département, communes), which is a button of its own. The
 * same widget stands on the page of a région (opened on it) and on that of a département (opened on its communes), so that
 * the three pages share one logic. The page sends the day's figures and nothing else (lib/donnees/carte-territoires.ts):
 * the drawing, its frame and its words are in the site's code, and in the HTML that the server writes.
 */
export function CarteDescente({
  langue,
  index,
  parts,
  depart = { region: null, dep: null },
  communes,
  vide = false,
}: {
  langue: Langue;
  index: IndexTerritoires;
  /** The day's shares; null while the index does not carry them (the map is then plain, with the counts). */
  parts: PartsDuJour | null;
  /** What is chosen when the page opens: nothing (France), a région, or a département (and its région). */
  depart?: { region: string | null; dep: string | null };
  /** On a département's page: its communes, which the panel lists without loading anything. */
  communes?: readonly LigneDeListe[];
  /** The page has no local directory yet: the legend would promise shares that depend on it, so it is left out. */
  vide?: boolean;
}) {
  return (
    <CarteDescenteClient
      langue={langue}
      lignes={lignesDeCarte(index, parts)}
      depart={depart}
      {...(communes === undefined ? {} : { communes })}
      {...(vide ? { vide } : {})}
    />
  );
}
