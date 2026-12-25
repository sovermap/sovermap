import { type Paire, Paires } from "@/components/texte/Paires";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * The figures of the day's collection under the scales: what it measured, with which method and which control, then what did
 * not answer. A value that is not published says so.
 */
export function Details({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { nombre, pourcent } = formats(langue);
  const ligne = (cle: string, nom: string, valeur: string | null): Paire => ({
    cle,
    nom,
    valeur: valeur ?? t.nonPublie,
  });
  const compte = (n: number | null, part: number | null = null) =>
    n === null ? null : part === null ? nombre(n) : `${nombre(n)} (${pourcent(part)})`;
  return (
    <>
      <section className="releve" aria-labelledby="q-collecte">
        <h2 id="q-collecte">{t.sections.collecte}</h2>
        <Paires
          lignes={[
            ligne("methode", t.collecte.methode, q.methode),
            ligne(
              "temoins",
              t.controles.temoins,
              q.temoinsConcordants === null
                ? null
                : q.temoinsConcordants
                  ? t.controles.concordants
                  : t.controles.discordants,
            ),
            ligne("noms", t.couverture.noms, compte(q.couverture.nomsMesures)),
            // The second column of a computer: the domains, and right under them those of the State.
            ligne("domaines", t.couverture.domaines, compte(q.couverture.domaines)),
            ligne("etat", t.couverture.dontEtat, compte(q.couverture.domainesEtat)),
          ]}
        />
      </section>

      <section className="releve" aria-labelledby="q-echecs">
        <h2 id="q-echecs">{t.sections.echecs}</h2>
        <Paires
          lignes={[
            ligne("noms", t.echecs.noms, compte(q.echecs.noms, q.echecs.pourcent)),
            ...Object.entries(q.echecs.parCode).map(([code, k]) =>
              ligne(code, t.echecs.codes[code] ?? t.echecs.autreCode, nombre(k)),
            ),
            ligne("pannes", t.echecs.pannes, compte(q.echecs.pannesConfirmees, q.echecs.pannesPourcent)),
          ]}
        />
      </section>
    </>
  );
}
