// A small published state for the end-to-end tests of the full site (D.8), written by the collection's own publication
// code (pipeline/publication.ts: fragments, indexes, figures, checksums), so that it always has the real format:
// made-up domains under .example (RFC 2606), documentation AS numbers (RFC 5398), no person, no network. Two domains are
// named after real sites, since only a site of the list that people look for has a page in the engines' index
// (lib/a-l-index.ts): what is said of them here is made up like the rest, and never published.
//   npx tsx scripts/donnees-essai.ts <dossier>
// The site reads it instead of GitHub when SOVERMAP_DONNEES_LOCALES names that folder (lib/donnees/lecture.ts; never on
// Vercel).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  chiffres,
  type EnregistrementDomaine,
  type EnregistrementNom,
  type Etat,
  fragments,
  index,
  jsonStable,
  seau,
  sha256,
} from "../pipeline/publication";
import { repartitionDe } from "../pipeline/territoires-index";

const [dossier] = process.argv.slice(2);
if (dossier === undefined) throw new Error("usage : npx tsx scripts/donnees-essai.ts <dossier>");

const DATE_ESSAI = "2026-11-21";
const MINISTERE = "00000000-0000-4000-8000-000000000001";
/** A second made-up ministry, for « Comparer deux ministères » (E.3): it shares one domain with the first. */
const MINISTERE_2 = "00000000-0000-4000-8000-000000000002";

/** The AS of each made-up company: the CDN's, the relay's (an American subsidiary of a French group), the host's. */
const AS_DE: Readonly<Record<string, number>> = { "cdn-us": 64500, "relais-us": 64501, "imperva-inc": 64502 };
const asDe = (societe: string | null) => (societe === null ? 64496 : (AS_DE[societe] ?? 64496));

const nom = (
  n: string,
  domaine: string,
  societe: string | null,
  role: "hébergé par" | "diffusé par",
  categorie: EnregistrementNom["categorie"],
): EnregistrementNom => ({
  nom: n,
  domaine,
  provenances: ["dinum:2026-11-19"],
  types: [],
  etat: "ok",
  echec: null,
  cname: role === "diffusé par" ? [`${domaine}.cdn.example`] : [],
  dnssec: false,
  familleEnEchec: null,
  reseaux: [{ as: asDe(societe), plage: "192.0.2.0-192.0.2.255", niveau: "confirmé" }],
  cdn: role === "diffusé par" ? { id: "cloudflare", methode: "cname" } : null,
  exploitants:
    societe === null
      ? []
      : [{ role, societe, preuve: `AS${asDe(societe)}`, niveau: "probable", niveauSociete: "probable" }],
  categorie,
  horsUE: categorie === "hors d'Europe" ? true : categorie === "non déterminé" ? null : false,
  niveau: "probable",
  controle: { resolveur: "quad9", accord: true },
});

const domaine = (d: string, perimetre: "État" | "hors État", ministeres: string[]): EnregistrementDomaine => ({
  domaine: d,
  nomWeb: `www.${d}`,
  perimetre,
  raisons: perimetre === "État" ? ["dila"] : [],
  plateforme: false,
  organismes: ministeres.length,
  ministeres,
  noms: 2,
  zone: { etat: "ok", echec: null, ns: [`ns1.${d}`, `ns2.${d}`], soa: `ns1.${d}`, ds: false, caa: [] },
  serveursDeNoms: { hotes: [], categorie: "France", horsUE: false, niveau: "probable" },
  messagerie: {
    etat: "aucun",
    mx: [],
    hotes: [],
    categorie: "non déterminé",
    horsUE: null,
    niveau: "non déterminé",
    spf: null,
  },
});

const etat: Etat = {
  domaines: new Map([
    ["service.example", domaine("service.example", "État", [MINISTERE])],
    ["nuage.example", domaine("nuage.example", "État", [MINISTERE])],
    ["relais.gouv.fr", domaine("relais.gouv.fr", "État", [MINISTERE, MINISTERE_2])],
    ["impots.gouv.fr", domaine("impots.gouv.fr", "État", [])],
    ["senat.fr", domaine("senat.fr", "État", [])],
    ["mairie.example", domaine("mairie.example", "hors État", [])],
    ["bouclier.example", domaine("bouclier.example", "hors État", [])],
    ["panne.example", domaine("panne.example", "hors État", [])],
    ["nompanne.example", domaine("nompanne.example", "hors État", [])],
  ]),
  noms: new Map([
    ["www.service.example", nom("www.service.example", "service.example", "hebergeur-fr", "hébergé par", "France")],
    ["www.nuage.example", nom("www.nuage.example", "nuage.example", "cdn-us", "diffusé par", "hors d'Europe")],
    // The Imperva case (rule C2-4): served by an American subsidiary of a French group, « hors d'Europe » by its seat.
    ["www.relais.gouv.fr", nom("www.relais.gouv.fr", "relais.gouv.fr", "relais-us", "hébergé par", "hors d'Europe")],
    ["www.impots.gouv.fr", nom("www.impots.gouv.fr", "impots.gouv.fr", "hebergeur-fr", "hébergé par", "France")],
    ["www.senat.fr", nom("www.senat.fr", "senat.fr", "hebergeur-fr", "hébergé par", "France")],
    ["www.mairie.example", nom("www.mairie.example", "mairie.example", null, "hébergé par", "non déterminé")],
    // A company outside Europe whose parent is unknown: « hors d'Europe » whatever that parent, but no retained seat.
    [
      "www.bouclier.example",
      nom("www.bouclier.example", "bouclier.example", "imperva-inc", "hébergé par", "hors d'Europe"),
    ],
    ["www.panne.example", nom("www.panne.example", "panne.example", null, "hébergé par", "non déterminé")],
    ["www.nompanne.example", nom("www.nompanne.example", "nompanne.example", null, "hébergé par", "non déterminé")],
  ]),
};

// Made-up data: never « published », as their etat.json says (pipeline/citer.ts).
const figures = chiffres(etat, "0.2.1", DATE_ESSAI, false);
// The figures' history (agregats/historique.json, its real format), for the Quality page's section: a day measured with
// other rules (never shown), the day the new rules began, and the day: two comparable days, the first of them the
// 20/11/2026, and a sentence that says the days before are left out.
const veille = { perimetre: "État", domaines: 6, horsUEConfirme: 0, horsUEProbable: 0, nonDetermine: 2 };
const historique = {
  jours: [
    {
      date: "2026-11-19",
      methode: "0.2.0",
      reglesChangees: false,
      chiffreTitre: { ...veille, auMoinsPourcent: 0, probablePourcent: 0, nonDeterminePourcent: 33.3 },
    },
    {
      date: "2026-11-20",
      methode: "0.2.1",
      reglesChangees: true,
      chiffreTitre: {
        ...veille,
        horsUEConfirme: 2,
        auMoinsPourcent: 33.3,
        probablePourcent: 0,
        nonDeterminePourcent: 33.3,
      },
      // Two sites counted by their proofs alone: they moved the figure, and the site says so.
      parLesPreuves: { gagnes: 2, perdus: 0 },
    },
    { date: DATE_ESSAI, methode: "0.2.1", reglesChangees: false, chiffreTitre: figures["chiffreTitre"] },
  ],
};

const fichiers = new Map<string, string>([
  ...fragments("noms", etat.noms),
  ...fragments("domaines", etat.domaines),
  ...index(etat, {
    as: new Map([
      [64496, { description: "EXEMPLE-HEBERGEUR", paysEnregistrement: "FR", titulaire: "Hébergeur Exemple SAS" }],
      [64500, { description: "EXEMPLE-CDN", paysEnregistrement: "US", titulaire: "CDN Exemple, Inc." }],
      [64501, { description: "EXEMPLE-RELAIS", paysEnregistrement: "US", titulaire: "Relais Exemple, Inc." }],
      [64502, { description: "EXEMPLE-BOUCLIER", paysEnregistrement: "IL", titulaire: "Štít Exemple Ltd" }],
    ]),
    societes: new Map([
      [
        "hebergeur-fr",
        {
          maillons: [],
          controle: null,
          nom: "Hébergeur Exemple",
          pays: "FR",
          mere: "hebergeur-fr",
          paysMere: "FR",
          paysRetenu: "FR",
          categorie: "France",
        },
      ],
      [
        "cdn-us",
        {
          maillons: [],
          controle: null,
          nom: "CDN Exemple, Inc.",
          pays: "US",
          mere: "cdn-us",
          paysMere: "US",
          paysRetenu: "US",
          categorie: "hors d'Europe",
        },
      ],
      [
        "relais-us",
        {
          maillons: [{ cle: "groupe-fr", nom: "Groupe Exemple SA", pays: "FR" }],
          controle: null,
          nom: "Relais Exemple, Inc.",
          pays: "US",
          mere: "groupe-fr",
          paysMere: "FR",
          paysRetenu: "US",
          categorie: "hors d'Europe",
        },
      ],
      [
        // A real key, for it took the place of an older one: the old address must lead to it (lib/donnees/societes-remplacees.ts).
        // Its name holds a letter of the second half of the fonts (components/design/PageEntiere.tsx).
        "imperva-inc",
        {
          maillons: [],
          controle: null,
          nom: "Štít Exemple Ltd",
          pays: "IL",
          mere: null,
          paysMere: null,
          paysRetenu: null,
          categorie: "hors d'Europe",
        },
      ],
      [
        "groupe-fr",
        {
          maillons: [],
          controle: null,
          nom: "Groupe Exemple SA",
          pays: "FR",
          mere: "groupe-fr",
          paysMere: "FR",
          paysRetenu: "FR",
          categorie: "France",
        },
      ],
    ]),
    organismes: new Map([
      [MINISTERE, { nom: "Ministère de l’Exemple", sigle: null, ministere: null }],
      [MINISTERE_2, { nom: "Ministère du Second Exemple", sigle: null, ministere: null }],
    ]),
    organismesDe: new Map(),
    // Three made-up démarches (C.8, D.2): one on a measured name, one on a name the day does not measure, one without
    // an online address.
    demarches: {
      edition: 15,
      periode: "octobre 2026",
      publiee: "2026-10-20",
      demarches: [
        {
          id: "115",
          nom: "Déclarer un exemple",
          perimetre: "Ministère de l’Exemple",
          administration: "DEX",
          volumeTotal: 1_200_000,
          volumeEnLigne: 900_000,
          hote: "www.service.example",
          domaine: "service.example",
        },
        {
          id: "1764",
          nom: "Demander un document d’exemple",
          perimetre: "Ministère de l’Exemple",
          administration: null,
          volumeTotal: 45_000,
          volumeEnLigne: null,
          hote: "demarche.ailleurs.example",
          domaine: "ailleurs.example",
        },
        {
          id: "2001",
          nom: "Une démarche sans adresse",
          perimetre: "Ministère de l’Exemple",
          administration: null,
          volumeTotal: null,
          volumeEnLigne: null,
          hote: null,
          domaine: null,
        },
      ],
    },
  }),
  ["agregats/chiffres.json", `${jsonStable(figures)}\n`],
  ["agregats/historique.json", `${jsonStable(historique)}\n`],
  [
    `journal/${DATE_ESSAI.slice(0, 4)}/${DATE_ESSAI.slice(5, 7)}/${DATE_ESSAI}.json`,
    `${jsonStable({ date: DATE_ESSAI, etatInitial: true, reglesChangees: false, changements: [] })}\n`,
  ],
  // The day of the new rules (the history above): no certain move, but they moved the figure, which the journal says.
  [
    "journal/2026/11/2026-11-20.json",
    `${jsonStable({
      date: "2026-11-20",
      etatInitial: false,
      reglesChangees: true,
      certainsSeulement: true,
      changements: [],
    })}\n`,
  ],
]);
// index/domaines.json, until the collection's own index writes it (its branch merges after the second day): every
// domain, with 1 for the « État » perimeter, in the published format.
if (!fichiers.has("index/domaines.json")) {
  const domaines = [...etat.domaines.values()]
    .map((d) => [d.domaine, d.perimetre === "État" ? 1 : 0] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  fichiers.set("index/domaines.json", `${jsonStable({ domaines })}\n`);
}
// The territories' index (D.2), until the collection's own writes it (pipeline/territoires-index.ts), in its published
// format, with the répartition of each territory's domains counted by the collection's own function. Ille-et-Vilaine has
// enough domains to be coloured (a commune with the town hall's site, 22 made-up communes, a made-up group of communes);
// Morbihan (Bretagne) and Guadeloupe (an overseas département, its own région) have too few: hatched on the map.
type DomaineEssai = {
  domaine: string;
  categorie: EnregistrementNom["categorie"];
  horsUE: boolean | null;
  repond: boolean;
};
const listeTerritoire = (d: string): DomaineEssai[] => {
  const web = etat.noms.get(`www.${d}`);
  return [{ domaine: d, categorie: web?.categorie ?? "non déterminé", horsUE: web?.horsUE ?? null, repond: true }];
};
const domaineEssai = (domaine: string, horsUE: boolean): DomaineEssai => ({
  domaine,
  categorie: horsUE ? "hors d'Europe" : "France",
  horsUE,
  repond: true,
});
const communeEssai = (code: string, nom: string, domaines: DomaineEssai[]) => ({ code, nom, domaines });
// Five of the 22 communes are served from outside the EU.
const communesDu35 = [
  communeEssai("35238", "Rennes", listeTerritoire("mairie.example")),
  ...Array.from({ length: 22 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return communeEssai(`359${n}`, `Commune Exemple ${n}`, [domaineEssai(`commune-${n}.example`, i < 5)]);
  }),
];
const groupementsDu35 = [{ nom: "Métropole Exemple", siren: "200000001", domaines: listeTerritoire("nuage.example") }];
const communesDu56 = [communeEssai("56260", "Vannes", [domaineEssai("vannes.example", false)])];
const communesDu971 = [communeEssai("97105", "Basse-Terre", [domaineEssai("basse-terre.example", true)])];
// An overseas collectivity that the base map does not draw (no shape, no région): its commune is found by the search all the same.
const communesDu977 = [communeEssai("97701", "Gustavia", [domaineEssai("gustavia.example", false)])];
const domainesDe = (communes: { domaines: DomaineEssai[] }[], groupements: { domaines: DomaineEssai[] }[] = []) => [
  ...communes.flatMap((c) => c.domaines),
  ...groupements.flatMap((g) => g.domaines),
];
/** `sites`: how many of them the made-up host serves, alone at the head; none when it is not given. */
const premierEssai = (sites: number) => ({ premier: { exploitant: "hebergeur-fr", sites } });
const territoireEssai = (domaines: DomaineEssai[], sites?: number) => ({
  domaines: domaines.length,
  repartition: repartitionDe(domaines),
  ...(sites === undefined ? {} : premierEssai(sites)),
});
const domainesDu35 = domainesDe(communesDu35, groupementsDu35);
const domainesDu56 = domainesDe(communesDu56);
const domainesDu971 = domainesDe(communesDu971);
const domainesDu977 = domainesDe(communesDu977);
if (!fichiers.has("index/territoires.json")) {
  fichiers.set(
    "index/territoires.json",
    `${jsonStable({
      ...premierEssai(15),
      regions: {
        "01": { nom: "Guadeloupe", ...territoireEssai(domainesDu971), conseil: [] },
        "53": { nom: "Bretagne", ...territoireEssai([...domainesDu35, ...domainesDu56], 15), conseil: [] },
      },
      departements: {
        "35": { nom: "Ille-et-Vilaine", region: "53", ...territoireEssai(domainesDu35, 14), conseil: [] },
        "56": { nom: "Morbihan", region: "53", ...territoireEssai(domainesDu56), conseil: [] },
        "971": { nom: "Guadeloupe", region: "01", ...territoireEssai(domainesDu971), conseil: [] },
        "977": { nom: "Saint-Barthélemy", region: null, ...territoireEssai(domainesDu977), conseil: [] },
      },
      groupements: { "200000001": "35" },
    })}
`,
  );
  for (const [code, communes, groupements] of [
    ["35", communesDu35, groupementsDu35],
    ["56", communesDu56, []],
    ["971", communesDu971, []],
    ["977", communesDu977, []],
  ] as const) {
    fichiers.set(
      `index/territoires/${code}.json`,
      `${jsonStable({ departement: code, conseil: [], communes, groupements })}
`,
    );
  }
}
// The globe's countries (index/pays.json): France and the United States come from the domains above. Austria, with one
// « État » domain, crowds Europe a little, as the published data does: its plate has to share the room with France's
// while the globe is at rest (e2e-site/globe.spec.ts). One country only: the other tests of the globe aim at its canvas.
const paysDuGlobe = JSON.parse(fichiers.get("index/pays.json") ?? "{}") as Record<
  string,
  { domaines: number; domainesEtat: number }
>;
paysDuGlobe["AT"] ??= { domaines: 1, domainesEtat: 1 };
fichiers.set("index/pays.json", `${jsonStable(paysDuGlobe)}\n`);
// A domain whose record cannot be read: its file is altered after its checksum was taken, so that the reader finds
// it unreadable, with no copy of the day before. Its Radiographie must answer an error, never a page that Vercel's
// CDN would keep (lib/donnees/indisponible.ts, D.4). Its bucket holds no other domain of the state.
const [hautPanne, basPanne] = seau("panne.example").split("/");
const fichierPanne = `domaines/${hautPanne}/${basPanne}.json`;
if ([...etat.domaines.keys()].some((d) => d !== "panne.example" && seau(d) === seau("panne.example"))) {
  throw new Error("données d'essai : panne.example partage son fichier avec un autre domaine");
}
fichiers.set(fichierPanne, `${fichiers.get(fichierPanne) ?? ""} `);
// A domain whose own record reads, but not its web name's: its Radiographie must answer an error too, never its layers
// « non déterminé » as facts. Its web name's bucket holds no other name of the state.
const [hautNomPanne, basNomPanne] = seau("www.nompanne.example").split("/");
const fichierNomPanne = `noms/${hautNomPanne}/${basNomPanne}.json`;
if ([...etat.noms.keys()].some((n) => n !== "www.nompanne.example" && seau(n) === seau("www.nompanne.example"))) {
  throw new Error("données d'essai : www.nompanne.example partage son fichier avec un autre nom");
}
fichiers.set(fichierNomPanne, `${fichiers.get(fichierNomPanne) ?? ""} `);
const sommes = Object.fromEntries(
  [...fichiers]
    .filter(([c]) => /^(noms|domaines)\/[0-9a-f]{2}\/sommes\.json$/.test(c) || /^(index|agregats|journal)\//.test(c))
    .map(([c, texte]) => [c, sha256(texte)])
    .sort(([a], [b]) => ((a ?? "") < (b ?? "") ? -1 : 1)),
);
fichiers.set(
  "etat.json",
  `${jsonStable({
    statut: "preparation",
    avertissement: "Données d'essai, inventées.",
    date: DATE_ESSAI,
    jours: 1,
    collecte: { debut: `${DATE_ESSAI}T18:00:00.000Z`, fin: `${DATE_ESSAI}T21:00:00.000Z` },
    versions: { regles: { listes: ["2026-11-19"], as: "0.2", societes: "0.2", cdn: "0.2", methode: "0.2.1" } },
    sources: [
      { id: "iptoasn", fiche: 18, etat: "du jour", date: `${DATE_ESSAI}T00:00:00.000Z`, ageJours: 0 },
      { id: "ris-ipv4", fiche: 19, etat: "du jour", date: `${DATE_ESSAI}T00:00:00.000Z`, ageJours: 0 },
    ],
    journal: { etatInitial: true, reglesChangees: false, changements: 0 },
    sommes,
  })}\n`,
);
for (const [chemin, texte] of fichiers) {
  const cible = path.join(dossier, chemin);
  mkdirSync(path.dirname(cible), { recursive: true });
  writeFileSync(cible, texte);
}
console.log(`données d'essai : ${fichiers.size} fichiers écrits dans ${dossier}`);
