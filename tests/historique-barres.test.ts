// The figure's history on the Quality page (nothing on the home page): one bar for each comparable day, from zero.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HistoriqueBarres } from "@/components/historique/Barres";
import { lireSerie } from "@/lib/donnees/historique";
import { barresDe, effetsMontres, FENETRE_BARRES, graduationsDe, reperesDe } from "@/lib/donnees/historique-barres";

const jour = (date: string, auMoins: number, methode = "0.4", reglesChangees = false) => ({
  date,
  methode,
  reglesChangees,
  chiffreTitre: {
    auMoinsPourcent: auMoins,
    probablePourcent: 6,
    nonDeterminePourcent: 6,
    mereNonTrouveePourcent: 15,
    domaines: 1475,
  },
});
const jours = (...l: [string, number][]) => lireSerie({ jours: l.map(([d, v]) => jour(d, v)) }).jours;
// The text of some markup, read character by character: what is between « < » and « > » is left out.
function texte(html: string): string {
  let sortie = "";
  let dansBalise = false;
  for (const c of html) {
    if (c === "<") dansBalise = true;
    else if (c === ">") dansBalise = false;
    else if (!dansBalise) sortie += c;
  }
  return sortie.replace(/\s+/g, " ").trim();
}

/** As many days in a row, from 1 September 2026. */
const suite = (n: number, valeur: (i: number) => number = () => 10) =>
  jours(
    ...Array.from({ length: n }, (_, i): [string, number] => [
      new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
      valeur(i),
    ]),
  );

describe("barresDe", () => {
  it("part de zéro : un écart d'un dixième reste un écart d'un dixième, la plus haute barre remplit le dessin", () => {
    const [a, b] = barresDe(jours(["2026-12-02", 10.7], ["2026-12-04", 10.5]));
    expect(a?.hauteur).toBe(100);
    expect(b?.hauteur).toBeCloseTo((10.5 / 10.7) * 100, 1);
  });
  it("garde la place d'un jour absent : le temps n'est jamais resserré, rien ne la comble", () => {
    const l = barresDe(jours(["2026-12-02", 10.7], ["2026-12-05", 10.5], ["2026-12-06", 10.6]));
    expect(l.map((b) => b.place)).toEqual([0, 3, 4]);
  });
  it("à 1, 2, 14, 30 et 60 jours : une barre par jour, à des pas égaux, jamais plus haute que le dessin", () => {
    for (const n of [1, 2, 14, 30, 60]) {
      const l = barresDe(suite(n, (i) => 5 + (i % 7)));
      expect(l.map((b) => b.place)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(Math.max(...l.map((b) => b.hauteur))).toBe(100);
      expect(Math.min(...l.map((b) => b.hauteur))).toBeGreaterThan(0);
    }
  });
  it("ne dessine que les derniers jours de la fenêtre", () => {
    const longue = Array.from({ length: FENETRE_BARRES + 5 }, (_, i): [string, number] => [
      new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
      10,
    ]);
    expect(barresDe(jours(...longue))).toHaveLength(FENETRE_BARRES);
  });
  it("une série vide : rien ; un chiffre à zéro : une barre de hauteur zéro, jamais NaN", () => {
    expect(barresDe([])).toEqual([]);
    expect(barresDe(jours(["2026-12-04", 0]))[0]?.hauteur).toBe(0);
  });
});

describe("effetsMontres : le cran d'un jour où les preuves ont fait bouger le chiffre", () => {
  const effet = (date: string, avant: number, apres: number, sites: number) => ({ date, avant, apres, sites });
  const cran = (l: Parameters<typeof barresDe>[0], ...effets: ReturnType<typeof effet>[]) =>
    barresDe(l, effets).map((b) => b.cran);

  it("est à la hauteur de la veille montrée, et dit si le chiffre est monté ou a baissé", () => {
    const l = jours(["2026-12-02", 10], ["2026-12-03", 12], ["2026-12-04", 11]);
    expect(cran(l, effet("2026-12-03", 10, 12, 29), effet("2026-12-04", 12, 11, 15))).toEqual([
      undefined,
      { hauteur: 83.33, monte: true },
      { hauteur: 100, monte: false },
    ]);
  });
  it("se lit sur les jours montrés, pas sur les chiffres de l'époque : la veille recalculée est plus haute", () => {
    // Published from 11.4 to 15.1; the day before, recomputed, is at 14.2: the rules make 2.8 points, the proofs the rest.
    const l = jours(["2026-12-23", 14.2], ["2026-12-24", 15.1]);
    const e = effet("2026-12-24", 11.4, 15.1, 54);
    expect(cran(l, e)[1]).toEqual({ hauteur: 94.04, monte: true });
    expect(effetsMontres(l, [e]).get("2026-12-24")).toMatchObject({ avantMontre: 14.2, apresMontre: 15.1 });
  });
  it("ne se dessine pas quand l'écart montré vient surtout des règles, ou quand il n'y a plus d'écart", () => {
    // 54 sites are 3.7 points; the day before, recomputed, already has 3.6 of them: what is left is not the proofs'.
    expect(cran(jours(["2026-12-23", 15], ["2026-12-24", 16]), effet("2026-12-24", 11.4, 16, 54))).toEqual([
      undefined,
      undefined,
    ]);
    expect(cran(jours(["2026-12-23", 15.1], ["2026-12-24", 15.1]), effet("2026-12-24", 11.4, 15.1, 54))[1]).toBe(
      undefined,
    );
  });
  it("ne se dessine pas quand la veille n'est pas montrée, ou quand le jour ne l'est pas", () => {
    const l = jours(["2026-12-02", 10], ["2026-12-03", 12]);
    expect(cran(l, effet("2026-12-02", 8, 10, 29), effet("2026-12-09", 12, 14, 29))).toEqual([undefined, undefined]);
  });
});

describe("l'échelle et les dates du graphique", () => {
  it("écrit zéro et trois valeurs rondes au plus, jamais au-dessus de la plus haute barre", () => {
    expect(graduationsDe(15.1)).toEqual([0, 5, 10, 15]);
    expect(graduationsDe(3.2)).toEqual([0, 1, 2, 3]);
    expect(graduationsDe(0)).toEqual([0]);
    for (let haut = 0.5; haut <= 100; haut += 0.5) {
      const l = graduationsDe(haut);
      expect(l.length, String(haut)).toBeLessThanOrEqual(4);
      expect(Math.max(...l), String(haut)).toBeLessThanOrEqual(haut);
    }
  });
  it("date toujours le dernier jour, à pas égaux, huit dates au plus et cinq au téléphone", () => {
    expect(reperesDe([])).toEqual([]);
    for (const n of [1, 2, 5, 14, 30, 60]) {
      const l = reperesDe(barresDe(suite(n)));
      expect(l.at(-1)?.place, String(n)).toBe(n - 1);
      expect(l.length, String(n)).toBeLessThanOrEqual(8);
      expect(l.filter((d) => !d.large).length, String(n)).toBeLessThanOrEqual(5);
      expect(new Set(l.slice(1).map((d, i) => d.place - (l[i]?.place ?? 0))).size, String(n)).toBeLessThanOrEqual(1);
    }
    // A date is the calendar's own, even on a day that has no bar.
    const troue = reperesDe(barresDe(jours(["2026-12-02", 10], ["2026-12-04", 11])));
    expect(troue.map((d) => d.date)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
  });
});

describe("HistoriqueBarres", () => {
  const serie = lireSerie({
    jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)],
    exclus: [{ date: "2026-12-01" }],
  });
  it("écrit le chiffre du dernier jour, la liste des jours pour les lecteurs d'écran et la phrase, sans tableau ni légende", () => {
    const html = renderToStaticMarkup(HistoriqueBarres({ serie, langue: "fr" }));
    const t = texte(html);
    expect(t).toContain("Le chiffre dans le temps");
    expect(t).toContain("10,5 %au moins, le 4 décembre 2026");
    expect(t).toContain("2 décembre 2026 : au moins 10,7 %");
    expect(t).toContain("Ceux d’avant le 2 décembre 2026 ne les suivent pas et ne sont pas montrés.");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/<table|<legend|pattern|stroke-dasharray/);
    expect(html.match(/class="hist-jour"/g)).toHaveLength(2);
  });
  it("en anglais", () => {
    const t = texte(renderToStaticMarkup(HistoriqueBarres({ serie, langue: "en" })));
    expect(t).toContain("The figure over time");
    expect(t).toContain("10.5%at least, on 4 December 2026");
  });
  it("dit chaque jour où les preuves ont fait bouger le chiffre, avant de dire quels jours sont recalculés", () => {
    const effets = [
      // Older than the days that the bars can cover, or later than the last one shown: the journal still says it.
      { date: "2026-09-01", avant: 1, apres: 9, sites: 80 },
      { date: "2026-12-02", avant: 9.1, apres: 10.7, sites: 24 },
      { date: "2026-12-04", avant: 10.7, apres: 10.5, sites: 4 },
      { date: "2026-12-05", avant: 10.5, apres: 20, sites: 140 },
    ];
    const rejoues = { nombre: 1, premier: "2026-12-02", dernier: "2026-12-02" };
    const de = (langue: "fr" | "en") =>
      texte(renderToStaticMarkup(HistoriqueBarres({ serie: { ...serie, rejoues }, effets, langue })));
    const phrases = [
      "Le 2 décembre 2026, le chiffre de l’accueil est monté de 9,1 % à 10,7 %, surtout parce que 24 sites de plus sont confirmés par deux sources. Aucun de ces sites n’a changé d’exploitant : c’est la preuve qui est nouvelle.",
      "Le 4 décembre 2026, le chiffre de l’accueil a baissé de 10,7 % à 10,5 %, surtout parce que quatre sites de moins sont confirmés par deux sources. Aucun de ces sites n’a changé d’exploitant : c’est la preuve qui est tombée.",
      "Sovermap a recalculé le 2 décembre 2026 avec la méthode et les tables d’aujourd’hui.",
    ];
    expect(de("fr")).toContain(phrases.slice(0, 2).join(""));
    expect(phrases.map((p) => de("fr").indexOf(p))).toEqual(
      phrases.map((p) => de("fr").indexOf(p)).toSorted((a, b) => a - b),
    );
    expect(de("fr").match(/chiffre de l’accueil/g)).toHaveLength(2);
    expect(de("en")).toContain(
      "On 2 December 2026, the home page’s figure rose from 9.1% to 10.7%, mainly because 24 more sites are confirmed by two sources. None of these sites changed operator: it is the evidence that is new.",
    );
    expect(de("en")).toContain(
      "fell from 10.7% to 10.5%, mainly because four fewer sites are confirmed by two sources.",
    );
  });
  it("dit une fois le mois et l'année de deux jours qui les partagent, et en lettres un petit nombre de jours", () => {
    const rejoues = { nombre: 13, premier: "2026-12-01", dernier: "2026-12-23" };
    const de = (langue: "fr" | "en") =>
      texte(renderToStaticMarkup(HistoriqueBarres({ serie: { ...serie, rejoues }, langue })));
    expect(de("fr")).toContain("Sovermap a recalculé 13 jours, du 1er au 23 décembre 2026, avec la méthode");
    expect(de("en")).toContain("Sovermap has recomputed 13 days, from 1 to 23 December 2026, with today’s method");
    expect(de("fr")).toContain("Sur les deux jours montrés, le chiffre est resté entre 10,5 % et 10,7 %.");
    expect(de("en")).toContain("Over the two days shown, the figure stayed between 10.5% and 10.7%.");
  });
  it("la méthode de la phrase est celle du fichier publié, jamais un numéro écrit à la main", () => {
    const s041 = lireSerie({ jours: [jour("2026-12-05", 10.4, "0.4.1"), jour("2026-12-06", 10.3, "0.4.1")] });
    expect(texte(renderToStaticMarkup(HistoriqueBarres({ serie: s041, langue: "fr" })))).toContain(
      "la même méthode (0.4.1)",
    );
    expect(texte(renderToStaticMarkup(HistoriqueBarres({ serie: s041, langue: "en" })))).toContain(
      "the same method (0.4.1)",
    );
  });
  it("un jour écarté entre deux jours gardés : la phrase ne dit pas « ceux d'avant » et ne date rien", () => {
    const s = lireSerie({
      jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)],
      exclus: [{ date: "2026-12-03" }],
    });
    const fr = texte(renderToStaticMarkup(HistoriqueBarres({ serie: s, langue: "fr" })));
    expect(fr).toContain(
      "Ces jours se comparent : ils suivent tous la même méthode (0.4) et les mêmes tables de sociétés et de réseaux. D’autres jours ne les suivent pas et ne sont pas montrés.",
    );
    expect(fr).not.toContain("Ceux d’avant");
    const en = texte(renderToStaticMarkup(HistoriqueBarres({ serie: s, langue: "en" })));
    expect(en).toContain(" Other days do not follow them and are not shown.");
    expect(en).not.toContain("days before");
  });
  it("des jours écartés avant et après : la phrase sans date les dit tous", () => {
    const s = lireSerie({
      jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)],
      exclus: [{ date: "2026-12-01" }, { date: "2026-12-03" }],
    });
    const fr = texte(renderToStaticMarkup(HistoriqueBarres({ serie: s, langue: "fr" })));
    expect(fr).toContain(" D’autres jours ne les suivent pas et ne sont pas montrés.");
    expect(fr).not.toContain("Ceux d’avant");
  });
  it("sans méthode dans le fichier : aucune parenthèse vide, avec deux jours comme avec un seul", () => {
    const deux = lireSerie({ jours: [jour("2026-12-02", 10.7, ""), jour("2026-12-04", 10.5, "")] });
    const un = lireSerie({ jours: [jour("2026-12-04", 10.5, "")] });
    for (const langue of ["fr", "en"] as const) {
      for (const serie of [deux, un]) {
        const t = texte(renderToStaticMarkup(HistoriqueBarres({ serie, langue })));
        expect(t).not.toMatch(/\(\s*\)|(méthode|method)\s*\)/);
      }
    }
    expect(texte(renderToStaticMarkup(HistoriqueBarres({ serie: deux, langue: "fr" })))).toContain(
      "ils suivent tous la même méthode et les mêmes tables de sociétés et de réseaux.",
    );
    expect(texte(renderToStaticMarkup(HistoriqueBarres({ serie: un, langue: "fr" })))).toContain(
      "Un seul jour est comparable pour l’instant.",
    );
    expect(texte(renderToStaticMarkup(HistoriqueBarres({ serie: un, langue: "en" })))).toContain(
      "Only one day can be compared for now.",
    );
  });
  it("un seul jour comparable : son chiffre sans graphique, une phrase qui le dit (et dit que les jours d'avant sont écartés)", () => {
    const unSeul = lireSerie({
      jours: [jour("2026-12-03", 10.4, "0.3.3", true), jour("2026-12-04", 10.5, "0.3.3", true)],
    });
    const html = renderToStaticMarkup(HistoriqueBarres({ serie: unSeul, langue: "fr" }));
    const t = texte(html);
    expect(t).toContain(
      "Un seul jour est comparable pour l’instant (méthode 0.3.3). Ceux d’avant suivent d’autres règles et ne sont pas montrés.",
    );
    expect(t).toContain("10,5 %au moins, le 4 décembre 2026");
    expect(t).not.toContain("10,4");
    expect(html.match(/class="hist-nombre"/g)).toHaveLength(1);
    expect(html).not.toContain("hist-jour");
    expect(texte(renderToStaticMarkup(HistoriqueBarres({ serie: unSeul, langue: "en" })))).toContain(
      "Only one day can be compared for now (method 0.3.3)",
    );
  });
  it("un seul jour qui n'a rien écarté : la phrase ne parle pas de jours d'avant", () => {
    const t = texte(
      renderToStaticMarkup(HistoriqueBarres({ serie: lireSerie({ jours: [jour("2026-12-04", 10.5)] }), langue: "fr" })),
    );
    expect(t).toContain("Un seul jour est comparable pour l’instant (méthode 0.4).");
  });
  it("à 90 jours : une barre par jour de la fenêtre, un chiffre écrit, rien d'autre", () => {
    const l = Array.from({ length: 90 }, (_, i): [string, number] => [
      new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
      10 + (i % 5) / 10,
    ]);
    const html = renderToStaticMarkup(
      HistoriqueBarres({ serie: lireSerie({ jours: l.map(([d, v]) => jour(d, v)) }), langue: "fr" }),
    );
    expect(html.match(/class="hist-jour"/g)).toHaveLength(FENETRE_BARRES);
    expect(html.match(/class="hist-nombre"/g)).toHaveLength(1);
  });
  it("un cran a toujours ses mots, et la phrase dit aussi ce que montrent les jours recalculés", () => {
    const s = lireSerie({ jours: [jour("2026-12-23", 14.2), jour("2026-12-24", 15.1)] });
    const effets = [{ date: "2026-12-24", avant: 11.4, apres: 15.1, sites: 54 }];
    const de = (langue: "fr" | "en") => renderToStaticMarkup(HistoriqueBarres({ serie: s, effets, langue }));
    expect(de("fr").match(/class="hist-cran"/g)).toHaveLength(1);
    expect(texte(de("fr"))).toContain("des preuves de plus ce jour-là");
    expect(texte(de("fr"))).toContain("il serait passé ce jour-là de 14,2 % à 15,1 %.");
    expect(texte(de("en"))).toContain("14.2% to 15.1%");
    // No words, no notch: a day whose move comes from elsewhere has neither.
    const sans = renderToStaticMarkup(
      HistoriqueBarres({
        serie: s,
        effets: [{ date: "2026-12-24", avant: 14.1, apres: 15.1, sites: 3 }],
        langue: "fr",
      }),
    );
    expect(sans).not.toMatch(/hist-cran|hist-preuves/);
  });
  it("une série vide ne montre rien", () => {
    expect(renderToStaticMarkup(HistoriqueBarres({ serie: lireSerie(null), langue: "fr" }))).toBe("");
  });
});
