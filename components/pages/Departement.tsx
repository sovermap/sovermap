import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { Domaines } from "@/components/territoires/Domaines";
import { TableDeTerritoires } from "@/components/territoires/TableDeTerritoires";
import { dansLeFondDeCarte, type LigneDeListe } from "@/lib/donnees/carte-territoires";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { adresseDepartement, adresseRegion, codeDeAdresse } from "@/lib/donnees/territoires";
import { fichierDepartementDuJour, indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageStatique, PropsRouteStatique } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

export async function metadonneesDepartement(langue: Langue, { params }: PropsRouteStatique<"cle">): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  const code = codeDeAdresse(cle, "departement");
  const departement = code === null ? undefined : (await indexTerritoiresDuJour()).departements.get(code);
  // A page that answers 404 never carries an index rule beside the one Next writes (« noindex »).
  if (code === null || departement === undefined) return { robots: robotsDe(false) };
  return {
    title: titreOnglet(t.ongletDepartement(departement.nom), langue),
    description: t.descriptionDepartement(departement.nom),
    alternates: alternatesDe(langue, adresseDepartement(code, departement.nom)),
    robots: robotsDe(true),
    openGraph: partageDe(
      "accueil",
      d.meta.titre(titreOnglet(t.ongletDepartement(departement.nom), langue)),
      t.descriptionDepartement(departement.nom),
      langue,
    ),
  };
}

// A département (D.2; address: spec EX-26): where it lies in its région, its council's sites, then its communes and
// its groups of communes in the order of their names, each with its sites. The build prepares the right address of each
// département only (generateStaticParams, dynamicParams = false): any other name answers « not found » before this page
// runs.
export async function PageDepartement({ langue, params }: PropsPageStatique<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  const code = codeDeAdresse(cle, "departement");
  if (code === null) notFound();
  const territoires = await indexTerritoiresDuJour();
  const departement = territoires.departements.get(code);
  if (departement === undefined) notFound();
  const adresse = adresseDepartement(code, departement.nom);
  const fichier = await fichierDepartementDuJour(code);
  const region = departement.region === null ? undefined : territoires.regions.get(departement.region);
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && fichier.conseil.length > 0 ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  // The map is the territories' one, framed on the département (and its région chosen); an overseas collectivity is
  // drawn only when the base map has it (the lists stay the page's text). Such a collectivity is named as one, never
  // « département ».
  const collectivite = departement.region === null;
  const surLaCarte = dansLeFondDeCarte(code);
  const parts = partsDe(territoires);
  const lignes = (xs: readonly { nom: string; domaines: readonly unknown[] }[], code: (x: never) => string | null) =>
    [...xs]
      .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
      .map((x): LigneDeListe => [code(x as never), x.nom, x.domaines.length]);
  const communes = lignes(fichier.communes, (c: { code: string }) => c.code);
  const groupements = lignes(fichier.groupements, (g: { siren: string | null }) => g.siren);
  return (
    <Coque langue={langue} traduction={adresse} large>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") },
          ...(region === undefined
            ? []
            : [{ nom: region.nom, chemin: chemin(langue, adresseRegion(region.code, region.nom)) }]),
          { nom: departement.nom, chemin: chemin(langue, adresse) },
        ]}
      />
      <p className="etiquette-capitales">{collectivite ? t.surtitres.collectivite : t.surtitres.departement}</p>
      <TitrePage mesure={t.titrePage(departement.nom)}>{t.titrePage(departement.nom)}</TitrePage>
      {surLaCarte ? (
        <section className="releve" aria-labelledby="departement-carte">
          <h2 id="departement-carte">{d.carteTerritoires.carte.section}</h2>
          <CarteDescente
            langue={langue}
            index={territoires}
            parts={parts}
            depart={{ region: departement.region, dep: code }}
            communes={communes}
          />
        </section>
      ) : null}
      <section className="releve" aria-labelledby="departement-conseil">
        <h2 id="departement-conseil">{collectivite ? t.conseilCollectivite : t.conseilDepartemental}</h2>
        <Domaines domaines={fichier.conseil} titre="departement-conseil" langue={langue} etat={deLEtat} />
      </section>
      <section className="releve" aria-labelledby="departement-communes">
        <h2 id="departement-communes">{t.communes}</h2>
        {fichier.communes.length === 0 ? (
          <p>{t.aucun}</p>
        ) : (
          <TableDeTerritoires
            langue={langue}
            titre="departement-communes"
            colonnes={[t.colonnes.commune, t.colonnes.domaines]}
            genre="commune"
            lignes={communes}
          />
        )}
      </section>
      <section className="releve" aria-labelledby="departement-groupements">
        <h2 id="departement-groupements">{t.groupements}</h2>
        {fichier.groupements.length === 0 ? (
          <p>{t.aucun}</p>
        ) : (
          <TableDeTerritoires
            langue={langue}
            titre="departement-groupements"
            colonnes={[t.colonnes.groupement, t.colonnes.domaines]}
            genre="groupement"
            lignes={groupements}
          />
        )}
        {/* A group without a SIREN has no page: its name is not a link, and the note says why. */}
        {fichier.groupements.some((g) => g.siren === null) ? <p className="releve-note">{t.sansSiren}</p> : null}
      </section>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
