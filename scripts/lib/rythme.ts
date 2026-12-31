// The rhythm of the pages (DESIGN.md § 3): one scale of spaces, one line-height for each size of text, one space for each
// kind of neighbours. `releverLeRythme` runs in a page: it reads what the eye meets there, block after block, and how far each
// block is from the one above. `ecartsDuRythme` says what does not keep the rule. A kind of neighbours that the table below
// does not name keeps the common space: a new page is held like the others from its first day.
// Read by e2e-site/rythme.spec.ts (every page of the made-up data) and by scripts/design/rythme.ts (a real build).

/** Two blocks, one under the other: their kinds, the space between them (px), their elements and the start of their text. */
export type Voisins = { avant: string; apres: string; ecart: number; noms: string; ou: string };

export type Rythme = {
  voisins: Voisins[];
  /** The rows of a list, of a table: the spaces between the text of one row and the next one's. */
  rangs: { sorte: string; nom: string; ecarts: number[]; ou: string }[];
  /** A name and its value that do not stand on the same base line. */
  bases: { nom: string; ecart: number; ou: string }[];
  /** Each size of text with its line-height, « 16 26 », and an element that has them. */
  interlignes: Record<string, string>;
  /** A block that goes past the right edge of the column. */
  dehors: { nom: string; de: number; ou: string }[];
};

/** Runs in the page: it may use nothing from outside itself. */
export function releverLeRythme(): Rythme {
  type Boite = { haut: number; bas: number; gauche: number; droite: number };
  type Bloc = Boite & { e: Element; sorte: string };
  const main = document.querySelector("main");
  if (main === null) return { voisins: [], rangs: [], bases: [], interlignes: {}, dehors: [] };

  const style = (e: Element) => getComputedStyle(e);
  const boite = (e: Element): Boite => {
    const r = e.getBoundingClientRect();
    return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right };
  };
  const JAMAIS_VUS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT", "META", "LINK"]);
  const DESSINS = new Set(["svg", "IMG", "CANVAS", "INPUT", "SELECT"]);
  const sansBoite = (e: Element) => style(e).display === "contents";
  const vu = (e: Element): boolean => {
    if (JAMAIS_VUS.has(e.tagName) || e.classList.contains("cache")) return false;
    const s = style(e);
    if (s.display === "contents") return true;
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    if (s.position === "absolute" || s.position === "fixed") return false;
    const r = e.getBoundingClientRect();
    return r.width > 2 && r.height > 1;
  };
  const opaque = (couleur: string) => couleur !== "transparent" && !/(?:,|\/)\s*0\)$/.test(couleur);
  const page = style(document.documentElement).backgroundColor;
  /** Is this side of an element drawn: a ground, a border? A ground of the page's own colour is not seen. */
  const peint = (e: Element, cote: "top" | "bottom" | "left" | "right"): boolean => {
    if (DESSINS.has(e.tagName)) return true;
    const s = style(e);
    if ((opaque(s.backgroundColor) && s.backgroundColor !== page) || s.backgroundImage !== "none") return true;
    const trait = (c: string) =>
      Number.parseFloat(s.getPropertyValue(`border-${c}-width`)) > 0 && opaque(s.getPropertyValue(`border-${c}-color`));
    return trait(cote) || ((cote === "top" || cote === "bottom") && trait("left"));
  };
  /** The lines of a text, each in its line box (the browser rounds down the half-leading that goes above). */
  const lignes = (texte: Node): Boite[] => {
    if ((texte.textContent ?? "").trim() === "" || texte.parentElement === null) return [];
    const s = style(texte.parentElement);
    const hauteur = s.lineHeight === "normal" ? Number.parseFloat(s.fontSize) * 1.2 : Number.parseFloat(s.lineHeight);
    const plage = document.createRange();
    plage.selectNodeContents(texte);
    return [...plage.getClientRects()]
      .filter((r) => r.width > 0.5)
      .map((r) => {
        const dessus = Math.floor((hauteur - r.height) / 2);
        return { haut: r.top - dessus, bas: r.top - dessus + hauteur, gauche: r.left, droite: r.right };
      });
  };
  const autour = (boites: Boite[]): Boite => ({
    haut: Math.min(...boites.map((b) => b.haut)),
    bas: Math.max(...boites.map((b) => b.bas)),
    gauche: Math.min(...boites.map((b) => b.gauche)),
    droite: Math.max(...boites.map((b) => b.droite)),
  });
  /** What is seen of an element: its strokes and grounds, and its lines of text. */
  const traces = (n: Node): Boite[] => {
    if (n.nodeType === Node.TEXT_NODE) return lignes(n);
    if (!(n instanceof Element) || !vu(n)) return [];
    const ici: Boite[] = [];
    if (!sansBoite(n)) {
      const b = boite(n);
      const [haut, bas, gauche, droite] = [peint(n, "top"), peint(n, "bottom"), peint(n, "left"), peint(n, "right")];
      if (haut || bas || gauche || droite)
        ici.push({
          haut: haut ? b.haut : Infinity,
          bas: bas ? b.bas : -Infinity,
          gauche: haut || bas || gauche ? b.gauche : Infinity,
          droite: haut || bas || droite ? b.droite : -Infinity,
        });
      if (DESSINS.has(n.tagName)) return ici;
    }
    const plie = n instanceof HTMLDetailsElement && !n.open;
    const dedans = plie ? [...n.children].filter((c) => c.tagName === "SUMMARY") : [...n.childNodes];
    return [...ici, ...dedans.flatMap(traces)];
  };
  const contour = (e: Element): Boite => {
    const vues = traces(e);
    if (vues.length === 0) return boite(e);
    // The short rule of a section stands in the box of its title, above the words.
    return e.tagName === "H2" && !e.classList.contains("etiquette-capitales")
      ? { ...autour(vues), haut: boite(e).haut }
      : autour(vues);
  };

  /** The kind of a block; null for a box that only holds others. */
  const sorteDe = (e: Element): string | null => {
    const a = (...noms: string[]) => noms.some((n) => e.classList.contains(n));
    const t = e.tagName;
    // The home draws its first screen itself, around the globe: one block, held by its own tests.
    if (a("atlas-haut")) return "premier écran";
    if (a("fraicheur")) return "date";
    if (a("fil-ariane")) return "fil d’Ariane";
    if (a("carte-fil")) return "fil de la carte";
    // The page of an address that is not found has no head: its title and its sentence are a text like any other.
    const enTete = e.closest(".tete") !== null;
    if (t === "H1") return enTete ? "titre" : "titre sans tête";
    if (a("etiquette-capitales")) return "étiquette";
    if (t === "H2") return "titre de section";
    if (t === "H3" || t === "H4") return e.closest(".carte-panneau") === null ? "sous-titre" : "titre de panneau";
    if (a("chapo")) return enTete ? "chapô" : "texte";
    if (a("texte-sommaire")) return "sommaire";
    if (a("cartouche")) return "cartouche";
    if (a("definitions")) return "définitions";
    if (e.matches(".tete-de-liste > :first-child")) return "nom de la liste";
    if (a("chaine-cartouche")) return "cartouche";
    if (a("repartition")) return "plaque";
    if (a("marque-fil")) return "marque";
    // The operators of a ministry, each with its sites, are the rows of one panel.
    if (t === "TABLE" || a("groupes")) return "tableau";
    if (t === "DETAILS") return "dépliant";
    if (e.matches(".chapo + .tete-note")) return "note du texte";
    if (a("releve-note", "note")) return /^H[34]$/.test(e.previousElementSibling?.tagName ?? "") ? "précision" : "note";
    if (a("chaine")) return "chaîne";
    if (t === "UL" || t === "OL") {
      if (style(e).listStyleType !== "none") return "liste à puces";
      // A group of a list: under its sub-title, closed by a hairline.
      const titre = e.parentElement?.querySelector(":scope > h3, :scope > h4");
      return titre && e.closest(".carte-panneau") === null ? "liste d’un groupe" : "liste";
    }
    if (t === "DL") return "valeurs";
    if (t === "PRE") return "commande";
    if (t === "INPUT" || t === "SELECT") return "champ";
    if (t === "BUTTON") return "touche";
    if (t === "LABEL") return "libellé";
    if (DESSINS.has(t) || a("carte-zone", "hist-graphe")) return "dessin";
    if (a("tris", "filtres-perimetre", "radiographie-modes", "pagination")) return "touches";
    return ["P", "A", "SPAN", "B", "Q", "CODE"].includes(t) ? "texte" : null;
  };
  const nom = (e: Element) => [e.tagName.toLowerCase(), ...[...e.classList].slice(0, 2)].join(".");
  const debut = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);

  const blocs: Bloc[] = [];
  /** A box that scrolls hides the end of what it holds: what is out of it is not seen. */
  const visible = (e: Element, b: Boite): Boite | null => {
    let vue = b;
    for (let p = e.parentElement; p !== null && p !== main; p = p.parentElement) {
      if (!/auto|scroll|hidden/.test(style(p).overflowY)) continue;
      const cadre = boite(p);
      if (vue.haut >= cadre.bas - 1) return null;
      if (vue.bas > cadre.bas) vue = { ...vue, bas: cadre.bas };
    }
    return vue;
  };
  const visiter = (e: Element): void => {
    if (!vu(e)) return;
    const sorte = sorteDe(e);
    if (sorte === null) {
      // A hairline above a group: the group's own border, without a ground.
      const s = style(e);
      const trait = Number.parseFloat(s.borderTopWidth);
      if (!sansBoite(e) && trait > 0 && opaque(s.borderTopColor) && !opaque(s.backgroundColor)) {
        const b = visible(e, { ...boite(e), bas: boite(e).haut + trait });
        if (b !== null) blocs.push({ e, sorte: "filet", ...b });
      }
      for (const c of e.children) visiter(c);
      return;
    }
    const entier = ["plaque", "sommaire", "cartouche"].includes(sorte) || e.classList.contains("hist-graphe");
    let b = entier ? boite(e) : contour(e);
    // Each row of the map's list ends with the line of its share.
    if (e.classList.contains("carte-liste")) b = { ...b, bas: boite(e).bas };
    // A command or a long list that scrolls in its own box ends with the box.
    if (/auto|scroll/.test(style(e).overflowY))
      b = { ...b, bas: Math.min(b.bas, boite(e).bas), droite: Math.min(b.droite, boite(e).droite) };
    const vue = visible(e, b);
    if (vue !== null) blocs.push({ e, sorte, ...vue });
  };
  for (const c of main.children) visiter(c);
  const pied = document.querySelector("body footer");
  // On a page shorter than the screen, the footer stands at the bottom of the screen: it follows nothing.
  if (pied !== null && document.documentElement.scrollHeight > innerHeight + 1)
    blocs.push({ e: pied, sorte: "pied", ...boite(pied) });

  const seCroisent = (a: Boite, b: Boite) => Math.min(a.droite, b.droite) - Math.max(a.gauche, b.gauche) >= 4;
  const voisins: Voisins[] = [];
  for (const b of blocs) {
    // The order of the eye, not of the code: the nearest block above, that stands over this one.
    const dessus = blocs.filter((x) => x !== b && x.bas <= b.haut + 1);
    const proche = dessus
      .filter((x) => b.sorte === "pied" || seCroisent(x, b))
      .reduce<Bloc | null>((a, x) => (a === null || x.bas > a.bas ? x : a), null);
    if (proche === null) continue;
    // Something beside stands between the two (a second column, a short line): they are not neighbours.
    if (dessus.some((x) => x !== proche && x.haut >= proche.bas - 1 && !seCroisent(x, b)) && b.sorte !== "pied")
      continue;
    // What follows the head of a page follows it whole: the longer of the text and its note.
    const tete = b.e.closest(".tete") === null ? proche.e.closest(".tete") : null;
    // So does the title after the first line: the longer of the breadcrumb and the day.
    const ensemble = tete ?? (b.sorte === "titre" ? proche.e.closest(".tete-ligne") : null);
    const bas =
      ensemble === null ? proche.bas : Math.max(...blocs.flatMap((x) => (ensemble.contains(x.e) ? [x.bas] : [])));
    voisins.push({
      avant: tete === null ? proche.sorte : "tête",
      apres: b.sorte,
      ecart: Math.round((b.haut - bas) * 10) / 10,
      noms: `${nom(proche.e)} → ${nom(b.e)}`,
      ou: debut(b.e),
    });
  }

  const rangs: Rythme["rangs"] = [];
  for (const { e, sorte } of blocs) {
    if (!["liste", "liste à puces", "chaîne", "valeurs", "tableau", "cartouche", "définitions"].includes(sorte))
      continue;
    const textes = [...(e.tagName === "TABLE" ? e.querySelectorAll("tbody > tr") : e.children)]
      .filter(vu)
      .slice(0, 60)
      .map((r) => {
        const marche = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
        const t: Boite[] = [];
        while (marche.nextNode() !== null)
          if (marche.currentNode.parentElement?.checkVisibility() === true) t.push(...lignes(marche.currentNode));
        return t.length === 0 ? null : { ...autour(t), gauche: boite(r).gauche };
      });
    const ecarts = new Set<number>();
    // In a grid, the rows side by side have one height: the longest name of a line ends them all.
    const enGrille = style(e).display === "grid";
    const basDe = (a: Boite) =>
      enGrille ? Math.max(...textes.flatMap((x) => (x && Math.abs(x.haut - a.haut) < 2 ? [x.bas] : []))) : a.bas;
    for (const [i, b] of textes.entries()) {
      const a = textes[i - 1];
      // Two rows of the same column (the next column of a list starts again at the top); under nought, they overlap.
      if (a && b && Math.abs(a.gauche - b.gauche) < 2) ecarts.add(Math.round(b.haut - basDe(a)));
    }
    if (ecarts.size > 0) rangs.push({ sorte, nom: nom(e), ecarts: [...ecarts].sort((x, y) => x - y), ou: debut(e) });
  }

  // The base line of the first line of a cell: the bottom of its text box, less the descent of its font.
  const toile = document.createElement("canvas").getContext("2d");
  const descentes = new Map<string, number>();
  const base = (e: Element): { y: number; haut: number; bas: number } | null => {
    const marche = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (marche.nextNode() !== null) {
      const n = marche.currentNode;
      if ((n.textContent ?? "").trim() === "" || n.parentElement?.checkVisibility() !== true) continue;
      const plage = document.createRange();
      plage.selectNodeContents(n);
      const r = [...plage.getClientRects()].find((x) => x.width > 0.5);
      if (r === undefined || toile === null) continue;
      const s = style(n.parentElement);
      const police = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      if (!descentes.has(police)) {
        toile.font = police;
        descentes.set(police, toile.measureText("Ag").fontBoundingBoxDescent);
      }
      return { y: r.bottom - (descentes.get(police) ?? 0), haut: r.top, bas: r.bottom };
    }
    return null;
  };
  const bases: Rythme["bases"] = [];
  const enRangee = [...main.querySelectorAll("li")].filter((e) => /flex|grid/.test(style(e).display));
  for (const rang of [...main.querySelectorAll("dl > div, tbody > tr"), ...enRangee].slice(0, 400)) {
    if (!vu(rang)) continue;
    // The keys of a row (the day's files) stand at its middle: they are no value on the line of the name.
    const cellules = [...rang.children]
      .filter((e) => vu(e) && !e.matches(".fiche td.t"))
      .flatMap((e) => {
        const b = base(e);
        return b === null ? [] : [{ e, ...b }];
      });
    const [a, ...suite] = cellules;
    for (const b of suite) {
      // On the same line only: a value that went under its name has its own base line.
      if (a === undefined || Math.min(a.bas, b.bas) - Math.max(a.haut, b.haut) < 4) continue;
      const ecart = Math.round((b.y - a.y) * 10) / 10;
      if (Math.abs(ecart) > 0.6) bases.push({ nom: `${nom(rang)} › ${nom(b.e)}`, ecart, ou: debut(rang) });
    }
  }

  const interlignes: Record<string, string> = {};
  const TEXTES = "h1, h1 *, h2, h3, h4, p, li, td, th, dt, dd, label, summary, a, span, button, figcaption, pre";
  for (const e of main.querySelectorAll(TEXTES)) {
    if (!vu(e) || sansBoite(e)) continue;
    if (![...e.childNodes].some((c) => c.nodeType === Node.TEXT_NODE && (c.textContent ?? "").trim() !== "")) continue;
    const s = style(e);
    interlignes[`${Number.parseFloat(s.fontSize)} ${Math.round(Number.parseFloat(s.lineHeight) * 10) / 10}`] ??= nom(e);
  }

  const bord = main.getBoundingClientRect().right - Number.parseFloat(style(main).paddingRight);
  const dehors = blocs
    .filter((b) => b.sorte !== "pied" && b.droite > bord + 0.6)
    .map((b) => ({ nom: nom(b.e), de: Math.round((b.droite - bord) * 10) / 10, ou: debut(b.e) }));
  return { voisins, rangs, bases, interlignes, dehors };
}

/** Under this width (px, 62 rem) two sections are closer, the title of a page is smaller. */
export const TELEPHONE_JUSQU_A = 991;

type Espace = number | { ordinateur: number; telephone: number };
/** The space between two blocks that the table below does not name. */
const COMMUN = 16;
const SECTIONS: Espace = { ordinateur: 64, telephone: 48 };
/** What goes together (a label and what it names, a field and its help) and what is a part of its own. */
const ENSEMBLE = 8;
const PARTIES = 32;
/** Between the pieces of the head of a page: its first line, its title, its facts, its text. */
const PIECES: Espace = { ordinateur: 24, telephone: COMMUN };

/**
 * The spaces that are not the common one. The pair itself wins, then what comes after (« * → pied »), then what stands
 * above (« étiquette → * »).
 */
const ESPACES: Readonly<Record<string, Espace>> = {
  "* → titre de section": SECTIONS,
  "* → pied": SECTIONS,
  // The hairline above the last lines of a page of text stands where a section would begin.
  "* → filet": SECTIONS,
  "filet → *": COMMUN,
  "* → étiquette": PARTIES,
  "* → sommaire": PARTIES,
  "* → sous-titre": PARTIES,
  "tête → *": PARTIES,
  "tête → étiquette": PARTIES,
  "nom de la liste → *": 4,
  "* → titre": PIECES,
  "* → cartouche": PIECES,
  "* → chapô": PIECES,
  "* → note du texte": COMMUN,
  "cartouche → *": PIECES,
  "fil d’Ariane → date": 4,
  // The words that belong to the title: the thread outside the Union, a translation.
  "titre → marque": 12,
  "titre → note": 12,
  "titre de section → sous-titre": COMMUN,
  // The hairline that closes a group stands in the middle of the space of two parts.
  "liste d’un groupe → *": PARTIES,
  // A name and what specifies it.
  "sous-titre → précision": 4,
  "sous-titre → *": ENSEMBLE,
  "précision → *": ENSEMBLE,
  "titre de panneau → *": ENSEMBLE,
  "étiquette → *": ENSEMBLE,
  // The first step of the chain stands level with the first plate beside it.
  "étiquette → titre sans tête": COMMUN,
  "étiquette → chaîne": { ordinateur: COMMUN, telephone: ENSEMBLE },
  "libellé → *": ENSEMBLE,
  "champ → *": ENSEMBLE,
  // A sentence and the list it announces; a figure and the bar that splits it.
  "texte → liste à puces": ENSEMBLE,
  "texte → plaque": ENSEMBLE,
};

/** What follows the first screen of the home has the least room: the globe ends that screen, taller than its words. */
const AU_MOINS: ReadonlySet<string> = new Set(["premier écran → texte", "premier écran → titre de section"]);

/** The space wanted between two kinds of neighbours. */
export function espaceVoulu(avant: string, apres: string, telephone: boolean): number {
  const e = ESPACES[`${avant} → ${apres}`] ?? ESPACES[`* → ${apres}`] ?? ESPACES[`${avant} → *`] ?? COMMUN;
  return typeof e === "number" ? e : telephone ? e.telephone : e.ordinateur;
}

/** The space from the text of one row to the next one's, by kind: the row's own room, twice, and its hairline. */
const RANGS: Readonly<Record<string, readonly number[]>> = {
  "liste à puces": [8],
  // The steps of a thread, one under the other on a phone.
  chaîne: [24],
  valeurs: [25],
  // The facts of a cartouche, one under the other on a phone; the terms of a list of definitions.
  cartouche: [17],
  définitions: [25],
  tableau: [25],
  "liste d’un groupe": [8],
};

/** The same for each list that has its own drawing, by its class: a new list is written here with its step. */
const PAS_DES_LISTES: Readonly<Record<string, number>> = {
  // The lines of one block.
  "pays-suite": 4,
  "couche-liste": 4,
  "liste-domaines": 8,
  // Targets of 44 px, one against the other, with a hairline between them.
  "carte-communes": 19,
  "carte-liste": 19,
  // Rows, 12 px above and below their hairline.
  "liste-societes": 25,
  "entrees-liste": 25,
  // Plates and gauges.
  couches: 46,
  reglettes: 32,
};

/** The one line of each size of text (px). The big figure and the signs of the keys have their own. */
const LIGNES: Readonly<Record<string, number>> = {
  12: 16,
  14: 22,
  16: 26,
  18: 28,
  20: 28,
  24: 30,
  26: 32,
  28: 34,
  32: 36,
  38: 44,
  52: 58,
};
const LIGNE_DU_CHIFFRE = 1.1;

/** A hairline is one pixel; half a pixel more comes from the heights of a table's rows. */
const TOLERANCE = 1.5;

export type EcartDuRythme = { quoi: string; ou: string };

/** What does not keep the rhythm of the site, in words, and where; nothing when everything does. */
export function ecartsDuRythme(rythme: Rythme, telephone: boolean): EcartDuRythme[] {
  const ecarts: EcartDuRythme[] = [];
  for (const v of rythme.voisins) {
    const voulu = espaceVoulu(v.avant, v.apres, telephone);
    if (v.ecart > voulu && AU_MOINS.has(`${v.avant} → ${v.apres}`)) continue;
    if (Math.abs(v.ecart - voulu) > TOLERANCE)
      ecarts.push({
        quoi: `${v.avant} → ${v.apres} : ${Math.round(v.ecart)} px au lieu de ${voulu}`,
        ou: `${v.noms}, « ${v.ou} »`,
      });
  }
  for (const r of rythme.rangs) {
    const ou = `${r.nom}, « ${r.ou} »`;
    const [min = 0, max = 0] = [r.ecarts[0], r.ecarts.at(-1)];
    const pas = r.sorte === "liste" ? [PAS_DES_LISTES[r.nom.split(".")[1] ?? ""] ?? Number.NaN] : RANGS[r.sorte];
    if (max - min > TOLERANCE)
      ecarts.push({ quoi: `${r.sorte} : ses lignes sont à ${r.ecarts.join(", ")} px les unes des autres`, ou });
    else if (!(pas ?? []).some((voulu) => Math.abs(voulu - min) <= 1))
      ecarts.push({ quoi: `${r.sorte} ${r.nom} : ses lignes sont à ${min} px, au lieu de ${pas?.join(" ou ")}`, ou });
  }
  for (const b of rythme.bases)
    ecarts.push({ quoi: `${b.nom} : ${b.ecart} px sous la ligne de base de son nom`, ou: `« ${b.ou} »` });
  for (const [cle, nom] of Object.entries(rythme.interlignes)) {
    const [taille = 0, ligne = 0] = cle.split(" ").map(Number);
    const signe = nom.startsWith("button") && ligne === taille;
    const chiffre = taille >= 32 && Math.abs(ligne / taille - LIGNE_DU_CHIFFRE) < 0.005;
    if (LIGNES[taille] !== ligne && !signe && !chiffre)
      ecarts.push({
        quoi: `texte de ${taille} px sur une ligne de ${ligne} px au lieu de ${LIGNES[taille] ?? "(taille inconnue)"}`,
        ou: nom,
      });
  }
  for (const d of rythme.dehors) ecarts.push({ quoi: `${d.nom} dépasse la colonne de ${d.de} px`, ou: `« ${d.ou} »` });
  return ecarts;
}
