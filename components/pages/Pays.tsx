import { notFound } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { ListeSocietes } from "@/components/societes/ListeSocietes";
import { Citer } from "@/components/texte/Citer";
import { DernierMouvement } from "@/components/texte/DernierChangement";
import { Lien } from "@/components/texte/Lien";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexPays, paysDuSlug, paysHorsUE, societesDuPays, societesLiees } from "@/lib/donnees/pays";
import { ouvertureDuPays } from "@/lib/donnees/ouvertures";
import { descriptionDuPays } from "@/lib/donnees/phrases";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

// A country's page (D.2, R7): the domains served from companies whose ultimate parent has its seat there, and those
// companies, each leading to its page. The country of a seat, never the place of the servers (DESIGN.md §8). Behind a
// closed door, no data is read: « not found ». Its address keeps the French name in both languages (spec.md, EX-26).
export async function PagePays({ langue, params }: PropsPageA<"slug">) {
  const d = dictionnaire(langue);
  const t = d.pays;
  const { slug } = await params;
  const p = paysDuSlug(slug, langue);
  if (p === null) notFound();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const [luPays, luSocietes] =
    etat.statut === "ok"
      ? await Promise.all([lecteur.fichier("index/pays.json"), lecteur.fichier("index/exploitants.json")])
      : [etat, etat];
  const index = luPays.statut === "ok" ? lireIndexPays(luPays.donnees) : null;
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : null;
  if (index === null || societes === null || etat.statut !== "ok") indisponible();
  const chiffres = index.get(p.code) ?? { domaines: 0, domainesEtat: 0 };
  const liste = societesDuPays(p.code, societes);
  const liees = societesLiees(p.code, societes);
  const horsUE = paysHorsUE(p.code);
  const ouverture = ouvertureDuPays(p.code, chiffres, liste, langue);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreOnglet(t.ongletPage(p.nom)),
        description: descriptionDuPays(p.code, chiffres, liste, langue),
        adresse: `/pays/${slug}`,
        partage: "pays",
        // Indexable only when the country serves at least one domain: an empty page is never offered to the engines
        // (docs/referencement.md).
        horsIndex: chiffres.domaines === 0,
      }}
    >
      <TetePage
        langue={langue}
        miettes={[{ nom: p.nom, chemin: chemin(langue, `/pays/${slug}`) }]}
        nature={t.surtitre}
        titre={
          <TitrePage mesure={p.nom} horsUE={horsUE}>
            {p.nom}
          </TitrePage>
        }
        marque={horsUE ? d.coque.filHorsUE : null}
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        note={t.honnetete}
      >
        <DernierMouvement
          duGroupe={(cle) => societes.get(cle)?.paysRetenu === p.code}
          seul={liste.length === 1}
          langue={langue}
        />
        <p className="releve-note">{t.base}</p>
      </TetePage>
      <section className="releve" aria-labelledby="titre-societes">
        <h2 id="titre-societes">{t.societes}</h2>
        {liste.length === 0 ? (
          <p>{t.aucune}</p>
        ) : (
          <ListeSocietes titre="titre-societes" liste={liste} siege="ailleurs" langue={langue} />
        )}
      </section>
      {liees.length === 0 ? null : (
        <section className="releve" aria-labelledby="titre-liees">
          <h2 id="titre-liees">{t.liees}</h2>
          <p className="releve-note">{t.lieesNote}</p>
          <ListeSocietes titre="titre-liees" liste={liees} siege="deux" langue={langue} />
        </section>
      )}
      <nav className="releve" aria-label={t.voirAussi}>
        <h2>{t.voirAussi}</h2>
        <ul className="liste-societes">
          <li>
            <Lien href={chemin(langue, "/")}>{d.coque.navigation.accueil}</Lien>
          </li>
          <li>
            <Lien href={chemin(langue, "/ministeres")}>{d.coque.navigation.ministeres}</Lien>
          </li>
          <li>
            <Lien href={chemin(langue, "/societes")}>{d.coque.navigation.societes}</Lien>
          </li>
        </ul>
      </nav>
      <Citer
        titre={t.titrePage(p.nom)}
        chemin={chemin(langue, `/pays/${slug}`)}
        date={etat.donnees.date}
        langue={langue}
      />
    </Coque>
  );
}
