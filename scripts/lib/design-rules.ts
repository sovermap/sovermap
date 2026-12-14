// Automated checks of the design bans (cahier §8.3 ; DESIGN.md §12). Line-based on purpose: fast, dependency-free, and
// every violation points to an exact line. Paths are POSIX, relative to the root. Adapted from a generic tool of another
// project of the owner. No folder is ignored: the one stylesheet (app/globals.css) is checked like any other file, and its
// only exemption is the one the charter writes (§3): a raw colour is allowed where the tokens are defined, in the @theme
// block of that stylesheet, and in the JavaScript mirror of the tokens for the 3D (lib/design/tokens.ts), with the bundle
// of it that the globe inlines (components/globe/pose-precoce.gen.ts, written by the machine; a test keeps it in step). Everywhere else
// (a rule of the stylesheet, a component) a colour is a token: var(--color-…), or a Tailwind class of the theme.

export type DesignViolation = { line: number; rule: string; ban: string; excerpt: string };

type Rule = { id: string; ban: string; pattern: RegExp; appliesTo: (filePath: string) => boolean };

const isUiSource = (p: string) => p.startsWith("app/") || p.startsWith("components/") || p.startsWith("lib/i18n/");
const isDictionary = (p: string) => p.startsWith("lib/i18n/");
const STYLESHEET = "app/globals.css";
const TOKEN_MIRROR = "lib/design/tokens.ts";
/** The mirror, and its generated copy inside the globe's early script (which paints the light with the same colours). */
const TOKEN_COPIES: readonly string[] = [TOKEN_MIRROR, "components/globe/pose-precoce.gen.ts"];
const everywhere = () => true;

const RULES: readonly Rule[] = [
  { id: "no-emoji", ban: "§8.3 contenus : emojis", pattern: /\p{Extended_Pictographic}/u, appliesTo: isUiSource },
  {
    id: "no-raw-color",
    ban: "§8.3 couleurs : une seule source de jetons",
    pattern: /#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b|\b(?:rgb|hsl)a?\(/,
    appliesTo: (p) => !TOKEN_COPIES.includes(p),
  },
  {
    id: "no-default-radius",
    ban: "§8.3 formes : coins trop ronds",
    pattern: /\brounded-(?:sm|md|lg|xl|2xl|3xl|4xl)\b/,
    appliesTo: everywhere,
  },
  {
    id: "no-default-shadow",
    ban: "§8.3 formes : ombres démesurées",
    pattern: /\bshadow-(?:sm|md|lg|xl|2xl)\b/,
    appliesTo: everywhere,
  },
  {
    id: "no-violet-family",
    ban: "§8.3 couleurs : dégradé violet, néon",
    pattern: /\b(?:bg|text|border|from|via|to|ring|fill|stroke)-(?:purple|violet|fuchsia|indigo|pink)-\d{2,3}\b/,
    appliesTo: everywhere,
  },
  { id: "no-clinical-white", ban: "§8.3 couleurs : blanc clinique pur", pattern: /\bbg-white\b(?!\/)/, appliesTo: everywhere },
  {
    id: "no-generic-motion",
    ban: "§8.3 formes : animations décoratives",
    pattern: /\banimate-(?:pulse|bounce|ping)\b/,
    appliesTo: everywhere,
  },
  {
    id: "no-glass",
    ban: "§8.3 formes : faux verre, orbes flous, flou de fond (DESIGN.md §4 : la lueur du globe est la seule ombre large)",
    pattern: /\bbackdrop-blur(?:-\w+)?\b|\bbackdrop-filter\s*:|(?<![-\w])filter\s*:\s*blur\(/,
    appliesTo: everywhere,
  },
  { id: "no-rainbow-text", ban: "§8.3 couleurs : texte arc-en-ciel", pattern: /\bbg-clip-text\b/, appliesTo: everywhere },
  {
    id: "no-left-accent-border",
    ban: "§8.3 couleurs : liseré de couleur à gauche",
    pattern: /\bborder-l-(?:2|4|8)\b/,
    appliesTo: everywhere,
  },
  {
    id: "banned-fonts",
    ban: "§8.3 typographie : Inter, Geist ou Space Grotesk par défaut",
    pattern: /\b(?:Inter|Geist(?:_Mono)?|Space_Grotesk)\s*\(|\bfont-(?:inter|geist|grotesk)\b|["']Space Grotesk["']/,
    appliesTo: everywhere,
  },
  {
    id: "no-dash-series",
    ban: "§8.3 contenus : tirets cadratins en série",
    pattern: /—[^—\n]*—/,
    appliesTo: isDictionary,
  },
];

/** The lines (1-based) inside the @theme block of the stylesheet: where a raw colour is the definition of a token. */
function lignesDuTheme(source: string): Set<number> {
  const lignes = new Set<number>();
  let profondeur = 0;
  let dedans = false;
  source.split(/\r?\n/).forEach((text, index) => {
    const sansCommentaire = text.replace(/\/\*.*?\*\//g, "");
    if (!dedans && /^@theme\b/.test(sansCommentaire)) dedans = true;
    if (dedans) lignes.add(index + 1);
    for (const c of sansCommentaire) {
      if (c === "{") profondeur += 1;
      else if (c === "}") {
        profondeur -= 1;
        if (dedans && profondeur === 0) dedans = false;
      }
    }
  });
  return lignes;
}

export function findDesignViolations(filePath: string, source: string): DesignViolation[] {
  const rules = RULES.filter((rule) => rule.appliesTo(filePath));
  if (rules.length === 0) return [];
  const theme = filePath === STYLESHEET ? lignesDuTheme(source) : new Set<number>();
  return source.split(/\r?\n/).flatMap((text, index) =>
    rules
      .filter((rule) => rule.pattern.test(text))
      .filter((rule) => !(rule.id === "no-raw-color" && theme.has(index + 1)))
      .map((rule) => ({ line: index + 1, rule: rule.id, ban: rule.ban, excerpt: text.trim() })),
  );
}
