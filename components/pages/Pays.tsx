import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Citer } from "@/components/texte/Citer";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexPays, nomDuPays, paysDuSlug, paysHorsUE, societesDuPays, societesLiees } from "@/lib/donnees/pays";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { phraseDeControle } from "@/lib/i18n/controles";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre } from "@/lib/titre";

export async function metadonneesPays(langue: Langue, { params }: PropsRouteA<"slug">): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.pays;
  const { slug } = await params;
  const p = paysDuSlug(slug, langue);
  if (p === null) return {};
  // Indexable only when the country serves at least one domain: an empty page is never offered to the engines
  // (docs/referencement.md). Behind a closed door, the reader reads nothing.
  const etat = await lecteur.etat();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/pays.json") : etat;
  const index = lu.statut === "ok" ? lireIndexPays(lu.donnees) : null;
  return {
    title: titreOnglet(t.ongletPage(p.nom), langue),
    description: t.descriptionPage(p.nom),
    alternates: alternatesDe(langue, `/pays/${slug}`),
    robots: robotsDe((index?.get(p.code)?.domaines ?? 0) > 0),
    openGraph: partageDe(
      "pays",
      d.meta.titre(titreOnglet(t.ongletPage(p.nom), langue)),
      t.descriptionPage(p.nom),
      langue,
    ),
  };
}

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
  return (
    <Coque langue={langue} traduction={`/pays/${slug}`}>
      <FilAriane langue={langue} miettes={[{ nom: p.nom, chemin: chemin(langue, `/pays/${slug}`) }]} />
      <p className="etiquette-capitales">{t.surtitre}</p>
      <h1 className={`titre-page titre-marque${classeDeTitre(p.nom)}`}>
        <MarqueDeTitre horsUE={horsUE} />
        <span>{p.nom}</span>
      </h1>
      {horsUE ? <p className="marque-fil hors-ue">{d.coque.filHorsUE}</p> : null}
      <p className="chapo">{t.honnetete}</p>
      <p>{t.domaines(nombre(chiffres.domaines), nombre(chiffres.domainesEtat))}</p>
      <p className="releve-note">{t.base}</p>
      <section className="releve" aria-labelledby="titre-societes">
        <h2 id="titre-societes">{t.societes}</h2>
        {liste.length === 0 ? (
          <p>{t.aucune}</p>
        ) : (
          <ul className="liste-societes">
            {liste.map(([cle, s]) => (
              <li key={cle}>
                <Link href={chemin(langue, `/societes/${cle}`)} prefetch={false}>
                  {s.nom}
                </Link>
                {s.controle === null ? null : <p>{phraseDeControle(cle, s, langue)}</p>}
                <p>{d.societes.domaines(s.domaines, nombre(s.domaines))}</p>
              </li>
            ))}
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
                <Link href={chemin(langue, `/societes/${cle}`)} prefetch={false}>
                  {s.nom}
                </Link>
                <p>
                  {s.paysMere === null
                    ? d.radiographie.pays.societeSeule(nomPays(s.pays), null)
                    : d.radiographie.pays.deuxSieges(nomPays(s.pays), nomPays(s.paysMere))}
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
            <Link href={chemin(langue, "/")} prefetch={false}>
              {d.coque.navigation.accueil}
            </Link>
          </li>
          <li>
            <Link href={chemin(langue, "/ministeres")} prefetch={false}>
              {d.coque.navigation.ministeres}
            </Link>
          </li>
          <li>
            <Link href={chemin(langue, "/societes")} prefetch={false}>
              {d.coque.navigation.societes}
            </Link>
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
