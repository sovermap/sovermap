import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { adressePropre, exigerAdressePropre, type Regles } from "@/lib/adresse-propre";
import { type CoteComparaison, coteDe, paireDe } from "@/lib/donnees/comparaison";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { libelleLigne, LIGNES } from "@/lib/donnees/ministeres";
import { domainesServis, estSlug, listeMinisteres } from "@/lib/donnees/ministere-lecture";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

/** Its two keys, each the address of a ministry (G.9); one the day's list does not have is dropped once it is read. */
const REGLES: Regles = { a: (v) => (estSlug(v) ? v : null), b: (v) => (estSlug(v) ? v : null) };

// Never indexed (E.3): one address for every pair, rendered on demand, its canonical address without the query.
export function metadonneesComparer(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  const t = d.ministeres.comparer;
  return {
    title: t.titre,
    description: t.description,
    alternates: alternatesDe(langue, "/ministeres/comparer"),
    robots: robotsDe(false),
    openGraph: partageDe("ministere", d.meta.titre(t.titre), t.description, langue),
  };
}

// « Comparer deux ministères » (R13; brief of chantier 3, E.3): a form of two closed lists (the day's ministries; no
// free input), then the two ministries side by side. Behind a closed door, no data is read: « not found ».
export async function PageComparer({ langue, searchParams }: PropsPage) {
  // Rendered at each request, never at build time: connection() before any read (the review of PR 22). Without it, the
  // build read the day's data, and failed when they could not be read (E.1, on the real data).
  await connection();
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.ministeres.comparer;
  const { nombre } = formats(langue);
  const adresse = chemin(langue, "/ministeres/comparer");
  const valeurs = await exigerAdressePropre(adresse, searchParams, REGLES);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const liste = await listeMinisteres();
  if (liste === "indisponible") indisponible();
  if (liste === null) notFound();
  // One entry of the CDN per real choice: a ministry the day's list does not have leaves the address (G.9). A 307, not a
  // 308: the day's list decides it, and a search engine reads a 308 as final (the reviews of PR 9; trap 94).
  const connus = Object.fromEntries(Object.entries(valeurs).filter(([, slug]) => liste.some((m) => m.slug === slug)));
  if (Object.keys(connus).length !== Object.keys(valeurs).length) {
    redirect(adressePropre(adresse, connus, REGLES).adresse);
  }
  const { a, b } = connus;
  const paire = paireDe(a, b, liste);
  let cotes: [CoteComparaison, CoteComparaison] | null = null;
  if (paire !== null) {
    const luSocietes = await lecteur.fichier("index/exploitants.json");
    if (luSocietes.statut !== "ok" && luSocietes.statut !== "absent") indisponible();
    const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : new Map();
    // One ministry after the other: each reads its records 16 at once (ministere-lecture.ts), never 32 (the second
    // fresh review: a burst past GitHub's limits makes the whole site wait a minute).
    const domainesA = await domainesServis(paire[0], etat.donnees.date);
    const domainesB = await domainesServis(paire[1], etat.donnees.date);
    if (
      societes === null ||
      domainesA === null ||
      domainesB === null ||
      domainesA === undefined ||
      domainesB === undefined
    )
      indisponible();
    cotes = [coteDe(paire[0], domainesA, societes), coteDe(paire[1], domainesB, societes)];
  }
  // The same pair in the other language (its query is the page's: two ministries' addresses, or none).
  const requete = new URLSearchParams(connus).toString();
  const choix = (nom: "a" | "b", valeur: string | string[] | undefined, libelle: string) => (
    <p>
      <label htmlFor={`comparer-${nom}`}>{libelle}</label>{" "}
      {/* Both are needed (RGAA 11.10): the browser says so before sending, and the page's instruction says it in words. */}
      <select id={`comparer-${nom}`} name={nom} required defaultValue={typeof valeur === "string" ? valeur : ""}>
        <option value="" disabled>
          {t.choixVide}
        </option>
        {liste.map((m) => (
          <option key={m.id} value={m.slug} lang={langueDesDonnees(langue)}>
            {m.nom}
          </option>
        ))}
      </select>
    </p>
  );
  return (
    <Coque langue={langue} traduction={`/ministeres/comparer${requete === "" ? "" : `?${requete}`}`}>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") },
          { nom: t.titre, chemin: adresse },
        ]}
      />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      <form className="releve comparer" method="get" action={adresse}>
        {choix("a", a, t.premier)}
        {choix("b", b, t.second)}
        <p>
          <button type="submit" className="bouton">
            {t.bouton}
          </button>
        </p>
      </form>
      {cotes === null ? (
        <p className="releve-note">{t.choisir}</p>
      ) : (
        <>
          <section className="releve" aria-labelledby="comparer-tableau">
            <h2 id="comparer-tableau">{t.tableau}</h2>
            <table className="releve-table" aria-labelledby="comparer-tableau">
              <thead>
                <tr>
                  <th scope="col">{t.categorie}</th>
                  {cotes.map((c) => (
                    <th key={c.ministere.id} scope="col" className="nombre">
                      <Link
                        href={chemin(langue, `/ministeres/${c.ministere.slug}`)}
                        prefetch={false}
                        lang={langueDesDonnees(langue)}
                      >
                        {c.ministere.nom}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LIGNES.filter((l, i) => i < 4 || cotes.some((c) => c.categories.has(l))).map((categorie) => (
                  <tr key={categorie}>
                    <th scope="row">
                      {libelleLigne(categorie, {
                        categories: d.radiographie.categories,
                        raisons: d.radiographie.raisonsCourtes,
                        neRepondPas: d.territoires.neRepondPas,
                      })}
                    </th>
                    {cotes.map((c) => (
                      <td key={c.ministere.id} className="nombre valeur">
                        {nombre(c.categories.get(categorie) ?? 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{t.total}</th>
                  {cotes.map((c) => (
                    <td key={c.ministere.id} className="nombre valeur">
                      {nombre(c.total)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
            <p className="releve-note">{d.ministeres.repartitionNote}</p>
          </section>
          {cotes.map((c) => (
            <section key={c.ministere.id} className="releve" aria-labelledby={`comparer-${c.ministere.slug}`}>
              <h2 id={`comparer-${c.ministere.slug}`}>
                {/* The ministry's official name stays in French in the English sentence, marked as such (F.15). */}
                <AvecValeurFrancaise langue={langue} phrase={t.exploitants} valeur={c.ministere.nom} />
              </h2>
              <ul className="couche-liste">
                {c.societes.map((s) => (
                  <li key={s.societe ?? "aucune"}>
                    {s.societe === null ? (
                      d.ministeres.sansSociete
                    ) : (
                      <Link href={chemin(langue, `/societes/${s.societe}`)} prefetch={false}>
                        {s.nom}
                      </Link>
                    )}
                    {t.separateur}
                    <span className="valeur">{t.domaines(s.domaines)}</span>
                  </li>
                ))}
              </ul>
              <p className="releve-note">{t.exploitantsNote}</p>
            </section>
          ))}
          <p className="releve-note">{d.ministeres.source}</p>
        </>
      )}
    </Coque>
  );
}
