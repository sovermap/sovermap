import Link from "next/link";
import fond from "@/lib/carte/fond-de-carte.json";
import silhouette from "@/lib/carte/silhouette-metropole.json";
import { dansLeFondDeCarte, estOutreMer, PLAN_METROPOLE, territoiresCarte } from "@/lib/donnees/carte-territoires";
import { adresseDepartement, type IndexTerritoires } from "@/lib/donnees/territoires";
import type { PartsDuJour } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { CarteDescenteClient, type CommuneDeListe, type HorsCarte } from "./CarteDescenteClient";
import { CommentLire } from "./CommentLire";
import { Legende } from "./Legende";
import { boiteSurLePlan, cadrer, type Plan, planEntier, zoomDe } from "./vue-carte";

/** The plane of the map: the metropole alone (the overseas départements are medallions, drawn apart, over the frame). */
const PLAN: Plan = PLAN_METROPOLE;

/**
 * The territories' map that descends (chantier 4, choice of 04/12/2026; reworked in chantier 8, F): the map of France, drawn
 * by the server from the IGN's outlines (the base map, never changed), each département in its own colour from the first
 * view, coloured by the share of its domains served outside the EU; the overseas départements as medallions in the frame.
 * The browser adds the zoom, the move and the descent (région, département, communes), which is a button of its own. The
 * same widget stands on the page of a région (opened on it) and on that of a département (opened on its communes), so that
 * the three pages share one logic. The frame holds everything about the map: its legend, « How to read this map » and the
 * credit of the base map above it, its commands under it (nothing is left under the frame).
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
  communes?: readonly CommuneDeListe[];
  /** The page has no local directory yet: the legend would promise shares that depend on it, so it is left out. */
  vide?: boolean;
}) {
  const d = dictionnaire(langue);
  const t = d.carteTerritoires.carte;
  const { regions, departements } = territoiresCarte(index, parts);
  const parCode = new Map(departements.map((x) => [x.code, x]));
  const boiteDepart =
    depart.dep === null ? regions.find((r) => r.code === depart.region)?.boite : parCode.get(depart.dep)?.boite;
  const vue =
    boiteDepart === undefined || !boiteSurLePlan(boiteDepart, PLAN)
      ? planEntier(PLAN)
      : cadrer(boiteDepart, PLAN, depart.dep === null ? 0.1 : 0.45);
  const viewBox = `${vue.x.toFixed(1)} ${vue.y.toFixed(1)} ${vue.w.toFixed(1)} ${((vue.w * PLAN.h) / PLAN.l).toFixed(1)}`;
  const horsCarte: HorsCarte[] = [...index.departements.values()]
    .filter((x) => x.region === null && !dansLeFondDeCarte(x.code))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((x) => ({ code: x.code, nom: x.nom, adresse: adresseDepartement(x.code, x.nom), domaines: x.domaines }));
  // The large view of an overseas territory: the box of its inset, with a margin, in the shape of the map's own box.
  const largeurGrand = Math.max(...fond.encarts.map((e) => Math.max(e.largeur, (e.hauteur * PLAN.l) / PLAN.h))) * 1.12;
  const hauteurGrand = (largeurGrand * PLAN.h) / PLAN.l;
  const attributs = (code: string, region: string) => {
    const dep = parCode.get(code);
    const reg = regions.find((r) => r.code === region);
    return {
      id: `t-${code}`,
      fillRule: "evenodd" as const,
      className: "carte-terr-forme",
      "data-dep": code,
      "data-reg": region,
      "data-cr": reg?.classe ?? "peu",
      "data-cd": dep?.classe ?? "peu",
    };
  };
  /**
   * The outline of the territories chosen when the page opens, drawn by the server as the browser draws it afterwards
   * (CarteDescenteClient.tsx, `tracer`): each shape twice, a wide stroke then its own colour on top. The page of a région
   * or of a département arrives with its outline: nothing is added to the picture once it shows.
   */
  const traces = (codes: readonly string[]) => {
    const formes = codes.flatMap((code) => {
      const x = fond.departements.find((y) => y.code === code);
      return x === undefined ? [] : [x];
    });
    return [
      ...formes.map((x) => <path key={`trait-${x.code}`} d={x.d} fillRule="evenodd" className="carte-trait" />),
      ...formes.map((x) => (
        <path
          key={`dessus-${x.code}`}
          d={x.d}
          fillRule="evenodd"
          className="carte-terr-forme carte-dessus"
          data-cd={parCode.get(x.code)?.classe ?? "peu"}
        />
      )),
    ];
  };
  // The overseas régions are the ones of the large pictures: the map of France is shown unless the page opens on one of them.
  const metropoleChoisie = !fond.encarts.some(
    (e) => depart.region !== null && fond.departements.find((y) => y.code === e.code)?.region === depart.region,
  );
  const departsDeLaRegion = fond.departements
    .filter((x) => depart.region !== null && !estOutreMer(x.code) && x.region === depart.region)
    .map((x) => x.code);
  const entete = (
    <div className="carte-entete">
      <div className="carte-entete-ligne">
        {vide ? null : <Legende langue={langue} sansPart={parts === null} />}
        {vide ? null : <CommentLire langue={langue} sansPart={parts === null} />}
      </div>
      <p className="carte-credit">{d.territoires.fond}</p>
    </div>
  );
  return (
    <CarteDescenteClient
      langue={langue}
      regions={regions}
      departements={departements}
      plan={PLAN}
      depart={depart}
      communesDuDepart={communes}
      horsCarte={horsCarte}
      titreHorsCarte={d.territoires.outreMer}
      entete={entete}
    >
      <div className="carte-vues">
        <svg
          className="carte-terr"
          viewBox={viewBox}
          role="img"
          aria-label={t.titre}
          preserveAspectRatio="xMidYMid meet"
          data-choix={depart.dep !== null ? "dep" : depart.region !== null ? "region" : "rien"}
        >
          <defs>
            {/* The hatching keeps its spacing on screen: written by the server too, so that it never changes after the
                first paint (chantier 7, E.2). */}
            <pattern
              id="hachure-terr"
              patternUnits="userSpaceOnUse"
              width="12"
              height="12"
              patternTransform={`rotate(45) scale(${(1 / zoomDe(vue, PLAN)).toFixed(4)})`}
            >
              <rect width="12" height="12" className="hachure-fond" />
              <line x1="0" y1="0" x2="0" y2="12" className="hachure-trait" />
            </pattern>
          </defs>
          {fond.departements
            .filter((x) => !estOutreMer(x.code))
            .map((x) => (
              <path key={x.code} d={x.d} {...attributs(x.code, x.region)} />
            ))}
          {/* The outlines of what is chosen and pointed at, drawn over the shapes (components/territoires/CarteDescenteClient.tsx),
              then the régions' borders over them: a border is never hidden by an outline. */}
          <g className="carte-choix-region">{traces(departsDeLaRegion)}</g>
          <g className="carte-choix-dep">
            {depart.dep === null || estOutreMer(depart.dep) ? null : traces([depart.dep])}
          </g>
          <g className="carte-survol" />
          <path className="carte-regions" d={fond.frontieresRegions} />
        </svg>
        {/* An overseas territory that is chosen is shown here, large, in the place of the map of France (same box, so nothing
            moves): one picture per territory, the one that is chosen visible. */}
        {fond.encarts.map((e, i) => {
          const x = fond.departements.find((y) => y.code === e.code);
          if (x === undefined) return null;
          const [cx, cy] = [e.x + e.largeur / 2, e.y + e.hauteur / 2];
          return (
            <svg
              key={e.code}
              className="carte-outre"
              viewBox={`${(cx - largeurGrand / 2).toFixed(1)} ${(cy - hauteurGrand / 2).toFixed(1)} ${largeurGrand.toFixed(1)} ${hauteurGrand.toFixed(1)}`}
              preserveAspectRatio="xMidYMid meet"
              aria-hidden="true"
              focusable="false"
              data-grand={e.code}
              data-sel={depart.dep === e.code || (depart.dep === null && depart.region === x.region) ? "oui" : "non"}
            >
              {i === 0 ? (
                <defs>
                  <pattern
                    id="hachure-terr-grand"
                    patternUnits="userSpaceOnUse"
                    width="12"
                    height="12"
                    patternTransform={`rotate(45) scale(${(largeurGrand / PLAN.l).toFixed(4)})`}
                  >
                    <rect width="12" height="12" className="hachure-fond" />
                    <line x1="0" y1="0" x2="0" y2="12" className="hachure-trait" />
                  </pattern>
                </defs>
              ) : null}
              <path
                d={x.d}
                fillRule="evenodd"
                className="carte-terr-forme"
                data-cd={parCode.get(e.code)?.classe ?? "peu"}
              />
            </svg>
          );
        })}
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
            viewBox={`${silhouette.x} ${silhouette.y} ${silhouette.largeur} ${silhouette.hauteur}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            focusable="false"
          >
            <path d={silhouette.d} fillRule="evenodd" className="carte-silhouette" />
          </svg>
          <span className="carte-medaillon-nom">{t.metropole}</span>
        </button>
        {fond.encarts.map((e, i) => {
          const x = fond.departements.find((y) => y.code === e.code);
          if (x === undefined) return null;
          // Chosen when the page opens, as the browser marks it afterwards: the medallions of the chosen région.
          const choisi = depart.region !== null && x.region === depart.region;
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
                viewBox={`${e.x} ${e.y} ${e.largeur} ${e.hauteur}`}
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
                focusable="false"
              >
                {i === 0 ? (
                  <defs>
                    <pattern
                      id="hachure-terr-medaillon"
                      patternUnits="userSpaceOnUse"
                      width="40"
                      height="40"
                      patternTransform="rotate(45)"
                    >
                      <rect width="40" height="40" className="hachure-fond" />
                      <line x1="0" y1="0" x2="0" y2="40" className="hachure-trait" />
                    </pattern>
                  </defs>
                ) : null}
                <path d={x.d} {...attributs(e.code, x.region)} />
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
              <Link href={chemin(langue, x.adresse)} prefetch={false}>
                {x.nom}
              </Link>
            </li>
          ))}
        </ul>
      </noscript>
    </CarteDescenteClient>
  );
}
