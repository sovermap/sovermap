// The rhythm of the pages on a real build (DESIGN.md § 3): about ten pages of each family, the longest and the shortest among
// them, in both languages, at the widths of computers and of phones. Says what does not keep the rule, page by page.
//   npx tsx scripts/design/rythme.ts [--largeurs 1366,432] [--pages /methode,/en] [--voisinages]
// --voisinages also lists every kind of neighbours and of lists with the spaces found. The build of this folder is served at ORIGINE.
import { readFileSync, statSync } from "node:fs";
import type { Browser } from "@playwright/test";
import { ecartsDuRythme, releverLeRythme, TELEPHONE_JUSQU_A, type Rythme } from "../lib/rythme";
import { adresse, AIDE_TSX, lancerEdge, option } from "./commun";

const LARGEURS = [1366, 1707, 1920, 2560, 360, 393, 412, 432];
/** Pages of a family that are opened: the longest, the shortest, and the others spread between them. */
const PAR_FAMILLE = 10;
const OUVERTES_ENSEMBLE = 8;

/** The family of a page: its language and the first part of its address. */
const famille = (route: string) => /^(\/en(?=\/|$))?(\/[^/]*)?/.exec(route)?.[0] ?? route;

function exemples(): string[] {
  const { routes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8")) as {
    routes: Record<string, { routeType?: string }>;
  };
  const familles = new Map<string, { route: string; poids: number }[]>();
  for (const [route, { routeType }] of Object.entries(routes)) {
    if (route.startsWith("/_") || routeType === "route") continue;
    const taille = statSync(`.next/server/app${route === "/" ? "/index" : route}.html`, {
      throwIfNoEntry: false,
    })?.size;
    if (taille === undefined) continue;
    const texte = route.split("/").length === (route.startsWith("/en/") ? 3 : 2);
    // The pages with an address of one word are each their own family; the others go by family.
    const cle = texte ? route : `${famille(route)}/…`;
    familles.set(cle, [...(familles.get(cle) ?? []), { route, poids: taille }]);
  }
  return [...familles.values()].flatMap((pages) => {
    const tri = pages.sort((a, b) => a.poids - b.poids).map((p) => p.route);
    if (tri.length <= PAR_FAMILLE) return tri;
    return Array.from(
      { length: PAR_FAMILLE },
      (_, i) => tri[Math.round((i * (tri.length - 1)) / (PAR_FAMILLE - 1))] ?? "",
    );
  });
}

type Mesure = { page: string; largeur: number; rythme: Rythme };

async function mesurer(navigateur: Browser, pages: string[], largeurs: number[]): Promise<Mesure[]> {
  const mesures: Mesure[] = [];
  const taches = pages.flatMap((page) =>
    [true, false].map((telephone) => ({
      page,
      telephone,
      largeurs: largeurs.filter((l) => l <= TELEPHONE_JUSQU_A === telephone),
    })),
  );
  await Promise.all(
    Array.from({ length: OUVERTES_ENSEMBLE }, async () => {
      for (let t = taches.shift(); t !== undefined; t = taches.shift()) {
        const [premiere] = t.largeurs;
        if (premiere === undefined) continue;
        const contexte = await navigateur.newContext({
          viewport: { width: premiere, height: 900 },
          ...(t.telephone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
          bypassCSP: true,
        });
        await contexte.addInitScript(AIDE_TSX);
        const page = await contexte.newPage();
        const reponse = await page.goto(adresse(t.page), { waitUntil: "load" });
        if (reponse?.status() !== 200) throw new Error(`${t.page} : ${reponse?.status()}`);
        // The band of late data is there or not with the hour of the build: it is not part of the page's drawing.
        await page.addStyleTag({ content: ".fraicheur-retard { display: none !important; }" });
        await page.evaluate(() => document.fonts.ready);
        for (const largeur of t.largeurs) {
          await page.setViewportSize({ width: largeur, height: 900 });
          await page.evaluate(() => new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite))));
          mesures.push({ page: t.page, largeur, rythme: await page.evaluate(releverLeRythme) });
        }
        await contexte.close();
      }
    }),
  );
  return mesures;
}

/** Every kind of neighbours, then every kind of list, with the spaces found and where. */
function direLesVoisinages(mesures: Mesure[]): void {
  for (const telephone of [false, true]) {
    const sortes = new Map<string, Map<number, { n: number; exemple: string }>>();
    for (const m of mesures.filter((x) => x.largeur <= TELEPHONE_JUSQU_A === telephone))
      for (const v of m.rythme.voisins) {
        const cle = `${v.avant} → ${v.apres}`;
        const ecarts = sortes.get(cle) ?? new Map<number, { n: number; exemple: string }>();
        const ecart = Math.round(v.ecart);
        const vu = ecarts.get(ecart) ?? { n: 0, exemple: `${m.page} à ${m.largeur} px, ${v.noms}` };
        ecarts.set(ecart, { ...vu, n: vu.n + 1 });
        sortes.set(cle, ecarts);
      }
    console.log(`\n${telephone ? "Au téléphone" : "À l’ordinateur"} : ${sortes.size} voisinages`);
    for (const [cle, ecarts] of [...sortes].sort(([a], [b]) => a.localeCompare(b, "fr")))
      for (const [ecart, { n, exemple }] of [...ecarts].sort(([, a], [, b]) => b.n - a.n))
        console.log(`  ${cle} : ${ecart} px, ${n} fois (${exemple})`);
    const listes = new Map<string, { n: number; exemple: string }>();
    for (const m of mesures.filter((x) => x.largeur <= TELEPHONE_JUSQU_A === telephone))
      for (const r of m.rythme.rangs) {
        const cle = `${r.sorte}, ${r.nom} : ses lignes à ${r.ecarts.join(", ")} px`;
        const vu = listes.get(cle) ?? { n: 0, exemple: `${m.page} à ${m.largeur} px` };
        listes.set(cle, { ...vu, n: vu.n + 1 });
      }
    for (const [cle, { n, exemple }] of [...listes].sort(([a], [b]) => a.localeCompare(b, "fr")))
      console.log(`  ${cle}, ${n} fois (${exemple})`);
  }
}

const largeurs = option("largeurs")?.split(",").map(Number) ?? LARGEURS;
const pages = option("pages")?.split(",") ?? exemples();
const navigateur = await lancerEdge();
const mesures = await mesurer(navigateur, pages, largeurs);
await navigateur.close();
if (process.argv.includes("--voisinages")) direLesVoisinages(mesures);

/** What is said, and the pages where it is seen: the same fault on a hundred pages is one line. */
const fautes = new Map<string, string[]>();
for (const { page, largeur, rythme } of mesures)
  for (const { quoi, ou } of ecartsDuRythme(rythme, largeur <= TELEPHONE_JUSQU_A))
    fautes.set(quoi, [...(fautes.get(quoi) ?? []), `${page} à ${largeur} px, ${ou}`]);
for (const [faute, ou] of [...fautes].sort(([, a], [, b]) => b.length - a.length))
  console.log(`${faute}\n    ${ou.length} fois : ${ou.slice(0, 3).join(" ; ")}`);
console.log(
  `\n${pages.length} pages, ${mesures.length} relevés : ${fautes.size === 0 ? "un seul rythme" : `${fautes.size} écarts`}`,
);
process.exitCode = fautes.size === 0 ? 0 : 1;
