"use client";

import { memo, use, useState, useSyncExternalStore } from "react";
import { Lien } from "@/components/texte/Lien";
import type contoursEcrits from "@/lib/carte/contours.json";
import {
  type BoiteCarte,
  CADRE_SILHOUETTE,
  CADRES,
  estOutreMer,
  type TerritoireCarte,
} from "@/lib/donnees/carte-territoires";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";
import { type Plan, type Vue, zoomDe } from "./vue-carte";

type Contours = typeof contoursEcrits;
let demande: Promise<Contours> | undefined;
/** The outlines (lib/carte/contours.json): a file of their own, asked for once; a failed request is forgotten. */
const chargerContours = () =>
  (demande ??= import("@/lib/carte/contours.json")
    .then((m) => m.default)
    .catch((erreur: unknown) => {
      demande = undefined;
      throw erreur;
    }));

const jamais = () => () => {};
/**
 * The outlines, or null while the browser takes over a page that the server wrote: they are in its HTML already, and
 * React leaves an attribute as it finds it there. So a page that shows the map loads them once, with itself; only a map
 * that the browser draws alone (a click on a link of the site) asks for their file, and appears whole with it.
 */
function useContours(): Contours | null {
  const [dejaEcrite] = useState(
    useSyncExternalStore(
      jamais,
      () => false,
      () => typeof window === "object",
    ),
  );
  return dejaEcrite ? null : use(chargerContours());
}

/** A hatching: its lines, `cote` apart on the plane, turned and scaled. */
function Hachure({ id, cote, tour }: { id: string; cote: number; tour: string }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={cote} height={cote} patternTransform={tour}>
      <rect width={cote} height={cote} className="hachure-fond" />
      <line x1="0" y1="0" x2="0" y2={cote} className="hachure-trait" />
    </pattern>
  );
}

type Props = {
  langue: Langue;
  regions: readonly TerritoireCarte[];
  departements: readonly TerritoireCarte[];
  plan: Plan;
  /** The view that the page opens on. */
  vue: Vue;
  /** What is chosen when the page opens. */
  depart: { region: string | null; dep: string | null };
};

/**
 * The drawing of the map of the territories: the map of France from the IGN's outlines (the base map, never changed), each
 * département in its own colour from the first view, then the overseas ones, large, then the medallions. Drawn once:
 * what moves afterwards is written on it by CarteDescenteClient.tsx, which never draws it again.
 */
export const FondDeCarte = memo(function FondDeCarte({ langue, regions, departements, plan, vue, depart }: Props) {
  const t = CARTE_TERRITOIRES[langue].carte;
  const contours = useContours();
  const trace = (code: string) => (contours?.departements as Readonly<Record<string, string>> | undefined)?.[code];
  const parCode = new Map(departements.map((x) => [x.code, x]));
  const encarts = CADRES.filter((c) => estOutreMer(c.code));
  // The large view of an overseas territory: the box of its inset, with a margin, in the shape of the map's own box.
  const largeurGrand = Math.max(...encarts.map(({ boite: [, , l, h] }) => Math.max(l, (h * plan.l) / plan.h))) * 1.12;
  const hauteurGrand = (largeurGrand * plan.h) / plan.l;
  const grandCadre = ([x, y, l, h]: BoiteCarte) =>
    `${(x + l / 2 - largeurGrand / 2).toFixed(1)} ${(y + h / 2 - hauteurGrand / 2).toFixed(1)} ${largeurGrand.toFixed(1)} ${hauteurGrand.toFixed(1)}`;
  const forme = (code: string, region: string) => (
    <path
      key={code}
      d={trace(code)}
      suppressHydrationWarning
      id={`t-${code}`}
      fillRule="evenodd"
      className="carte-terr-forme"
      data-dep={code}
      data-reg={region}
      data-cr={regions.find((r) => r.code === region)?.classe ?? "peu"}
      data-cd={parCode.get(code)?.classe ?? "peu"}
    />
  );
  /**
   * The outline of the territories chosen when the page opens, drawn by the server as the browser draws it afterwards
   * (CarteDescenteClient.tsx, `tracer`): each shape twice, a wide stroke then its own colour on top. The page of a région
   * or of a département arrives with its outline: nothing is added to the picture once it shows.
   */
  const traces = (codes: readonly string[]) => [
    ...codes.map((code) => (
      <path key={`trait-${code}`} d={trace(code)} suppressHydrationWarning fillRule="evenodd" className="carte-trait" />
    )),
    ...codes.map((code) => (
      <path
        key={`dessus-${code}`}
        d={trace(code)}
        suppressHydrationWarning
        fillRule="evenodd"
        className="carte-terr-forme carte-dessus"
        data-cd={parCode.get(code)?.classe ?? "peu"}
      />
    )),
  ];
  // The overseas régions are the ones of the large pictures: the map of France is shown unless the page opens on one of them.
  const metropoleChoisie = !encarts.some((e) => depart.region !== null && e.region === depart.region);
  const departsDeLaRegion = CADRES.filter(
    (x) => depart.region !== null && !estOutreMer(x.code) && x.region === depart.region,
  ).map((x) => x.code);
  return (
    <>
      <div className="carte-vues">
        <svg
          className="carte-terr"
          viewBox={`${vue.x.toFixed(1)} ${vue.y.toFixed(1)} ${vue.w.toFixed(1)} ${((vue.w * plan.h) / plan.l).toFixed(1)}`}
          role="img"
          aria-label={t.titre}
          preserveAspectRatio="xMidYMid meet"
          data-choix={depart.dep !== null ? "dep" : depart.region !== null ? "region" : "rien"}
        >
          <defs>
            {/* The hatching keeps its spacing on screen: written by the server too, so that it never changes after the
                first paint. */}
            <Hachure id="hachure-terr" cote={12} tour={`rotate(45) scale(${(1 / zoomDe(vue, plan)).toFixed(4)})`} />
          </defs>
          {CADRES.filter((x) => !estOutreMer(x.code)).map((x) => forme(x.code, x.region))}
          {/* The outlines of what is chosen and pointed at, drawn over the shapes (CarteDescenteClient.tsx),
              then the régions' borders over them: a border is never hidden by an outline. */}
          <g className="carte-choix-region">{traces(departsDeLaRegion)}</g>
          <g className="carte-choix-dep">
            {depart.dep === null || estOutreMer(depart.dep) ? null : traces([depart.dep])}
          </g>
          <g className="carte-survol" />
          <path className="carte-regions" d={contours?.frontieres} suppressHydrationWarning />
        </svg>
        {/* An overseas territory that is chosen is shown here, large, in the place of the map of France (same box, so nothing
            moves): one picture per territory, the one that is chosen visible. */}
        {encarts.map((e, i) => (
          <svg
            key={e.code}
            className="carte-outre"
            viewBox={grandCadre(e.boite)}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            focusable="false"
            data-grand={e.code}
            data-sel={depart.dep === e.code || (depart.dep === null && depart.region === e.region) ? "oui" : "non"}
          >
            {i === 0 ? (
              <defs>
                <Hachure
                  id="hachure-terr-grand"
                  cote={12}
                  tour={`rotate(45) scale(${(largeurGrand / plan.l).toFixed(4)})`}
                />
              </defs>
            ) : null}
            <path
              d={trace(e.code)}
              suppressHydrationWarning
              fillRule="evenodd"
              className="carte-terr-forme"
              data-cd={parCode.get(e.code)?.classe ?? "peu"}
            />
          </svg>
        ))}
      </div>
      <div className="carte-medaillons" role="group" aria-label={t.medaillons}>
        {/* Metropolitan France comes first, in the same style: its outline, its name for a screen reader and at a touch. It is the
            chosen one while the map of France is the one shown, that is, unless the page opens on an overseas territory. */}
        <button
          type="button"
          className="carte-medaillon"
          data-medaillon="metropole"
          data-choisi={metropoleChoisie ? "oui" : undefined}
          aria-current={metropoleChoisie ? "true" : undefined}
        >
          <svg
            className="carte-medaillon-forme"
            viewBox={CADRE_SILHOUETTE.join(" ")}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            focusable="false"
          >
            <path d={contours?.silhouette} suppressHydrationWarning fillRule="evenodd" className="carte-silhouette" />
          </svg>
          <span className="carte-medaillon-nom">{t.metropole}</span>
        </button>
        {encarts.map((e, i) => {
          // Chosen when the page opens, as the browser marks it afterwards: the medallions of the chosen région.
          const choisi = depart.region !== null && e.region === depart.region;
          return (
            <button
              key={e.code}
              type="button"
              className="carte-medaillon"
              data-medaillon={e.code}
              data-choisi={choisi ? "oui" : undefined}
              aria-current={choisi ? "true" : undefined}
            >
              <svg
                className="carte-medaillon-forme"
                viewBox={e.boite.join(" ")}
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
                focusable="false"
              >
                {i === 0 ? (
                  <defs>
                    <Hachure id="hachure-terr-medaillon" cote={40} tour="rotate(45)" />
                  </defs>
                ) : null}
                {forme(e.code, e.region)}
              </svg>
              <span className="carte-medaillon-nom">{parCode.get(e.code)?.nom ?? e.code}</span>
            </button>
          );
        })}
      </div>
      {/* Without a script nothing is chosen on the map: the pages below it are one link away. */}
      <noscript>
        <ul className="carte-sans-script">
          {(depart.region === null
            ? regions
            : depart.dep === null
              ? departements.filter((x) => x.region === depart.region)
              : []
          ).map((x) => (
            <li key={x.code}>
              <Lien href={chemin(langue, x.adresse)}>{x.nom}</Lien>
            </li>
          ))}
        </ul>
      </noscript>
    </>
  );
});
