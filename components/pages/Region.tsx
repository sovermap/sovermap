import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { CellulePart } from "@/components/territoires/CellulePart";
import { CommentLire } from "@/components/territoires/CommentLire";
import { Legende } from "@/components/territoires/Legende";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { adressePropre, exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { adresseDepartement, adresseRegion, codeDeAdresse } from "@/lib/donnees/territoires";
import { indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { lienRadiographie } from "@/lib/liens";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre } from "@/lib/titre";

export async function metadonneesRegion(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"cle">,
): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!adressePropre(chemin(langue, `/regions/${cle}`), await searchParams).propre) return {};
  const code = codeDeAdresse(cle, "region");
  const region = code === null ? undefined : (await indexTerritoiresDuJour()).regions.get(code);
  if (code === null || region === undefined) return {};
  return {
    title: titreOnglet(t.ongletRegion(region.nom), langue),
    description: t.descriptionPage(region.nom),
    alternates: alternatesDe(langue, adresseRegion(code, region.nom)),
    robots: robotsDe(true),
    openGraph: partageDe(
      "accueil",
      d.meta.titre(titreOnglet(t.ongletRegion(region.nom), langue)),
      t.descriptionPage(region.nom),
      langue,
    ),
  };
}

// A région (D.2; address: spec EX-26): its map with its départements, its council's sites, and its départements in the
// order of their names, each with its number of domains. An address whose name is not the région's answers with a
// permanent redirect to the right one.
export async function PageRegion({ langue, params, searchParams }: PropsPageA<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { nombre } = formats(langue);
  const { cle } = await params;
  const code = codeDeAdresse(cle, "region");
  if (code === null) notFound();
  await exigerAdressePropre(chemin(langue, `/regions/${cle}`), searchParams);
  const territoires = await indexTerritoiresDuJour();
  const region = territoires.regions.get(code);
  if (region === undefined) notFound();
  const adresse = adresseRegion(code, region.nom);
  if (`/regions/${cle}` !== adresse) permanentRedirect(chemin(langue, adresse));
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && region.conseil.length > 0 ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  const parts = partsDe(territoires);
  const departements = [...territoires.departements.values()]
    .filter((x) => x.region === code)
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  return (
    <Coque langue={langue} traduction={adresse} large>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") },
          { nom: region.nom, chemin: chemin(langue, adresse) },
        ]}
      />
      <p className="etiquette-capitales">{t.surtitres.region}</p>
      <h1 className={`titre-page titre-marque${classeDeTitre(t.titrePage(region.nom))}`}>
        <MarqueDeTitre />
        {t.titrePage(region.nom)}
      </h1>
      <section className="releve" aria-labelledby="region-carte">
        <h2 id="region-carte">{d.carteTerritoires.carte.section}</h2>
        <Legende langue={langue} sansPart={parts === null} />
        <figure className="releve" role="figure" aria-label={t.fond}>
          <CarteDescente langue={langue} index={territoires} parts={parts} depart={{ region: code, dep: null }} />
          <figcaption className="releve-note">{t.fond}</figcaption>
        </figure>
        <CommentLire langue={langue} sansPart={parts === null} />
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
        {departements.length === 1 && region.conseil.length > 0 ? <p className="releve-note">{t.regionUnique}</p> : null}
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
                  <Link href={chemin(langue, adresseDepartement(x.code, x.nom))} prefetch={false}>
                    {x.nom}
                  </Link>
                </th>
                <td className="nombre valeur">{nombre(x.domaines)}</td>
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
