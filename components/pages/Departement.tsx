import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { CommentLire } from "@/components/territoires/CommentLire";
import { Domaines } from "@/components/territoires/Domaines";
import { Legende } from "@/components/territoires/Legende";
import { adressePropre, exigerAdressePropre } from "@/lib/adresse-propre";
import { dansLeFondDeCarte } from "@/lib/donnees/carte-territoires";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import {
  adresseCommune,
  adresseDepartement,
  adresseGroupement,
  adresseRegion,
  codeDeAdresse,
} from "@/lib/donnees/territoires";
import { fichierDepartementDuJour, indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre } from "@/lib/titre";

export async function metadonneesDepartement(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"cle">,
): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!adressePropre(chemin(langue, `/departements/${cle}`), await searchParams).propre) return {};
  const code = codeDeAdresse(cle, "departement");
  const departement = code === null ? undefined : (await indexTerritoiresDuJour()).departements.get(code);
  if (code === null || departement === undefined) return {};
  return {
    title: titreOnglet(t.ongletDepartement(departement.nom), langue),
    description: t.descriptionPage(departement.nom),
    alternates: alternatesDe(langue, adresseDepartement(code, departement.nom)),
    robots: robotsDe(true),
    openGraph: partageDe(
      "accueil",
      d.meta.titre(titreOnglet(t.ongletDepartement(departement.nom), langue)),
      t.descriptionPage(departement.nom),
      langue,
    ),
  };
}

// A département (D.2; address: spec EX-26): where it lies in its région, its council's sites, then its communes and
// its groups of communes in the order of their names, each with its sites. An address whose name is not the
// département's answers with a permanent redirect to the right one.
export async function PageDepartement({ langue, params, searchParams }: PropsPageA<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { nombre } = formats(langue);
  const { cle } = await params;
  const code = codeDeAdresse(cle, "departement");
  if (code === null) notFound();
  await exigerAdressePropre(chemin(langue, `/departements/${cle}`), searchParams);
  const territoires = await indexTerritoiresDuJour();
  const departement = territoires.departements.get(code);
  if (departement === undefined) notFound();
  const adresse = adresseDepartement(code, departement.nom);
  if (`/departements/${cle}` !== adresse) permanentRedirect(chemin(langue, adresse));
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
  const parNom = <T extends { nom: string }>(a: T, b: T) => a.nom.localeCompare(b.nom, "fr");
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
      <h1 className={`titre-page titre-marque${classeDeTitre(t.titrePage(departement.nom))}`}>
        <MarqueDeTitre />
        {t.titrePage(departement.nom)}
      </h1>
      {surLaCarte ? (
        <section className="releve" aria-labelledby="departement-carte">
          <h2 id="departement-carte">{d.carteTerritoires.carte.section}</h2>
          <Legende langue={langue} sansPart={parts === null} />
          <figure className="releve" role="figure" aria-label={t.fond}>
            <CarteDescente
              langue={langue}
              index={territoires}
              parts={parts}
              depart={{ region: departement.region, dep: code }}
              communes={fichier.communes.map((c) => ({ code: c.code, nom: c.nom, n: c.domaines.length }))}
            />
            <figcaption className="releve-note">{t.fond}</figcaption>
          </figure>
          <CommentLire langue={langue} sansPart={parts === null} />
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
          <table className="releve-table liste-releve" aria-labelledby="departement-communes">
            <thead>
              <tr>
                <th scope="col">{t.colonnes.commune}</th>
                <th scope="col" className="nombre">
                  {t.colonnes.domaines}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...fichier.communes].sort(parNom).map((c) => (
                <tr key={c.code}>
                  <th scope="row">
                    <Link href={chemin(langue, adresseCommune(c.code, c.nom))} prefetch={false}>
                      {c.nom}
                    </Link>
                  </th>
                  <td className="nombre valeur">{nombre(c.domaines.length)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="releve" aria-labelledby="departement-groupements">
        <h2 id="departement-groupements">{t.groupements}</h2>
        {fichier.groupements.length === 0 ? (
          <p>{t.aucun}</p>
        ) : (
          <table className="releve-table liste-releve" aria-labelledby="departement-groupements">
            <thead>
              <tr>
                <th scope="col">{t.colonnes.groupement}</th>
                <th scope="col" className="nombre">
                  {t.colonnes.domaines}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...fichier.groupements].sort(parNom).map((g) => (
                <tr key={g.siren ?? g.nom}>
                  <th scope="row">
                    {g.siren === null ? (
                      g.nom
                    ) : (
                      <Link href={chemin(langue, adresseGroupement(g.siren, g.nom))} prefetch={false}>
                        {g.nom}
                      </Link>
                    )}
                  </th>
                  <td className="nombre valeur">{nombre(g.domaines.length)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {/* A group without a SIREN has no page: its name is not a link, and the note says why (the review of PR 22). */}
        {fichier.groupements.some((g) => g.siren === null) ? <p className="releve-note">{t.sansSiren}</p> : null}
      </section>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
