import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Domaines } from "@/components/territoires/Domaines";
import { adressePropre, exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { adresseDepartement, adresseGroupement, adresseRegion, codeDeAdresse } from "@/lib/donnees/territoires";
import { fichierDepartementDuJour, indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre } from "@/lib/titre";

/** The group an address names, by its SIREN: the day's index gives the département whose file lists it. */
async function groupementDe(cle: string) {
  const siren = codeDeAdresse(cle, "groupement");
  if (siren === null) notFound();
  const territoires = await indexTerritoiresDuJour();
  const code = territoires.groupements.get(siren);
  const departement = code === undefined ? undefined : territoires.departements.get(code);
  if (departement === undefined) notFound();
  const groupement = (await fichierDepartementDuJour(departement.code)).groupements.find((g) => g.siren === siren);
  if (groupement === undefined) notFound();
  const region = departement.region === null ? undefined : territoires.regions.get(departement.region);
  return { siren, groupement, departement, region };
}

export async function metadonneesGroupement(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"cle">,
): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!adressePropre(chemin(langue, `/groupements/${cle}`), await searchParams).propre) return {};
  const { siren, groupement } = await groupementDe(cle);
  return {
    title: titreOnglet(t.ongletGroupement(groupement.nom), langue),
    description: t.descriptionPage(groupement.nom),
    alternates: alternatesDe(langue, adresseGroupement(siren, groupement.nom)),
    // As the communes' (D.7): out of the engines' indexes.
    robots: robotsDe(false),
    openGraph: partageDe(
      "accueil",
      d.meta.titre(titreOnglet(t.ongletGroupement(groupement.nom), langue)),
      t.descriptionPage(groupement.nom),
      langue,
    ),
  };
}

// A group of communes (D.2; address: spec EX-26, by its SIREN): its sites, each with the category of its retained
// seat. An address whose name is not the group's answers with a permanent redirect to the right one.
export async function PageGroupement({ langue, params, searchParams }: PropsPageA<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  await exigerAdressePropre(chemin(langue, `/groupements/${cle}`), searchParams);
  const { siren, groupement, departement, region } = await groupementDe(cle);
  const adresse = adresseGroupement(siren, groupement.nom);
  if (`/groupements/${cle}` !== adresse) permanentRedirect(chemin(langue, adresse));
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && groupement.domaines.length > 0 ? await domainesDeLEtat() : new Set<string>();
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
          { nom: groupement.nom, chemin: chemin(langue, adresse) },
        ]}
      />
      <p className="etiquette-capitales">{t.surtitres.groupement}</p>
      <h1 className={`titre-page titre-marque${classeDeTitre(t.titreGroupement(groupement.nom))}`}>
        <MarqueDeTitre />
        {t.titreGroupement(groupement.nom)}
      </h1>
      <section className="releve" aria-labelledby="groupement-sites">
        <h2 id="groupement-sites">{t.sites}</h2>
        <Domaines domaines={groupement.domaines} titre="groupement-sites" langue={langue} etat={deLEtat} />
      </section>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
