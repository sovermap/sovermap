import Link from "next/link";
import { Coque } from "@/components/coque/Coque";
import { Valeur } from "@/components/texte/Valeur";
import { type Chiffres, filsDe, lireChiffres, origineDe } from "@/lib/donnees/atlas";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexPays, slugDuCode } from "@/lib/donnees/pays";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { Recherche } from "@/components/recherche/Recherche";
import { Demarche } from "@/components/atlas/Demarche";
import { Entrees } from "@/components/atlas/Entrees";
import { jsonLdSite } from "@/lib/referencement";
import { origineDuSite } from "@/lib/site";
import { Globe } from "@/components/globe/Globe";
import { distanceDeRepos, poseDeRepos } from "@/components/globe/vue";
import { posterDuGlobe } from "@/lib/donnees/poster-globe";
import { MarqueDeTitre } from "@/components/coque/Logo";

function ChiffreTitre({ c, langue, sousChiffres = true }: { c: Chiffres; langue: Langue; sousChiffres?: boolean }) {
  const t = dictionnaire(langue).atlas;
  const { nombre, pourcent } = formats(langue);
  const pc = (n: number) => pourcent(n, 1);
  const titre = c.chiffreTitre;
  return (
    <section className="atlas-chiffre" aria-labelledby="atlas-chiffre">
      <p id="atlas-chiffre" className="chiffre-titre titre-marque">
        <MarqueDeTitre horsUE={titre.auMoinsPourcent > 0} />
        {t.auMoins(pc(titre.auMoinsPourcent))}
      </p>
      <p className="atlas-definition">{t.definition(nombre(titre.domaines))}</p>
      <ul className="atlas-voisins">
        <li>{t.probable(pc(titre.probablePourcent))}</li>
        {titre.mereNonTrouveePourcent > 0 ? <li>{t.mereNonTrouvee(pc(titre.mereNonTrouveePourcent))}</li> : null}
        <li>{t.nonDetermine(pc(titre.nonDeterminePourcent))}</li>
      </ul>
      {sousChiffres ? <SousChiffres c={c} langue={langue} /> : null}
    </section>
  );
}

/** The three small figures (.gouv.fr, name servers, mail), under the headline figure or, in a proposal, on a line of their own. */
function SousChiffres({ c, langue }: { c: Chiffres; langue: Langue }) {
  const t = dictionnaire(langue).atlas;
  const { nombre, pourcent } = formats(langue);
  const pc = (n: number) => pourcent(n, 1);
  return (
    <ul className="atlas-sous-chiffres" aria-label={t.sousChiffres}>
      {c.sousChiffreGouvFr === null ? null : (
        <li>{t.gouvFr(pc(c.sousChiffreGouvFr.auMoinsPourcent), nombre(c.sousChiffreGouvFr.domaines))}</li>
      )}
      {c.serveursDeNoms === null ? null : (
        <li>{t.serveursDeNoms(pc(c.serveursDeNoms.auMoinsPourcent), nombre(c.serveursDeNoms.domaines))}</li>
      )}
      {c.messagerie === null ? null : (
        <li>{t.messagerie(pc(c.messagerie.auMoinsPourcent), nombre(c.messagerie.domaines))}</li>
      )}
    </ul>
  );
}

/**
 * The Atlas (D.2), behind an open door only: the question, the headline figure « at least X % » with the probable and
 * undetermined shares beside it, its perimeter, date and definition; the figures of .gouv.fr, of the name servers and of
 * the mail; the globe with the day's threads; the countries in a table, the globe's text alternative. In its language
 * (plan K): the countries' names, the figures' formats, the links.
 */
export async function Atlas({ langue }: { langue: Langue }) {
  const d = dictionnaire(langue);
  const t = d.atlas;
  const { nombre } = formats(langue);
  const etat = await lecteur.etat();
  const [luChiffres, luPays] =
    etat.statut === "ok"
      ? await Promise.all([lecteur.fichier("agregats/chiffres.json"), lecteur.fichier("index/pays.json")])
      : [etat, etat];
  const chiffres = luChiffres.statut === "ok" ? lireChiffres(luChiffres.donnees) : null;
  const index = luPays.statut === "ok" ? lireIndexPays(luPays.donnees) : null;
  if (etat.statut !== "ok" || chiffres === null || index === null) indisponible();
  const fils = filsDe(index, langue);
  const origine = origineDe(index, langue);
  // The globe's static first image, seen from the resting view: the live scene takes its place unchanged.
  const poster = posterDuGlobe(poseDeRepos(origine), distanceDeRepos(origine, fils));
  const liens: Record<string, string> = {};
  for (const f of [origine, ...fils]) {
    const slug = slugDuCode(f.code);
    if (slug !== null) liens[f.code] = chemin(langue, `/pays/${slug}`);
  }
  return (
    <Coque langue={langue} traduction="/" large>
      <div className="atlas-haut">
        <div className="atlas-texte">
          <h1 className="question">{d.site.titreAccueil}</h1>
          {/* The site's structured data (D.7): its name and its home page, a script that is never executed. */}
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSite(origineDuSite(), langue) }} />
          <ChiffreTitre c={chiffres} langue={langue} sousChiffres={false} />
          <Demarche langue={langue} />
        </div>
        <div className="atlas-globe-bloc">
          <div className="atlas-globe">
            <Globe fils={fils} origine={origine} liens={liens} poster={poster} langue={langue} />
          </div>
          <p className="releve-note">{d.globe.honnetete}</p>
          <details className="atlas-lire">
            <summary>{d.globe.lireTitre}</summary>
            <p>{d.globe.lire}</p>
          </details>
        </div>
        <div className="atlas-recherche">
          <Recherche langue={langue} />
        </div>
      </div>
      <Entrees
        langue={langue}
        cles={["ministeres", "societes", "territoires", "demarches", "pays", "donnees"]}
        classe="entrees-grille"
      />
      <SousChiffres c={chiffres} langue={langue} />
      <section className="releve" aria-labelledby="atlas-tableau">
        <h2 id="atlas-tableau">{t.tableau}</h2>
        <p className="releve-note">{t.tableauBase}</p>
        <table className="releve-table" aria-labelledby="atlas-tableau">
          <thead>
            <tr>
              <th scope="col">{t.colonnes.pays}</th>
              <th scope="col" className="nombre">
                {t.colonnes.domaines}
              </th>
              <th scope="col">{t.colonnes.categorie}</th>
            </tr>
          </thead>
          <tbody>
            {fils.map((f) => {
              const lien = liens[f.code];
              return (
                <tr key={f.code}>
                  <th scope="row">
                    {lien === undefined ? (
                      <Valeur texte={f.nom} />
                    ) : (
                      <Link href={lien} prefetch={false}>
                        <Valeur texte={f.nom} />
                      </Link>
                    )}
                  </th>
                  <td className="nombre valeur">{nombre(f.sites)}</td>
                  <td className={f.horsUE ? "hors-ue" : undefined}>{f.horsUE ? t.horsUE : t.dansUE}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="releve" aria-labelledby="atlas-limites">
        <h2 id="atlas-limites">{t.limites.titre}</h2>
        <p>{t.limites.montre}</p>
        <p>
          {t.limites.neMontrePas}
          <Link href={chemin(langue, "/methode#ce-que-sovermap-montre")} prefetch={false}>
            {t.limites.lien}
          </Link>
          {t.limites.fin}
        </p>
      </section>
    </Coque>
  );
}
