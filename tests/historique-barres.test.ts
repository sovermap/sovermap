// The figure's history on the Quality page (nothing on the home page): one bar for each comparable day, from zero.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HistoriqueBarres } from "@/components/historique/Barres";
import { lireSerie } from "@/lib/donnees/historique";
import { barresDe, FENETRE_BARRES, HAUTEUR, LARGEUR, LARGEUR_MAX_BARRE } from "@/lib/donnees/historique-barres";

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

describe("barresDe", () => {
  it("part de zéro : un écart d'un dixième reste un écart d'un dixième, la plus haute barre remplit la boîte", () => {
    const [a, b] = barresDe(jours(["2026-12-02", 10.7], ["2026-12-04", 10.5]));
    expect(a?.hauteur).toBe(HAUTEUR);
    expect(b?.hauteur).toBeCloseTo((10.5 / 10.7) * HAUTEUR, 1);
    expect((a?.hauteur ?? 0) - (b?.hauteur ?? 0)).toBeLessThan(1);
  });
  it("la première barre part du bord gauche, la dernière finit au bord droit : le chiffre écrit à chaque bout est au-dessus de sa barre", () => {
    const [a, b] = barresDe(jours(["2026-12-02", 10.7], ["2026-12-04", 10.5]));
    expect(a?.x).toBe(0);
    expect((b?.x ?? 0) + (b?.largeur ?? 0)).toBeCloseTo(LARGEUR, 5);
    expect(a?.largeur).toBeLessThanOrEqual(LARGEUR_MAX_BARRE);
  });
  it("laisse la place d'un jour absent vide, sans barre ni marque, et ne le comble pas", () => {
    const l = barresDe(jours(["2026-12-02", 10.7], ["2026-12-04", 10.5], ["2026-12-05", 10.6]));
    expect(l).toHaveLength(3);
    // Three days on a span of four places: the gap before the second bar is twice the one after it.
    const pas = (l[1]?.x ?? 0) - (l[0]?.x ?? 0);
    expect(pas).toBeCloseTo(2 * ((l[2]?.x ?? 0) - (l[1]?.x ?? 0)), 1);
  });
  it("un seul jour : une barre au milieu", () => {
    const [a] = barresDe(jours(["2026-12-04", 10.5]));
    expect((a?.x ?? 0) + (a?.largeur ?? 0) / 2).toBeCloseTo(LARGEUR / 2, 5);
  });
  it("garde chaque barre dans la boîte", () => {
    const l = Array.from({ length: 10 }, (_, i): [string, number] => [
      `2026-12-${String(i + 1).padStart(2, "0")}`,
      5 + i,
    ]);
    for (const b of barresDe(jours(...l))) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.largeur).toBeLessThanOrEqual(LARGEUR);
      expect(b.hauteur).toBeLessThanOrEqual(HAUTEUR);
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

describe("HistoriqueBarres", () => {
  const serie = lireSerie({
    jours: [jour("2026-12-02", 10.7), jour("2026-12-04", 10.5)],
    exclus: [{ date: "2026-12-01" }],
  });
  it("écrit les deux bouts, la liste des jours pour les lecteurs d'écran et la phrase, sans tableau ni légende", () => {
    const html = renderToStaticMarkup(HistoriqueBarres({ serie, langue: "fr" }));
    const t = texte(html);
    expect(t).toContain("Le chiffre dans le temps");
    expect(t).toContain("10,7 %au moins, le 2 décembre 2026");
    expect(t).toContain("10,5 %au moins, le 4 décembre 2026");
    expect(t).toContain("2 décembre 2026 : au moins 10,7 %");
    expect(t).toContain("Ceux d’avant le 2 décembre 2026 ne les suivent pas et ne sont pas montrés.");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/<table|<legend|pattern|stroke-dasharray/);
    expect(html.match(/<rect/g)).toHaveLength(2);
  });
  it("en anglais", () => {
    const t = texte(renderToStaticMarkup(HistoriqueBarres({ serie, langue: "en" })));
    expect(t).toContain("The figure over time");
    expect(t).toContain("10.7%at least, on 2 December 2026");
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
      "Le 2 décembre 2026, le chiffre de l’accueil est monté de 9,1 % à 10,7 %, surtout parce que 24 sites de plus sont confirmés par deux sources. Aucun de ces sites n’a changé d’hébergeur.",
      "Le 4 décembre 2026, le chiffre de l’accueil a baissé de 10,7 % à 10,5 %, surtout parce que quatre sites de moins sont confirmés par deux sources. Aucun de ces sites n’a changé d’hébergeur.",
      "Sovermap a recalculé le 2 décembre 2026 avec la méthode et les tables d’aujourd’hui.",
    ];
    expect(de("fr")).toContain(phrases.slice(0, 2).join(""));
    expect(phrases.map((p) => de("fr").indexOf(p))).toEqual(
      phrases.map((p) => de("fr").indexOf(p)).toSorted((a, b) => a - b),
    );
    expect(de("fr").match(/chiffre de l’accueil/g)).toHaveLength(2);
    expect(de("en")).toContain(
      "On 2 December 2026, the home page’s figure rose from 9.1% to 10.7%, mainly because 24 more sites are confirmed by two sources. None of these sites changed hosts.",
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
    expect(html).not.toContain("<rect");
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
  it("à 90 jours : une barre par jour de la fenêtre, deux chiffres écrits, rien d'autre", () => {
    const l = Array.from({ length: 90 }, (_, i): [string, number] => [
      new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10),
      10 + (i % 5) / 10,
    ]);
    const html = renderToStaticMarkup(
      HistoriqueBarres({ serie: lireSerie({ jours: l.map(([d, v]) => jour(d, v)) }), langue: "fr" }),
    );
    expect(html.match(/<rect/g)).toHaveLength(FENETRE_BARRES);
    expect(html.match(/class="hist-nombre"/g)).toHaveLength(2);
  });
  it("une série vide ne montre rien", () => {
    expect(renderToStaticMarkup(HistoriqueBarres({ serie: lireSerie(null), langue: "fr" }))).toBe("");
  });
});
