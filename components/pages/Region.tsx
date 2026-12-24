import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { CellulePart } from "@/components/territoires/CellulePart";
import { DernierChangement } from "@/components/texte/DernierChangement";
import { Lien } from "@/components/texte/Lien";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { territoireALIndex } from "@/lib/a-l-index";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { descriptionDuTerritoire, phrasesDuTerritoire } from "@/lib/donnees/phrases";
import { adresseDepartement, adresseRegion, codeDeAdresse } from "@/lib/donnees/territoires";
import {
  domainesDuTerritoire,
  indexTerritoiresDuJour,
  premierDuTerritoire,
  societesDuJour,
} from "@/lib/donnees/territoires-lecture";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin } from "@/lib/i18n/langue";
import { dansLeTerritoire } from "@/lib/i18n/lieux";
import { lienRadiographie } from "@/lib/liens";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageStatique } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

// A région (D.2; address: spec EX-26): its map with its départements, its council's sites, and its départements in the
// order of their names, each with its number of domains. The build prepares the right address of each région only
// (generateStaticParams, dynamicParams = false): any other name answers « not found » before this page runs.
export async function PageRegion({ langue, params }: PropsPageStatique<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { nombre } = formats(langue);
  const { cle } = await params;
  const code = codeDeAdresse(cle, "region");
  if (code === null) notFound();
  const territoires = await indexTerritoiresDuJour();
  const region = territoires.regions.get(code);
  if (region === undefined) notFound();
  const adresse = adresseRegion(code, region.nom);
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && region.conseil.length > 0 ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  const parts = partsDe(territoires);
  const departements = [...territoires.departements.values()]
    .filter((x) => x.region === code)
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const phrases = phrasesDuTerritoire(
    dansLeTerritoire("region", region, langue),
    region.repartition,
    langue,
    await premierDuTerritoire(region.premier),
  );
  const siens = new Set([...region.conseil, ...(await domainesDuTerritoire(departements.map((x) => x.code)))]);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreOnglet(t.ongletTerritoire(region.nom)),
        description: descriptionDuTerritoire(region.nom, region.repartition, langue),
        adresse,
        horsIndex: !territoireALIndex(langue),
        seule: true,
      }}
      traduction={adresse}
      large
    >
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") },
          { nom: region.nom, chemin: chemin(langue, adresse) },
        ]}
      />
      <p className="etiquette-capitales">{t.surtitres.region}</p>
      <TitrePage mesure={t.titrePage(region.nom)}>{t.titrePage(region.nom)}</TitrePage>
      {phrases.length === 0 ? null : (
        <>
          <p className="chapo">
            <Texte texte={phrases.join(" ")} />
          </p>
          <p className="releve-note">{d.reponses.siegeRetenu}</p>
        </>
      )}
      <DernierChangement duGroupe={(x) => siens.has(x)} societes={await societesDuJour()} langue={langue} />
      <section className="releve" aria-labelledby="region-carte">
        <h2 id="region-carte">{d.carteTerritoires.carte.section}</h2>
        <CarteDescente langue={langue} index={territoires} parts={parts} depart={{ region: code, dep: null }} />
      </section>
      <section className="releve" aria-labelledby="region-conseil">
        <h2 id="region-conseil">{t.conseilRegional}</h2>
        {region.conseil.length === 0 ? (
          <p>{t.aucun}</p>
        ) : (
          <ul>
            {region.conseil.map((x) => (
              <li key={x}>
                <LienDuSite lien={lienRadiographie(langue, x, deLEtat)}>
                  <Valeur texte={x} />
                </LienDuSite>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="releve" aria-labelledby="region-departements">
        <h2 id="region-departements">{t.departements}</h2>
        {/* A région of one département (overseas): the map gives the région, which counts its own council's sites too. */}
        {departements.length === 1 && region.conseil.length > 0 ? (
          <p className="releve-note">{t.regionUnique}</p>
        ) : null}
        <table className="releve-table liste-releve" aria-labelledby="region-departements">
          <thead>
            <tr>
              <th scope="col">{t.colonnes.departement}</th>
              <th scope="col" className="nombre">
                {t.colonnes.domaines}
              </th>
              {parts === null ? null : (
                <th scope="col" className="nombre colonne-part">
                  {d.carteTerritoires.carte.colonnePart}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {departements.map((x) => (
              <tr key={x.code}>
                <th scope="row">
                  <Lien href={chemin(langue, adresseDepartement(x.code, x.nom))}>{x.nom}</Lien>
                </th>
                <td className="nombre">{nombre(x.domaines)}</td>
                {parts === null ? null : <CellulePart r={parts.departements.get(x.code)} langue={langue} />}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
