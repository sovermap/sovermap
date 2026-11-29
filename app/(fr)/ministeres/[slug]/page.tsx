import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Constellation } from "@/components/ministeres/Constellation";
import { Citer } from "@/components/texte/Citer";
import { Valeur } from "@/components/texte/Valeur";
import { adressePropre, exigerAdressePropre, type RequetePage } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesServis, estSlug, ministereDe } from "@/lib/donnees/ministere-lecture";
import { estUnMinistere, groupesDe, parCategorie } from "@/lib/donnees/ministeres";
import { lireIndexSocietes, nomPays } from "@/lib/donnees/radiographie";
import { nombre } from "@/lib/i18n/format";
import { fr } from "@/lib/i18n/fr";
import { partageDe } from "@/lib/referencement";

type Props = { params: Promise<{ slug: string }>; searchParams: RequetePage };

const t = fr.ministeres;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!estSlug(slug) || !adressePropre(`/ministeres/${slug}`, await searchParams).propre) return {};
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return {};
  const m = await ministereDe(slug);
  return m === null || m === "indisponible"
    ? {}
    : {
        title: t.titrePage(m.nom),
        description: t.descriptionPage(m.nom),
        alternates: { canonical: `/ministeres/${slug}` },
        openGraph: partageDe("ministere", fr.meta.titre(t.titrePage(m.nom)), t.descriptionPage(m.nom)),
      };
}

// A ministry's page (D.2, R8): its domains, how many fall in each category of seat, and the domains grouped by the
// company that serves them, each leading to its Radiographie. First version: each domain's records are read (cached);
// a per-ministry index will lighten it (D.4). Behind a closed door, no data is read: « not found ».
export default async function MinisterePage({ params, searchParams }: Props) {
  const { slug } = await params;
  if (!estSlug(slug)) notFound();
  await exigerAdressePropre(`/ministeres/${slug}`, searchParams);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const m = await ministereDe(slug);
  if (m === "indisponible") indisponible();
  if (m === null) notFound();
  // A record that cannot be read is an error, never « non déterminé » kept by the CDN (lib/donnees/ministere-lecture.ts).
  const luSocietes = await lecteur.fichier("index/exploitants.json");
  const domaines = await domainesServis(m, etat.donnees.date);
  if (luSocietes.statut !== "ok" && luSocietes.statut !== "absent") indisponible();
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : new Map();
  if (societes === null || domaines === null) indisponible();
  const groupes = groupesDe(domaines, societes);
  return (
    <Coque>
      <FilAriane
        miettes={[
          { nom: fr.coque.navigation.ministeres, chemin: "/ministeres" },
          { nom: m.nom, chemin: `/ministeres/${m.slug}` },
        ]}
      />
      <p className="etiquette-capitales">{estUnMinistere(m.nom) ? t.surtitre : t.surtitreService}</p>
      <h1 className="titre-page">{m.nom}</h1>
      <p className="releve-note">
        <Link href={`/ministeres/comparer?a=${m.slug}`} prefetch={false}>
          {t.comparer.lienDepuis}
        </Link>
      </p>
      <section className="releve" aria-labelledby="titre-repartition">
        <h2 id="titre-repartition">{t.repartition}</h2>
        <p>{t.domaines(domaines.length, nombre(domaines.length))}</p>
        <ul className="couche-liste">
          {parCategorie(domaines).map(([c, n]) => (
            <li key={c} className={c === "hors d'Europe" || c === "Europe hors UE" ? "hors-ue" : undefined}>
              {t.ligne(fr.radiographie.categories[c], nombre(n))}
            </li>
          ))}
        </ul>
        <p className="releve-note">{t.repartitionNote}</p>
      </section>
      <section className="releve" aria-labelledby="titre-constellation">
        <h2 id="titre-constellation">{t.constellation.titre}</h2>
        <Constellation groupes={groupes} />
      </section>
      <section className="releve" aria-labelledby="titre-groupes">
        <h2 id="titre-groupes">{t.groupes}</h2>
        {groupes.map((g) => (
          <div key={g.societe ?? "aucune"} className="groupe-ministere">
            <h3>
              {g.societe === null ? (
                t.sansSociete
              ) : (
                <Link href={`/societes/${g.societe}`} prefetch={false}>
                  {g.nom}
                </Link>
              )}
            </h3>
            {g.societe === null ? null : (
              <p className="releve-note">
                {g.categorie !== "non déterminé"
                  ? fr.radiographie.pays.valeur(
                      nomPays(societes.get(g.societe)?.paysRetenu ?? null) ?? fr.radiographie.categories[g.categorie],
                      fr.radiographie.categories[g.categorie],
                    )
                  : fr.societes.siegeInconnu}
              </p>
            )}
            <ul className="liste-domaines">
              {g.domaines.map((d) => (
                <li key={d}>
                  <Link href={`/radiographie/${d}`} prefetch={false} className="valeur">
                    <Valeur texte={d} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="releve-note">{t.source}</p>
      </section>
      {etat.statut === "ok" ? (
        <Citer titre={t.titrePage(m.nom)} chemin={`/ministeres/${slug}`} date={etat.donnees.date} />
      ) : null}
    </Coque>
  );
}
