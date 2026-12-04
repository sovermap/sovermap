"use client";

import { useEffect, useId, useRef, useState } from "react";
import { enregistrer, lire } from "@/lib/etat-page";
import type { JourPublie } from "@/lib/donnees/historique";
import { NAVIGATEUR } from "@/lib/i18n/navigateur";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The time slider of the Atlas (D.2), active from two published days: the headline figure of the chosen day, its
 * probable and undetermined shares, and, on a day of new rules, the warning that its change is not a move (B.7 bis).
 * A plain range input: the keyboard's arrows move it, and the figure it shows is read aloud.
 */
export function CurseurTemps({ jours, langue }: { jours: readonly JourPublie[]; langue: Langue }) {
  const [i, setI] = useState(jours.length - 1);
  const id = useId();
  // The chosen day is kept for the next page (the other language, a page left and come back to): lib/etat-page.ts.
  const courant = useRef(i);
  useEffect(() => {
    courant.current = i;
  });
  useEffect(() => {
    const garde = lire("jour", (v) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < jours.length ? v : null));
    const id = window.setTimeout(() => {
      if (garde !== null) setI(garde);
    }, 0);
    const arreter = enregistrer("jour", () => courant.current);
    return () => {
      window.clearTimeout(id);
      arreter();
    };
  }, [jours.length]);
  const jour = jours[i];
  if (jours.length < 2 || jour === undefined) return null;
  const t = NAVIGATEUR[langue].atlas.temps;
  const { date, pourcent } = formats(langue);
  const pc = (n: number) => pourcent(n, 1);
  return (
    <div className="curseur-temps">
      <label htmlFor={id}>{t.libelle}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={jours.length - 1}
        step={1}
        value={i}
        onChange={(e) => setI(Number(e.target.value))}
        aria-valuetext={date(jour.date)}
      />
      <p aria-live="polite">
        {t.jour(
          date(jour.date),
          pc(jour.chiffreTitre.auMoinsPourcent),
          pc(jour.chiffreTitre.probablePourcent),
          pc(jour.chiffreTitre.nonDeterminePourcent),
          jour.chiffreTitre.mereNonTrouveePourcent > 0 ? pc(jour.chiffreTitre.mereNonTrouveePourcent) : null,
        )}
      </p>
      {/* The place of the note is reserved whatever the day (no jump of the page when the slider moves, F.12); the
          method's number is named only on the day it changed: the rules also move with the referentials and sources. */}
      <p className="releve-note curseur-regles" aria-hidden={jour.reglesChangees ? undefined : true}>
        {jour.reglesChangees
          ? jours[i - 1]?.methode !== jour.methode
            ? t.reglesChangees(jour.methode)
            : t.reglesChangeesAutres
          : null}
      </p>
    </div>
  );
}
