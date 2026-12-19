import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Domaines } from "@/components/territoires/Domaines";
import { adressePropre, exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import {
  adresseCommune,
  adresseDepartement,
  adresseRegion,
  codeDeAdresse,
  departementDeCommune,
  repartitionDesSites,
} from "@/lib/donnees/territoires";
import { fichierDepartementDuJour, indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import Link from "next/link";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre } from "@/lib/titre";

/** The commune an address names, from its département's file; « not found » when the day's indexes do not list it. */
async function communeDe(cle: string) {
  const code = codeDeAdresse(cle, "commune");
  if (code === null) notFound();
  const territoires = await indexTerritoiresDuJour();
  const departement = territoires.departements.get(departementDeCommune(code));
  if (departement === undefined) notFound();
  const commune = (await fichierDepartementDuJour(departement.code)).communes.find((c) => c.code === code);
  if (commune === undefined) notFound();
  const region = departement.region === null ? undefined : territoires.regions.get(departement.region);
  return { commune, departement, region };
}

export async function metadonneesCommune(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"cle">,
): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!adressePropre(chemin(langue, `/communes/${cle}`), await searchParams).propre) return {};
  const { commune } = await communeDe(cle);
  return {
    title: titreOnglet(t.ongletCommune(commune.nom), langue),
    description: t.descriptionPage(commune.nom),
    alternates: alternatesDe(langue, adresseCommune(commune.code, commune.nom)),
    // The pages of communes stay out of the engines' indexes (D.7: tens of thousands of pages of one model).
    robots: robotsDe(false),
    openGraph: partageDe(
      "accueil",
      d.meta.titre(titreOnglet(t.ongletCommune(commune.nom), langue)),
      t.descriptionPage(commune.nom),
      langue,
    ),
  };
}

// A commune (D.2; address: spec EX-26): the sites of its town hall, each with the category of its retained seat. An
// address whose name is not the commune's answers with a permanent redirect to the right one.
export async function PageCommune({ langue, params, searchParams }: PropsPageA<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { nombre } = formats(langue);
  const { cle } = await params;
  await exigerAdressePropre(chemin(langue, `/communes/${cle}`), searchParams);
  const { commune, departement, region } = await communeDe(cle);
  const adresse = adresseCommune(commune.code, commune.nom);
  if (`/communes/${cle}` !== adresse) permanentRedirect(chemin(langue, adresse));
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && commune.domaines.length > 0 ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  return (
    <Coque langue={langue} traduction={adresse} large>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") },
          ...(region === undefined
            ? []
            : [{ nom: region.nom, chemin: chemin(langue, adresseRegion(region.code, region.nom)) }]),
          { nom: departement.nom, chemin: chemin(langue, adresseDepartement(departement.code, departement.nom)) },
          { nom: commune.nom, chemin: chemin(langue, adresse) },
        ]}
      />
      <p className="etiquette-capitales">{t.surtitres.commune}</p>
      <h1 className={`titre-page titre-marque${classeDeTitre(t.titreCommune(commune.nom))}`}>
        <MarqueDeTitre />
        {t.titreCommune(commune.nom)}
      </h1>
      {/* What the page holds, in one sentence before the table: how many sites, and how their retained seats divide. */}
      {commune.domaines.length > 0 ? (
        <p className="chapo">
          {t.resume.phrase(
            t.resume.sites(commune.domaines.length, nombre(commune.domaines.length)),
            repartitionDesSites(commune.domaines)
              .map(([part, n]) => t.resume.parts[part](nombre(n)))
              .join(", "),
          )}
        </p>
      ) : null}
      <section className="releve" aria-labelledby="commune-sites">
        <h2 id="commune-sites">{t.sites}</h2>
        <Domaines domaines={commune.domaines} titre="commune-sites" langue={langue} etat={deLEtat} />
      </section>
      <nav className="releve" aria-labelledby="commune-liens">
        <h2 id="commune-liens">{t.liens.titre}</h2>
        <ul className="liste-societes">
          <li>
            <Link href={chemin(langue, adresseDepartement(departement.code, departement.nom))} prefetch={false}>
              {t.liens.departement(departement.nom)}
            </Link>
          </li>
          {region === undefined ? null : (
            <li>
              <Link href={chemin(langue, adresseRegion(region.code, region.nom))} prefetch={false}>
                {t.liens.region(region.nom)}
              </Link>
            </li>
          )}
          <li>
            <Link href={chemin(langue, "/territoires")} prefetch={false}>
              {t.liens.tous}
            </Link>
          </li>
        </ul>
      </nav>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
