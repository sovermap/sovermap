import { langueDesDonnees } from "@/components/texte/Francais";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

/**
 * One « term : value » row; a value not published says so (`nonPublie`, in the page's language); a value the
 * collection writes in French (`langueValeur`) says its language on a page in another one.
 */
function Ligne({
  terme,
  valeur,
  nonPublie,
  langueValeur,
}: {
  terme: string;
  valeur: string | null;
  nonPublie: string;
  langueValeur?: "fr" | undefined;
}) {
  return (
    <div className="releve-ligne">
      <dt>{terme}</dt>
      <dd className="valeur" lang={valeur === null ? undefined : langueValeur}>
        {valeur ?? nonPublie}
      </dd>
    </div>
  );
}

/** The figures of the day's collection as term-value rows (its run, coverage, failures, controls), under the scales. */
export function Details({ q, langue }: { q: Qualite; langue: Langue }) {
  const t = dictionnaire(langue).qualite;
  const { heureUtc, minutes, nombre, pourcent } = formats(langue);
  const n = (v: number | null) => (v === null ? null : nombre(v));
  const fin = q.collecte.fin;
  // The collection writes its point of measure as « serveur de GitHub Actions (system) »: said in words, never with the name
  // of a system (F.4); any other value is shown as it is.
  const pointEnMots = q.collecte.pointDeMesure?.startsWith("serveur de GitHub Actions") === true;
  return (
    <>
      <section className="releve" aria-labelledby="q-collecte">
        <h2 id="q-collecte">{t.sections.collecte}</h2>
        <dl>
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.collecte.debut}
            valeur={q.collecte.debut === null ? null : t.heureUtc(heureUtc(q.collecte.debut))}
          />
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.collecte.fin}
            valeur={fin === null ? null : t.heureUtc(heureUtc(fin))}
          />
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.collecte.duree}
            valeur={q.collecte.dureeMinutes === null ? null : minutes(q.collecte.dureeMinutes)}
          />
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.collecte.point}
            valeur={pointEnMots ? t.collecte.pointGithub : q.collecte.pointDeMesure}
            langueValeur={pointEnMots ? undefined : langueDesDonnees(langue)}
          />
          <Ligne nonPublie={t.nonPublie} terme={t.collecte.methode} valeur={q.methode} />
        </dl>
      </section>

      <section className="releve" aria-labelledby="q-couverture">
        <h2 id="q-couverture">{t.sections.couverture}</h2>
        <dl>
          <Ligne nonPublie={t.nonPublie} terme={t.couverture.noms} valeur={n(q.couverture.nomsMesures)} />
          <Ligne nonPublie={t.nonPublie} terme={t.couverture.domaines} valeur={n(q.couverture.domaines)} />
          <Ligne nonPublie={t.nonPublie} terme={t.couverture.dontEtat} valeur={n(q.couverture.domainesEtat)} />
        </dl>
      </section>

      <section className="releve" aria-labelledby="q-echecs">
        <h2 id="q-echecs">{t.sections.echecs}</h2>
        <dl>
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.echecs.noms}
            valeur={
              q.echecs.noms === null
                ? null
                : `${nombre(q.echecs.noms)}${q.echecs.pourcent === null ? "" : ` (${pourcent(q.echecs.pourcent)})`}`
            }
          />
          {Object.entries(q.echecs.parCode).map(([code, k]) => (
            <Ligne
              nonPublie={t.nonPublie}
              key={code}
              terme={t.echecs.codes[code] ?? t.echecs.autreCode}
              valeur={nombre(k)}
            />
          ))}
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.echecs.repliDomaines}
            valeur={q.repli?.domaines == null ? null : nombre(q.repli.domaines)}
          />
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.echecs.repliNoms}
            valeur={q.repli?.noms == null ? null : nombre(q.repli.noms)}
          />
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.echecs.pannes}
            valeur={
              q.echecs.pannesConfirmees === null
                ? null
                : `${nombre(q.echecs.pannesConfirmees)}${q.echecs.pannesPourcent === null ? "" : ` (${pourcent(q.echecs.pannesPourcent)})`}`
            }
          />
        </dl>
      </section>

      <section className="releve" aria-labelledby="q-controles">
        <h2 id="q-controles">{t.sections.controles}</h2>
        <dl>
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.controles.temoins}
            valeur={
              q.temoinsConcordants === null
                ? null
                : q.temoinsConcordants
                  ? t.controles.concordants
                  : t.controles.discordants
            }
          />
          <Ligne
            nonPublie={t.nonPublie}
            terme={t.controles.regle}
            valeur={q.regleInterne?.noms == null ? null : t.controles.nomsEcartes(nombre(q.regleInterne.noms))}
          />
        </dl>
      </section>
    </>
  );
}
