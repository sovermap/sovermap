import { notFound, permanentRedirect } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { ouvertureDeLaCommune } from "@/lib/donnees/ouvertures";
import { sitesServis } from "@/lib/donnees/sites-servis";
import { Domaines } from "@/components/territoires/Domaines";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { adresseDepartement, adresseGroupement, adresseRegion, codeDeAdresse } from "@/lib/donnees/territoires";
import { fichierDepartementDuJour, indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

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

// A group of communes (D.2; address: spec EX-26, by its SIREN): its sites, each with its operators and its
// retained seat. An address whose name is not the group's answers with a permanent redirect to the right one.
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
  const servis = await sitesServis(groupement.domaines.map((x) => x.domaine));
  const ouverture = ouvertureDeLaCommune(groupement.domaines, servis, langue);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreOnglet(t.ongletGroupement(groupement.nom)),
        description: t.descriptionPage(groupement.nom),
        adresse,
        // As the communes' (D.7): out of the engines' indexes.
        horsIndex: true,
      }}
      large
    >
      <TetePage
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.territoires, chemin: chemin(langue, "/territoires") },
          ...(region === undefined
            ? []
            : [{ nom: region.nom, chemin: chemin(langue, adresseRegion(region.code, region.nom)) }]),
          { nom: departement.nom, chemin: chemin(langue, adresseDepartement(departement.code, departement.nom)) },
          { nom: groupement.nom, chemin: chemin(langue, adresse) },
        ]}
        nature={t.surtitres.groupement}
        titre={
          <TitrePage longue mesure={groupement.nom}>
            {t.titreGroupement(groupement.nom)}
          </TitrePage>
        }
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        {...(ouverture.cases.length === 0 ? {} : { note: d.reponses.siegeRetenu })}
      />
      <section className="releve" aria-labelledby="groupement-sites">
        <h2 id="groupement-sites">{t.sites}</h2>
        <Domaines
          domaines={groupement.domaines}
          titre="groupement-sites"
          langue={langue}
          etat={deLEtat}
          servis={servis}
        />
      </section>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
