import { notFound } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { CellulePart } from "@/components/territoires/CellulePart";
import { Domaines } from "@/components/territoires/Domaines";
import { DernierChangement } from "@/components/texte/DernierChangement";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { Lien } from "@/components/texte/Lien";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { territoireALIndex } from "@/lib/a-l-index";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { ouvertureDuTerritoire } from "@/lib/donnees/ouvertures";
import { descriptionDuTerritoire } from "@/lib/donnees/phrases";
import { sitesServis } from "@/lib/donnees/sites-servis";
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
  const ouverture = ouvertureDuTerritoire(
    dansLeTerritoire("region", region, langue),
    region.repartition,
    langue,
    await premierDuTerritoire(region.premier),
  );
  // The index gives the names of the council's sites alone: their seats come from their records, or the names stand alone.
  const servis = await sitesServis(region.conseil);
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
      <TetePage
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") },
          { nom: region.nom, chemin: chemin(langue, adresse) },
        ]}
        nature={t.surtitres.region}
        titre={
          <TitrePage longue mesure={region.nom}>
            {t.titrePage(region.nom)}
          </TitrePage>
        }
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        {...(ouverture.phrases.length + ouverture.cases.length === 0 ? {} : { note: d.reponses.siegeRetenu })}
      >
        <DernierChangement duGroupe={(x) => siens.has(x)} societes={await societesDuJour()} langue={langue} />
      </TetePage>
      <section className="releve" aria-labelledby="region-carte">
        <h2 id="region-carte">{d.carteTerritoires.carte.section}</h2>
        <CarteDescente langue={langue} index={territoires} parts={parts} depart={{ region: code, dep: null }} />
      </section>
      <section className="releve" aria-labelledby="region-conseil">
        <h2 id="region-conseil">{t.conseilRegional}</h2>
        {region.conseil.length === 0 ? (
          <p>{t.aucun}</p>
        ) : servis !== null ? (
          <Domaines domaines={servis.sites} titre="region-conseil" langue={langue} etat={deLEtat} servis={servis} />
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
        <Fiche
          titre="region-departements"
          colonnes={`minmax(0,1fr) clamp(3rem,8vw,7rem)${parts === null ? "" : " clamp(5.5rem,12vw,9rem)"}`}
          entetes={[
            { nom: t.colonnes.departement },
            { nom: t.colonnes.domaines, sorte: "n" },
            ...(parts === null ? [] : [{ nom: d.carteTerritoires.carte.colonnePart, sorte: "n" as const }]),
          ]}
        >
          {departements.map((x) => (
            <tr key={x.code} role="row">
              <Nom>
                <Lien href={chemin(langue, adresseDepartement(x.code, x.nom))}>{x.nom}</Lien>
              </Nom>
              <Case sorte="n">{nombre(x.domaines)}</Case>
              {parts === null ? null : <CellulePart r={parts.departements.get(x.code)} langue={langue} />}
            </tr>
          ))}
        </Fiche>
      </section>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
