import fond from "@/lib/carte/fond-de-carte.json";
import { HAUTEUR_CARTE, LARGEUR_CARTE, territoiresCarte } from "@/lib/donnees/carte-territoires";
import type { IndexTerritoires } from "@/lib/donnees/territoires";
import type { PartsDuJour } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";
import { CarteDescenteClient, type CommuneDeListe } from "./CarteDescenteClient";
import { cadrer, type Plan, zoomDe } from "./vue-carte";

const PLAN: Plan = { l: LARGEUR_CARTE, h: HAUTEUR_CARTE };

/**
 * The territories' map that descends (chantier 4, choice of 04/12/2026): the map of France, drawn by the server from the IGN's
 * outlines (the base map, never changed), coloured by the share of each territory's domains served outside the EU;
 * the browser adds the zoom, the move and the descent (région, département, communes). The same widget stands on the
 * page of a région (framed on it) and on that of a département, so that the three pages share one logic.
 */
export function CarteDescente({
  langue,
  index,
  parts,
  depart = { region: null, dep: null },
  communes,
}: {
  langue: Langue;
  index: IndexTerritoires;
  /** The day's shares; null while the index does not carry them (the map is then plain, with the counts). */
  parts: PartsDuJour | null;
  /** What is chosen when the page opens: nothing (France), a région, or a département (and its région). */
  depart?: { region: string | null; dep: string | null };
  /** On a département's page: its communes, which the panel lists without loading anything. */
  communes?: readonly CommuneDeListe[];
}) {
  const t = dictionnaire(langue).carteTerritoires.carte;
  const { regions, departements } = territoiresCarte(index, parts);
  const parCode = new Map(departements.map((d) => [d.code, d]));
  const boiteDepart =
    depart.dep === null ? regions.find((r) => r.code === depart.region)?.boite : parCode.get(depart.dep)?.boite;
  const vue =
    boiteDepart === undefined ? { x: 0, y: 0, w: PLAN.l } : cadrer(boiteDepart, PLAN, depart.dep === null ? 0.1 : 0.45);
  // An overseas région chosen: its shapes are the only ones drawn while the map is zoomed on it (globals.css, « carte-terr »).
  const outre =
    depart.region !== null && departements.some((d) => d.region === depart.region && d.code.length === 3);
  const viewBox = `${vue.x.toFixed(1)} ${vue.y.toFixed(1)} ${vue.w.toFixed(1)} ${((vue.w * PLAN.h) / PLAN.l).toFixed(1)}`;
  return (
    <CarteDescenteClient
      langue={langue}
      regions={regions}
      departements={departements}
      plan={PLAN}
      depart={depart}
      communesDuDepart={communes}
    >
      <svg
        className="carte-terr"
        viewBox={viewBox}
        role="img"
        aria-label={t.titre}
        preserveAspectRatio="xMidYMid meet"
        data-niveau={depart.region === null ? "region" : "departement"}
        data-outre={outre ? "oui" : "non"}
      >
        <defs>
          {/* The hatching keeps its spacing on screen: written by the server too, so that it never changes after the
              first paint (chantier 7, E.2). */}
          <pattern id="hachure-terr" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform={`rotate(45) scale(${(1 / zoomDe(vue, PLAN)).toFixed(4)})`}>
            <rect width="12" height="12" className="hachure-fond" />
            <line x1="0" y1="0" x2="0" y2="12" className="hachure-trait" />
          </pattern>
        </defs>
        {fond.encarts.map((e) => {
          const region = fond.departements.find((d) => d.code === e.code)?.region;
          return (
            <rect
              key={e.code}
              className="carte-encart"
              x={e.x}
              y={e.y}
              width={e.largeur}
              height={e.hauteur}
              data-encart={parCode.has(e.code) ? e.code : undefined}
              data-reg={region}
              data-focus={depart.region === null || depart.region === region ? "oui" : "non"}
            />
          );
        })}
        {fond.departements.map((d) => {
          const dep = parCode.get(d.code);
          const reg = regions.find((r) => r.code === d.region);
          return (
            <path
              key={d.code}
              id={`t-${d.code}`}
              d={d.d}
              fillRule="evenodd"
              className="carte-terr-forme"
              data-dep={d.code}
              data-reg={d.region}
              data-cr={reg?.classe ?? "peu"}
              data-cd={dep?.classe ?? "peu"}
              data-focus={depart.region === null || depart.region === d.region ? "oui" : "non"}
            />
          );
        })}
        <path className="carte-regions" d={fond.frontieresRegions} />
        <g className="carte-contour" />
        <g className="carte-choix" />
      </svg>
    </CarteDescenteClient>
  );
}
