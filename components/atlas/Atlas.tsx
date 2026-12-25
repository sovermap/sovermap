import { Coque } from "@/components/coque/Coque";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { Lien } from "@/components/texte/Lien";
import { Valeur } from "@/components/texte/Valeur";
import { type Chiffres, filsDe, lireChiffres, origineDe } from "@/lib/donnees/atlas";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireIndexPays, slugDuCode } from "@/lib/donnees/pays";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { Demarche } from "@/components/atlas/Demarche";
import { Globe, Recherche } from "@/components/atlas/code";
import { Entrees } from "@/components/atlas/Entrees";
import { jsonLdSite } from "@/lib/referencement";
import { origineDuSite } from "@/lib/site";
import { affiche } from "@/components/globe/affiche";
import type { Fil } from "@/components/globe/geo";
import { ecrireNoms, nommer } from "@/components/globe/noms";
import { terresDe } from "@/components/globe/terres";
import monde from "@/lib/carte/monde.json";
import { TitrePage } from "@/components/coque/TitrePage";

/** The lands, read once: the same for both languages and for every day. */
const TERRES = terresDe({
  pays: monde.pays.map((p) => [p.c, p.p] as const),
  cotes: monde.cotes,
  frontieres: monde.frontieres,
});

function ChiffreTitre({ c, langue }: { c: Chiffres; langue: Langue }) {
  const t = dictionnaire(langue).atlas;
  const { nombre, pourcent } = formats(langue);
  const pc = (n: number) => pourcent(n, 1);
  const titre = c.chiffreTitre;
  return (
    <section className="atlas-chiffre" aria-labelledby="atlas-chiffre">
      <TitrePage balise="p" classe="chiffre-titre" id="atlas-chiffre" horsUE={titre.auMoinsPourcent > 0}>
        {t.auMoins(pc(titre.auMoinsPourcent))}
      </TitrePage>
      <p className="atlas-definition">{t.definition(nombre(titre.domaines))}</p>
      <ul className="atlas-voisins">
        <li>{t.probable(pc(titre.probablePourcent))}</li>
        {titre.mereNonTrouveePourcent > 0 ? <li>{t.mereNonTrouvee(pc(titre.mereNonTrouveePourcent))}</li> : null}
        <li>{t.nonDetermine(pc(titre.nonDeterminePourcent))}</li>
      </ul>
    </section>
  );
}

/** The three other shares of the day (.gouv.fr, name servers, mail), under a title that says once what is counted. */
function Parts({ c, langue }: { c: Chiffres; langue: Langue }) {
  const d = dictionnaire(langue);
  const t = d.accueil.parts;
  const { nombre, pourcent } = formats(langue);
  const parts = (
    [
      [t.gouvFr, c.sousChiffreGouvFr, t.surSites],
      [t.serveursDeNoms, c.serveursDeNoms, t.surDomaines],
      [t.messagerie, c.messagerie, t.surDomaines],
    ] as const
  ).flatMap(([nom, chiffre, sur]) => (chiffre === null ? [] : [{ nom, chiffre, sur }]));
  if (parts.length === 0) return null;
  return (
    <section className="releve atlas-parts" aria-labelledby="atlas-parts">
      <h2 id="atlas-parts">{t.titre}</h2>
      <dl>
        {parts.map(({ nom, chiffre, sur }) => (
          <div key={nom}>
            <dt>{nom}</dt>
            <dd className="part">{d.atlas.auMoins(pourcent(chiffre.auMoinsPourcent, 1))}</dd>
            <dd className="part-base">{sur(nombre(chiffre.domaines))}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The countries that the globe does not name at rest, right under it, each a link to its page. */
function AutresPays({ pays, liens, langue }: { pays: readonly Fil[]; liens: Record<string, string>; langue: Langue }) {
  const d = dictionnaire(langue);
  const { nombre } = formats(langue);
  if (pays.length === 0) return null;
  return (
    <div className="pays-autres">
      <p id="pays-autres">{d.accueil.autresPays}</p>
      <ul className="pays-suite" role="list" aria-labelledby="pays-autres">
        {pays.map((f) => {
          const lien = liens[f.code];
          const contenu = (
            <>
              {f.nom} <b className={f.horsUE ? "hors-ue" : undefined}>{nombre(f.sites)}</b>
            </>
          );
          return (
            <li key={f.code} role="listitem">
              {lien === undefined ? <span className="nb">{contenu}</span> : <Lien href={lien}>{contenu}</Lien>}
            </li>
          );
        })}
      </ul>
    </div>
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
  const liens: Record<string, string> = {};
  for (const f of [origine, ...fils]) {
    const slug = slugDuCode(f.code);
    if (slug !== null) liens[f.code] = chemin(langue, `/pays/${slug}`);
  }
  // The globe's still image and the names in the sky, written here: the live scene takes the image's place unchanged.
  const noms = nommer(origine, fils, { nombre, domaines: (n) => d.globe.unite(nombre(n)) });
  const auCiel = new Set(noms.ordinateur.map((n) => n.code));
  const image = affiche(TERRES, origine, fils);
  return (
    <Coque langue={langue} entete={{ adresse: "/" }} large>
      <div className="atlas-haut">
        <h1 className="question">{d.site.titreAccueil}</h1>
        {/* The site's structured data (D.7): its name and its home page, a script that is never executed. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSite(origineDuSite(), langue) }} />
        <ChiffreTitre c={chiffres} langue={langue} />
        <Globe fils={fils} origine={origine} liens={liens} affiche={image} noms={ecrireNoms(noms)} langue={langue} />
        <div className="atlas-recherche">
          <Recherche langue={langue} />
        </div>
        <Demarche langue={langue} />
      </div>
      <AutresPays pays={fils.filter((f) => !auCiel.has(f.code))} liens={liens} langue={langue} />
      <Parts c={chiffres} langue={langue} />
      <Entrees langue={langue} cles={["ministeres", "societes", "territoires", "demarches", "pays", "donnees"]} />
      <section className="releve" aria-labelledby="atlas-tableau">
        <h2 id="atlas-tableau">{t.tableau}</h2>
        <p className="releve-note">{t.tableauBase}</p>
        <Fiche
          titre="atlas-tableau"
          colonnes="minmax(0,1fr) clamp(7rem,16vw,12rem) clamp(4.25rem,10vw,8rem)"
          entetes={[
            { nom: t.colonnes.pays },
            { nom: t.colonnes.domaines, sorte: "n" },
            { nom: t.colonnes.categorie, sorte: "s" },
          ]}
        >
          {/* France first: the start of every thread, whose figure the globe says too. */}
          {(origine.sites > 0 ? [origine, ...fils] : fils).map((f) => {
            const lien = liens[f.code];
            return (
              <tr key={f.code} role="row">
                <Nom>
                  {lien === undefined ? (
                    <Valeur texte={f.nom} />
                  ) : (
                    <Lien href={lien}>
                      <Valeur texte={f.nom} />
                    </Lien>
                  )}
                </Nom>
                <Case sorte="n">{nombre(f.sites)}</Case>
                <Case sorte={f.horsUE ? "s hors-ue" : "s"}>{f.horsUE ? d.fiche.horsUE : d.fiche.dansUE}</Case>
              </tr>
            );
          })}
        </Fiche>
      </section>
      <section className="releve" aria-labelledby="atlas-limites">
        <h2 id="atlas-limites">{t.limites.titre}</h2>
        <p>{t.limites.montre}</p>
        <p>
          {t.limites.neMontrePas}
          <Lien href={chemin(langue, "/methode#ce-que-sovermap-montre")}>{t.limites.lien}</Lien>
          {t.limites.fin}
        </p>
      </section>
    </Coque>
  );
}
