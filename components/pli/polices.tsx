// The fonts of the site come in two halves (app/fonts.ts). The first holds every French and English letter; every page
// waits for it. A name may hold a letter of the second (« České Radiokomunikace »): a browser then draws no word of that
// font while the file is on its way, and the page would arrive in two times. The folding of a page (plier.ts) says which
// second halves its words need: they are asked for at once, and the page comes with them.

/** A letter that only the second half of a font holds: those of Central Europe, mostly. */
const LETTRE_RARE = /[\u0100-\u0130\u0132-\u0151\u0154-\u024F\u1E00-\u1EFF]/u;
/** One of them: a font asked for with it is its second half. */
const EXEMPLE = "\u010C";
const TEXTE = "400 1em texte";
const TITRE = "600 1em titre";

/** The second halves that this text needs, in a title or not: none, as a rule. */
export function policesDuTexte(texte: string, titre: boolean): readonly string[] {
  if (!LETTRE_RARE.test(texte)) return [];
  return titre ? [TEXTE, TITRE] : [TEXTE];
}

/** At a page's first load: asked for as soon as the page is read, not once it is laid out (a slow phone shows it 0.4 s sooner). */
export function DemanderLesPolices({ polices }: { polices: readonly string[] }) {
  const demande = `document.fonts&&document.fonts.load&&${JSON.stringify(polices)}.forEach(function(p){document.fonts.load(p,"${EXEMPLE}")})`;
  return <script dangerouslySetInnerHTML={{ __html: demande }} />;
}

/** The sets of fonts already waited for in this visit. */
const demandees = new Map<string, Promise<unknown>>();

/** After a click: what the page that comes has to wait for (`use`), 3 s at most; the page before stays until then. */
export function policesAttendues(polices: readonly string[]): Promise<unknown> | null {
  if (typeof document === "undefined" || polices.every((p) => document.fonts.check(p, EXEMPLE))) return null;
  const cle = polices.join();
  let pretes = demandees.get(cle);
  if (pretes === undefined) {
    const chargees = Promise.all(polices.map((p) => document.fonts.load(p, EXEMPLE))).catch(() => null);
    pretes = Promise.race([chargees, new Promise((fin) => setTimeout(fin, 3000))]);
    demandees.set(cle, pretes);
  }
  return pretes;
}
