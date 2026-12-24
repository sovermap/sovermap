import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Citer } from "@/components/texte/Citer";
import { DernierMouvement } from "@/components/texte/DernierChangement";
import { Lien } from "@/components/texte/Lien";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexPays, nomDuPays, paysDuSlug, paysHorsUE, societesDuPays, societesLiees } from "@/lib/donnees/pays";
import { descriptionDuPays, phrasesDuPays } from "@/lib/donnees/phrases";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { phraseDeControle } from "@/lib/i18n/controles";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

// A country's page (D.2, R7): the domains served from companies whose ultimate parent has its seat there, and those
// companies, each leading to its page. The country of a seat, never the place of the servers (DESIGN.md §8). Behind a
// closed door, no data is read: « not found ». Its address keeps the French name in both languages (spec.md, EX-26).
export async function PagePays({ langue, params }: PropsPageA<"slug">) {
  const d = dictionnaire(langue);
  const t = d.pays;
  const { nombre } = formats(langue);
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
  const nomPays = (code: string) => nomDuPays(code, langue) ?? code;
  const horsUE = paysHorsUE(p.code);
  const phrases = phrasesDuPays(p.code, chiffres, liste, langue);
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
      <FilAriane langue={langue} miettes={[{ nom: p.nom, chemin: chemin(langue, `/pays/${slug}`) }]} />
      <p className="etiquette-capitales">{t.surtitre}</p>
      <TitrePage mesure={p.nom} horsUE={horsUE}>
        {p.nom}
      </TitrePage>
      {horsUE ? <p className="marque-fil hors-ue">{d.coque.filHorsUE}</p> : null}
      {phrases.length === 0 ? null : (
        <p className="chapo">
          <Texte texte={phrases.join(" ")} />
        </p>
      )}
      <DernierMouvement
        duGroupe={(cle) => societes.get(cle)?.paysRetenu === p.code}
        seul={liste.length === 1}
        langue={langue}
      />
      <p className="releve-note">{t.honnetete}</p>
      <p className="releve-note">{t.base}</p>
      <section className="releve" aria-labelledby="titre-societes">
        <h2 id="titre-societes">{t.societes}</h2>
        {liste.length === 0 ? (
          <p>{t.aucune}</p>
        ) : (
          <ul className="liste-societes">
            {liste.map(([cle, s]) => {
              const controle = s.controle === null ? null : phraseDeControle(cle, s, langue);
              return (
                <li key={cle}>
                  <Lien href={chemin(langue, `/societes/${cle}`)}>
                    <Texte texte={nomAffiche(s.nom, langue)} />
                  </Lien>
                  {controle === null ? null : (
                    <p>
                      <Texte texte={controle} />
                    </p>
                  )}
                  <p>{d.societes.domaines(s.domaines, nombre(s.domaines))}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {liees.length === 0 ? null : (
        <section className="releve" aria-labelledby="titre-liees">
          <h2 id="titre-liees">{t.liees}</h2>
          <p className="releve-note">{t.lieesNote}</p>
          <ul className="liste-societes">
            {liees.map(([cle, s]) => (
              <li key={cle}>
                <Lien href={chemin(langue, `/societes/${cle}`)}>
                  <Texte texte={nomAffiche(s.nom, langue)} />
                </Lien>
                <p>
                  <Texte
                    texte={
                      s.paysMere === null
                        ? d.radiographie.pays.societeSeule(nomPays(s.pays), null)
                        : d.radiographie.pays.deuxSieges(nomPays(s.pays), nomPays(s.paysMere))
                    }
                  />
                </p>
                <p>{d.societes.domaines(s.domaines, nombre(s.domaines))}</p>
              </li>
            ))}
          </ul>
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
