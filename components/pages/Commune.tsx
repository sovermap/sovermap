import { notFound, permanentRedirect } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { Domaines } from "@/components/territoires/Domaines";
import { Lien } from "@/components/texte/Lien";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { ouvertureDeLaCommune } from "@/lib/donnees/ouvertures";
import { sitesServis } from "@/lib/donnees/sites-servis";
import {
  adresseCommune,
  adresseDepartement,
  adresseRegion,
  codeDeAdresse,
  departementDeCommune,
} from "@/lib/donnees/territoires";
import { fichierDepartementDuJour, indexTerritoiresDuJour } from "@/lib/donnees/territoires-lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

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

// A commune (D.2; address: spec EX-26): the sites of its town hall, each with its operators and its retained seat. An
// address whose name is not the commune's answers with a permanent redirect to the right one.
export async function PageCommune({ langue, params, searchParams }: PropsPageA<"cle">) {
  const d = dictionnaire(langue);
  const t = d.territoires;
  const { cle } = await params;
  await exigerAdressePropre(chemin(langue, `/communes/${cle}`), searchParams);
  const { commune, departement, region } = await communeDe(cle);
  const adresse = adresseCommune(commune.code, commune.nom);
  if (`/communes/${cle}` !== adresse) permanentRedirect(chemin(langue, adresse));
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && commune.domaines.length > 0 ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  const servis = await sitesServis(commune.domaines.map((x) => x.domaine));
  const ouverture = ouvertureDeLaCommune(commune.domaines, servis, langue);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreOnglet(t.ongletCommune(commune.nom)),
        description: t.descriptionPage(commune.nom),
        adresse,
        // The pages of communes stay out of the engines' indexes (D.7: tens of thousands of pages of one model).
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
          { nom: commune.nom, chemin: chemin(langue, adresse) },
        ]}
        nature={t.surtitres.commune}
        titre={
          <TitrePage longue mesure={commune.nom}>
            {t.titreCommune(commune.nom)}
          </TitrePage>
        }
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        {...(ouverture.cases.length === 0 ? {} : { note: d.reponses.siegeRetenu })}
      />
      <section className="releve" aria-labelledby="commune-sites">
        <h2 id="commune-sites">{t.sites}</h2>
        <Domaines domaines={commune.domaines} titre="commune-sites" langue={langue} etat={deLEtat} servis={servis} />
      </section>
      <nav className="releve" aria-labelledby="commune-liens">
        <h2 id="commune-liens">{t.liens.titre}</h2>
        <ul className="liste-societes">
          <li>
            <Lien href={chemin(langue, adresseDepartement(departement.code, departement.nom))}>
              {t.liens.departement(departement.nom)}
            </Lien>
          </li>
          {region === undefined ? null : (
            <li>
              <Lien href={chemin(langue, adresseRegion(region.code, region.nom))}>{t.liens.region(region.nom)}</Lien>
            </li>
          )}
          <li>
            <Lien href={chemin(langue, "/territoires")}>{t.liens.tous}</Lien>
          </li>
        </ul>
      </nav>
      <p className="releve-note">{t.source}</p>
    </Coque>
  );
}
