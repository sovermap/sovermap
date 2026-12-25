// The English dictionaries follow the French ones key for key: the same keys, in the same order, with
// the same parameters; the text pages page for page, section for section, block for block and segment for segment,
// each link of the site leading to the same page in English. The three legal pages open on one more block, which leads
// to their French version, the one that counts.
import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/en";
import * as enDonnees from "@/lib/i18n/en-donnees";
import { erreur as enErreur } from "@/lib/i18n/en-erreur";
import * as enTextes from "@/lib/i18n/en-textes";
import { fr } from "@/lib/i18n/fr";
import * as frDonnees from "@/lib/i18n/fr-donnees";
import { erreur as frErreur } from "@/lib/i18n/fr-erreur";
import * as frTextes from "@/lib/i18n/fr-textes";
import { chemin } from "@/lib/i18n/langue";
import type { Bloc, PageDeTexte, Segment } from "@/lib/textes";

/** The names of a function's parameters, as its code writes them (the types are gone at run time). */
function parametres(f: (...args: never[]) => unknown): string {
  const code = f.toString();
  const liste = /^(?:async\s*)?\(([^)]*)\)\s*=>/.exec(code)?.[1] ?? /^(?:async\s*)?(\w+)\s*=>/.exec(code)?.[1];
  return (liste ?? /^function\s*\w*\s*\(([^)]*)\)/.exec(code)?.[1] ?? "?").replace(/\s/g, "");
}

const sorte = (v: unknown) =>
  typeof v === "function" ? "fonction" : Array.isArray(v) ? "liste" : v === null ? "nul" : typeof v;

/** Every difference of shape between a French value and its English one. */
function ecarts(francais: unknown, anglais: unknown, ou: string): string[] {
  if (sorte(francais) !== sorte(anglais))
    return [`${ou} : ${sorte(francais)} en français, ${sorte(anglais)} en anglais`];
  if (typeof francais === "function" && typeof anglais === "function") {
    const [a, b] = [parametres(francais as () => unknown), parametres(anglais as () => unknown)];
    return a === b ? [] : [`${ou} : paramètres (${a}) en français, (${b}) en anglais`];
  }
  if (typeof francais === "string") return (anglais as string).trim() === "" ? [`${ou} : texte anglais vide`] : [];
  if (Array.isArray(francais) && Array.isArray(anglais)) {
    if (francais.length !== anglais.length)
      return [`${ou} : ${francais.length} éléments en français, ${anglais.length} en anglais`];
    return francais.flatMap((v, i) => ecarts(v, anglais[i], `${ou}[${i}]`));
  }
  if (typeof francais === "object" && francais !== null && typeof anglais === "object" && anglais !== null) {
    const cles = Object.keys(francais);
    const clesEn = Object.keys(anglais);
    const ordre =
      cles.join(",") === clesEn.join(",") ? [] : [`${ou} : clés (${cles.join(", ")}) / (${clesEn.join(", ")})`];
    return [
      ...ordre,
      ...cles
        .filter((c) => c in anglais)
        .flatMap((c) =>
          ecarts((francais as Record<string, unknown>)[c], (anglais as Record<string, unknown>)[c], `${ou}.${c}`),
        ),
    ];
  }
  return [];
}

describe("the English dictionary (lib/i18n/en.ts)", () => {
  it("has the French dictionary's keys, in the same order, with the same parameters", () => {
    expect(ecarts(fr, en, "en")).toEqual([]);
  });

  it("keeps the values that are never translated: the site's name, the commands, the resolvers", () => {
    expect(en.site.name).toBe(fr.site.name);
    expect(en.radiographie.verifier.commandeDig("A", "x.example")).toBe(
      fr.radiographie.verifier.commandeDig("A", "x.example"),
    );
    expect(en.radiographie.verifier.commandeWindows("NS", "x.example")).toBe(
      fr.radiographie.verifier.commandeWindows("NS", "x.example"),
    );
    expect(en.radiographie.resolveurs).toEqual(fr.radiographie.resolveurs);
  });

  it("knows the same categories, levels, natures and kinds of share image", () => {
    for (const [francais, anglais] of [
      [fr.radiographie.categories, en.radiographie.categories],
      [fr.radiographie.niveaux, en.radiographie.niveaux],
      [fr.recherche.natures, en.recherche.natures],
      [fr.partage, en.partage],
    ] as const) {
      expect(Object.keys(anglais)).toEqual(Object.keys(francais));
    }
  });
});

describe("the English words of the open data and of the error page", () => {
  it("follow the French ones key for key (lib/i18n/en-donnees.ts, lib/i18n/en-erreur.ts)", () => {
    expect(ecarts(frDonnees.donneesOuvertes, enDonnees.donneesOuvertes, "donneesOuvertes")).toEqual([]);
    expect(ecarts(frDonnees.llms, enDonnees.llms, "llms")).toEqual([]);
    expect(ecarts(frErreur, enErreur, "erreur")).toEqual([]);
    // The files' names and the commands are values: never translated.
    expect(Object.keys(enDonnees.donneesOuvertes.noms)).toEqual(Object.keys(frDonnees.donneesOuvertes.noms));
    expect(enDonnees.donneesOuvertes.commandes).toEqual(frDonnees.donneesOuvertes.commandes);
  });
});

/** The three legal pages, which open in English on the notice that leads to their French version. */
const LEGALES = ["/corrections", "/confidentialite", "/mentions-legales"];

const sorteSegment = (s: Segment) =>
  typeof s === "string"
    ? "texte"
    : "valeur" in s
      ? "valeur"
      : "citation" in s
        ? "citation"
        : "donnee" in s
          ? "donnee"
          : "lien";

function ecartsSegments(francais: readonly Segment[], anglais: readonly Segment[], ou: string): string[] {
  const [a, b] = [francais.map(sorteSegment).join(" "), anglais.map(sorteSegment).join(" ")];
  if (a !== b) return [`${ou} : segments (${a}) en français, (${b}) en anglais`];
  return francais.flatMap((s, i) => {
    const t = anglais[i];
    if (typeof s === "object" && "valeur" in s && typeof t === "object" && "valeur" in t && s.valeur !== t.valeur)
      return [`${ou}[${i}] : la valeur « ${s.valeur} » devient « ${t.valeur} »`];
    if (typeof s === "object" && "donnee" in s && typeof t === "object" && "donnee" in t && s.donnee !== t.donnee)
      return [`${ou}[${i}] : la donnée « ${s.donnee} » devient « ${t.donnee} »`];
    if (
      typeof s === "object" &&
      "vers" in s &&
      typeof t === "object" &&
      "vers" in t &&
      t.vers !== (s.vers.startsWith("/") ? chemin("en", s.vers) : s.vers)
    )
      return [`${ou}[${i}] : le lien vers ${s.vers} mène à ${t.vers}`];
    return [];
  });
}

function ecartsBlocs(francais: readonly Bloc[], anglais: readonly Bloc[], ou: string): string[] {
  if (francais.length !== anglais.length)
    return [`${ou} : ${francais.length} blocs en français, ${anglais.length} en anglais`];
  return francais.flatMap((b, j) => {
    const t = anglais[j];
    if (t === undefined) return [];
    if ("paragraphe" in b)
      return "paragraphe" in t
        ? ecartsSegments(b.paragraphe, t.paragraphe, `${ou}.${j}`)
        : [`${ou}.${j} : un paragraphe devient une liste`];
    if (!("liste" in t)) return [`${ou}.${j} : une liste devient un paragraphe`];
    if (b.liste.length !== t.liste.length)
      return [`${ou}.${j} : ${b.liste.length} éléments en français, ${t.liste.length} en anglais`];
    return b.liste.flatMap((e, k) => ecartsSegments(e, t.liste[k] ?? [], `${ou}.${j}.${k}`));
  });
}

function ecartsPage(francais: PageDeTexte, anglais: PageDeTexte): string[] {
  const ou = francais.chemin;
  const sortie: string[] = [];
  if (anglais.chemin !== chemin("en", francais.chemin)) sortie.push(`${ou} : adresse anglaise ${anglais.chemin}`);
  if (
    anglais.revision !== francais.revision ||
    anglais.datee !== francais.datee ||
    anglais.horsIndex !== francais.horsIndex
  )
    sortie.push(`${ou} : révision, date montrée ou hors index`);
  // The notice at the head of an English legal page leads to its French version, the one that counts, in French; a
  // French page has none.
  if (francais.avis !== undefined) sortie.push(`${ou} : la page française a un avis`);
  if (LEGALES.includes(francais.chemin)) {
    const lien = anglais.avis?.find((x) => typeof x === "object" && "vers" in x);
    if (typeof lien !== "object" || !("vers" in lien) || lien.vers !== francais.chemin || lien.langue !== "fr")
      sortie.push(`${ou} : l'avis ne mène pas à la version française`);
  } else if (anglais.avis !== undefined) sortie.push(`${ou} : un avis sur une page qui n'est pas légale`);
  if (anglais.sections.length !== francais.sections.length) return [...sortie, `${ou} : nombre de sections`];
  francais.sections.forEach((s, i) => {
    const t = anglais.sections[i];
    if (t === undefined) return;
    if ((s.titre === undefined) !== (t.titre === undefined) || s.ancre !== t.ancre)
      sortie.push(`${ou}.${i} : titre ou ancre`);
    sortie.push(...ecartsBlocs(s.blocs, t.blocs, `${ou}.${i}`));
  });
  if (anglais.sources.length !== francais.sources.length) sortie.push(`${ou} : nombre de sources`);
  else
    francais.sources.forEach((s, i) =>
      sortie.push(...ecartsSegments(s, anglais.sources[i] ?? [], `${ou}.sources.${i}`)),
    );
  return sortie;
}

describe("the English text pages (lib/i18n/en-textes.ts)", () => {
  it("are the French ones, in the same order and under the same names", () => {
    expect(Object.keys(enTextes).sort()).toEqual(Object.keys(frTextes).sort());
    expect(enTextes.PAGES_DE_TEXTE.map((p) => p.chemin)).toEqual(
      frTextes.PAGES_DE_TEXTE.map((p) => chemin("en", p.chemin)),
    );
  });

  it("follow them section for section, block for block, segment for segment, each link to the English page", () => {
    const ecartsTrouves = frTextes.PAGES_DE_TEXTE.flatMap((p, i) => {
      const anglaise = enTextes.PAGES_DE_TEXTE[i];
      return anglaise === undefined ? [`${p.chemin} : pas de page anglaise`] : ecartsPage(p, anglaise);
    });
    expect(ecartsTrouves).toEqual([]);
  });

  it("say at the head of each legal page, before its first section, that the French version is authoritative", () => {
    for (const p of enTextes.PAGES_DE_TEXTE.filter((x) => LEGALES.map((c) => chemin("en", c)).includes(x.chemin))) {
      const texte = (p.avis ?? []).map((s) => (typeof s === "string" ? s : "lien" in s ? s.lien : "")).join("");
      expect(texte, p.chemin).toBe(
        "This translation is provided for convenience; the French version is authoritative.",
      );
    }
  });
});
