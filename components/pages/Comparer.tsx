import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FormulaireComparer } from "@/components/comparer/FormulaireComparer";
import { FilAriane } from "@/components/coque/FilAriane";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { Lien } from "@/components/texte/Lien";
import { Paires } from "@/components/texte/Paires";
import { adresseComparer } from "@/lib/comparer-adresse";
import { type CoteComparaison, coteDe, paireDe } from "@/lib/donnees/comparaison";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { libelleLigne, LIGNES, nomCourt } from "@/lib/donnees/ministeres";
import { domainesServis, listeMinisteres } from "@/lib/donnees/ministere-lecture";
import { estHorsUE, lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { sitePublic } from "@/lib/site";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

/** The ministries a page of « Comparer » names: none (the form), one (chosen), or two (their pair, in the order of their page). */
export type ParametresComparer = { a?: string | undefined; b?: string | undefined };

// « Comparer deux ministères » (R13): a form of two closed lists (the day's ministries; no free input), then the
// two ministries side by side. Prepared at build, one page for each pair at its own address: nothing is computed
// when it is asked. Behind a closed door, no data is read: « not found ».
export async function PageComparer({ langue, a, b }: { langue: Langue } & ParametresComparer) {
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.ministeres.comparer;
  const { nombre } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const liste = await listeMinisteres();
  if (liste === "indisponible") indisponible();
  if (liste === null) notFound();
  // A ministry the day's list does not have has no page (the routes prepare the day's ministries and nothing else), and a
  // pair has one page, its two addresses in order: the same page at another address would be a second entry of the CDN.
  if (a !== undefined && b !== undefined && a >= b) notFound();
  if ([a, b].some((slug) => slug !== undefined && !liste.some((m) => m.slug === slug))) notFound();
  const paire = paireDe(a, b, liste);
  let cotes: [CoteComparaison, CoteComparaison] | null = null;
  if (paire !== null) {
    const luSocietes = await lecteur.fichier("index/exploitants.json");
    if (luSocietes.statut !== "ok" && luSocietes.statut !== "absent") indisponible();
    const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : new Map();
    // One ministry after the other: each reads its records 16 at once (ministere-lecture.ts), never 32 (a burst
    // past GitHub's limits makes the whole site wait a minute).
    const domainesA = await domainesServis(paire[0].domaines, etat.donnees.date);
    const domainesB = await domainesServis(paire[1].domaines, etat.donnees.date);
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
  // In the narrow header of the table, a ministry is named shortly; its full name is in the headings below. Two ministries
  // whose short names are the same keep their full names, so that no header says the same thing twice.
  const courts = cotes === null ? null : cotes.map((c) => nomCourt(c.ministere.nom));
  const enTetes =
    cotes === null || courts === null ? [] : courts[0] === courts[1] ? cotes.map((c) => c.ministere.nom) : courts;
  /** The accent: this line counts what is outside the European Union, and this ministry has some. */
  const accent = (ligne: (typeof LIGNES)[number], c: CoteComparaison) =>
    estHorsUE(ligne) && (c.categories.get(ligne) ?? 0) > 0;
  return (
    <Coque
      langue={langue}
      entete={{
        titre: t.titre,
        description: t.description,
        adresse: adresseComparer("fr", a, b),
        partage: "ministere",
        horsIndex: true,
      }}
    >
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") },
          { nom: t.titre, chemin: adresseComparer(langue, a, b) },
        ]}
      />
      <TitrePage>{t.titre}</TitrePage>
      <p className="chapo">
        <Texte texte={t.chapo} />
      </p>
      {/* A new form for each pair: the lists show what the page shows, whichever way one came. */}
      <FormulaireComparer
        key={`${a ?? ""}|${b ?? ""}`}
        langue={langue}
        options={liste.map((m) => ({ slug: m.slug, nom: m.nom }))}
        a={a}
        b={b}
        langueDesNoms={langueDesDonnees(langue)}
        textes={{ premier: t.premier, second: t.second, bouton: t.bouton, choixVide: t.choixVide }}
      />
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
                  {cotes.map((c, i) => (
                    <th key={c.ministere.id} scope="col" className="nombre">
                      <Lien href={chemin(langue, `/ministeres/${c.ministere.slug}`)} lang={langueDesDonnees(langue)}>
                        {enTetes[i]}
                      </Lien>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LIGNES.filter((l, i) => i < 4 || cotes.some((c) => c.categories.has(l))).map((categorie) => (
                  <tr key={categorie}>
                    <th scope="row" className={cotes.some((c) => accent(categorie, c)) ? "hors-ue" : undefined}>
                      <Texte
                        texte={libelleLigne(categorie, {
                          categories: d.radiographie.categories,
                          raisons: d.radiographie.raisonsCourtes,
                          neRepondPas: d.territoires.neRepondPas,
                        })}
                      />
                    </th>
                    {cotes.map((c) => (
                      <td key={c.ministere.id} className={accent(categorie, c) ? "nombre hors-ue" : "nombre"}>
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
                    <td key={c.ministere.id} className="nombre">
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
              <Paires
                lignes={c.societes.map((s) => ({
                  cle: s.societe ?? "aucune",
                  nom:
                    s.societe === null ? (
                      d.ministeres.sansSociete
                    ) : (
                      <Lien href={chemin(langue, `/societes/${s.societe}`)}>{nomAffiche(s.nom ?? "", langue)}</Lien>
                    ),
                  valeur: nombre(s.domaines),
                }))}
              />
              <p className="releve-note">{t.exploitantsNote}</p>
            </section>
          ))}
          <p className="releve-note">{d.ministeres.source}</p>
        </>
      )}
    </Coque>
  );
}
