import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CarteDescente } from "@/components/territoires/CarteDescente";
import { CellulePart } from "@/components/territoires/CellulePart";
import { CommentLire } from "@/components/territoires/CommentLire";
import { Legende } from "@/components/territoires/Legende";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { adresseDepartement, adresseRegion, lireIndexTerritoires, territoiresVides } from "@/lib/donnees/territoires";
import { partsDe } from "@/lib/donnees/territoires-parts";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

export function metadonneesTerritoires(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  const titre = titreDePage("/territoires", d.territoires.titre, langue);
  return {
    title: titre,
    description: d.territoires.description,
    alternates: alternatesDe(langue, "/territoires"),
    openGraph: partageDe("accueil", d.meta.titre(titre), d.territoires.description, langue),
  };
}

// The names of the territories are French names, in French order in both languages.
const parNom = <T extends { nom: string }>(a: T, b: T) => a.nom.localeCompare(b.nom, "fr");

// The territories (D.2, decision C2-2): the map of France, then the régions and the overseas collectivities without a
// région, in the order of their names (a list, never a ranking), each with its number of domains. Behind a closed
// door, no data is read: « not found ».
export async function PageTerritoires({ langue, searchParams }: PropsPage) {
  if (!sitePublic()) notFound();
  await exigerAdressePropre(chemin(langue, "/territoires"), searchParams);
  await connection();
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { nombre } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/territoires.json") : etat;
  if (lu.statut === "absent") notFound();
  const index = lu.statut === "ok" ? lireIndexTerritoires(lu.donnees) : null;
  if (index === null || etat.statut !== "ok") indisponible();
  const regions = [...index.regions.values()].sort(parNom);
  const sansRegion = [...index.departements.values()].filter((x) => x.region === null).sort(parNom);
  // No office of the local directory yet: the page says why, and when it will come, rather than a list of zeros (E.1).
  const vide = territoiresVides(index);
  const parts = vide ? null : partsDe(index);
  return (
    <Coque langue={langue} traduction="/territoires" large>
      <FilAriane
        langue={langue}
        miettes={[{ nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") }]}
      />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      <section className="releve" aria-labelledby="territoires-carte">
        <h2 id="territoires-carte">{d.carteTerritoires.carte.section}</h2>
        {/* Without the local directory (« vide »), the page below says what is awaited: the legend would promise shares that depend on it. */}
        {vide ? null : <Legende langue={langue} sansPart={parts === null} />}
        <figure className="releve" role="figure" aria-label={t.fond}>
          <CarteDescente langue={langue} index={index} parts={parts} />
          <figcaption className="releve-note">{t.fond}</figcaption>
        </figure>
        {vide ? null : <CommentLire langue={langue} sansPart={parts === null} />}
      </section>
      {vide ? (
        <p className="releve">{t.attenteAnnuaire}</p>
      ) : (
        <section className="releve" aria-labelledby="territoires-regions">
          <h2 id="territoires-regions">{t.regions}</h2>
          <table className="releve-table liste-releve" aria-labelledby="territoires-regions">
            <thead>
              <tr>
                <th scope="col">{t.colonnes.region}</th>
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
              {regions.map((r) => (
                <tr key={r.code}>
                  <th scope="row">
                    <Link href={chemin(langue, adresseRegion(r.code, r.nom))} prefetch={false}>
                      {r.nom}
                    </Link>
                  </th>
                  <td className="nombre valeur">{nombre(r.domaines)}</td>
                  {parts === null ? null : <CellulePart r={parts.regions.get(r.code)} langue={langue} />}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {sansRegion.length === 0 || vide ? null : (
        <section className="releve" aria-labelledby="territoires-outre-mer">
          <h2 id="territoires-outre-mer">{t.outreMer}</h2>
          <ul>
            {sansRegion.map((x) => (
              <li key={x.code}>
                <Link href={chemin(langue, adresseDepartement(x.code, x.nom))} prefetch={false}>
                  {x.nom}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
