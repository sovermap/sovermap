import Link from "next/link";
import type { DomaineServi, Groupe } from "@/lib/donnees/ministeres";
import { libelleLigne, rangsDesExploitants } from "@/lib/donnees/ministeres";
import type { Categorie } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";

/** The class of a seat's swatch: never the only way to tell the seat, which is always written beside it. */
const TEINTE: Readonly<Record<Categorie, string>> = {
  France: "france",
  "UE hors France": "ue",
  "Europe hors UE": "europe",
  "hors d'Europe": "monde",
  "non déterminé": "inconnu",
};

/**
 * « Who serves its sites, and from where » (chantier 5, G): one sentence that says it, then the operators from the
 * one that serves the most sites to the one that serves the fewest, each with its seat, its number of sites and its share.
 * The domains of each operator follow on the page, in the list that it already carries.
 */
export function Serveurs({
  domaines,
  groupes,
  langue,
}: {
  domaines: readonly DomaineServi[];
  groupes: readonly Groupe[];
  langue: Langue;
}) {
  const d = dictionnaire(langue);
  const t = d.ministeres.serveurs;
  const f = formats(langue);
  const mots = {
    categories: d.radiographie.categories,
    raisons: d.radiographie.raisonsCourtes,
    neRepondPas: d.territoires.neRepondPas,
  };
  const total = domaines.length;
  const { montres, reste } = rangsDesExploitants(groupes);
  const part = (n: number): string =>
    total === 0 ? "" : (100 * n) / total < 1 ? t.moinsDeUn : f.pourcent(Math.round((100 * n) / total), 0);

  const de = (c: Categorie): number => domaines.filter((x) => x.categorie === c).length;
  const france = de("France");
  const ue = de("UE hors France");
  const europe = de("Europe hors UE");
  const monde = de("hors d'Europe");
  const parties = [
    [france, (n: string) => (france === 1 ? t.parties.franceUn : t.parties.france(n))],
    [ue, t.parties.ue],
    [europe, t.parties.europe],
    [monde, t.parties.monde],
    [total - france - ue - europe - monde, t.parties.inconnu],
  ] as const;
  const dits = parties.filter(([n]) => n > 0).map(([n, dire]) => dire(f.nombre(n)));
  // « First operator » only when one named operator serves strictly more sites than any other line: on a tie, or when
  // the sites of no known operator come first, the sentence says nothing rather than something false.
  const tete = montres[0];
  const premier =
    groupes.length < 2 || tete === undefined || tete.nom === null || tete.sites <= (montres[1]?.sites ?? 0)
      ? undefined
      : tete;
  const phrase = t.phrase(
    total,
    f.nombre(total),
    new Intl.ListFormat(langue, { style: "long", type: "conjunction" }).format(dits),
    premier?.nom == null ? null : t.premier(premier.nom, premier.sites, f.nombre(premier.sites)),
  );

  return (
    <div className="serveurs">
      <p className="serveurs-phrase" id="serveurs-phrase">
        {phrase}
      </p>
      <table className="releve-table serveurs-table" aria-labelledby="serveurs-phrase">
        <thead>
          <tr>
            <th scope="col">{t.colonnes.exploitant}</th>
            <th scope="col">{t.colonnes.siege}</th>
            <th scope="col" className="nombre">
              {t.colonnes.sites}
            </th>
            <th scope="col" className="nombre">
              {t.colonnes.part}
            </th>
          </tr>
        </thead>
        <tbody>
          {montres.map((r) => (
            <tr key={r.societe ?? "aucune"}>
              <th scope="row">
                {r.societe === null ? (
                  d.ministeres.sansSociete
                ) : (
                  <Link href={chemin(langue, `/societes/${r.societe}`)} prefetch={false}>
                    {r.nom}
                  </Link>
                )}
              </th>
              <td
                className={r.categorie === "hors d'Europe" || r.categorie === "Europe hors UE" ? "hors-ue" : undefined}
              >
                <i className={`serveurs-puce serveurs-${TEINTE[r.categorie]}`} aria-hidden="true" />
                {libelleLigne(r.categorie, mots)}
              </td>
              <td className="nombre valeur">{f.nombre(r.sites)}</td>
              <td className="nombre valeur">{part(r.sites)}</td>
            </tr>
          ))}
          {reste.exploitants === 0 ? null : (
            <tr>
              <th scope="row" className="serveurs-discret">
                {t.autres(reste.exploitants)}
              </th>
              <td />
              <td className="nombre valeur">{f.nombre(reste.sites)}</td>
              <td className="nombre valeur">{part(reste.sites)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
