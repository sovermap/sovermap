// The texts of the pieces that most pages share (« Citer cette page », « Vérifiez vous-même »), in both languages, in a
// module of their own: these pieces are drawn once for all in the browser's own code (components/pli/registre.ts), so
// their words are there too. lib/i18n/fr.ts and lib/i18n/en.ts take them from here, in their own place.
import type { Langue } from "./langue";

const NBSP = "\u00a0";

export const MORCEAUX_FR = {
  citer: {
    titre: "Citer cette page",
    /** Before the address, which follows in its own element (it may wrap anywhere), then a full stop. */
    modele: (titre: string, date: string) => `Sovermap, «${NBSP}${titre}${NBSP}», données du ${date}, `,
    fin: ".",
    /** The browser's own share sheet, when it has one. */
    partager: "Partager",
  },
  /** The same measurement, by hand: the commands that ask the same questions. */
  verifier: {
    titre: "Vérifiez vous-même",
    chapo: "Les mêmes questions DNS, posées depuis votre ordinateur au résolveur public Quad9.",
    windows: "Windows (PowerShell)",
    macLinux: "macOS et Linux",
    /** The commands: values, never translated. */
    commandeWindows: (type: string, nom: string) => `Resolve-DnsName -Name ${nom} -Type ${type} -Server 9.9.9.9`,
    commandeDig: (type: string, nom: string) => `dig ${type} ${nom} @9.9.9.9`,
  },
};

export const MORCEAUX_EN: typeof MORCEAUX_FR = {
  citer: {
    titre: "Cite this page",
    /** Before the address, which follows in its own element (it may wrap anywhere), then a full stop. */
    modele: (titre: string, date: string) => `Sovermap, “${titre}”, data of ${date}, `,
    fin: ".",
    /** The browser's own share sheet, when it has one. */
    partager: "Share",
  },
  verifier: {
    titre: "Check for yourself",
    chapo: "The same DNS queries, sent from your computer to the public resolver Quad9.",
    windows: "Windows (PowerShell)",
    macLinux: "macOS and Linux",
    /** The commands: values, never translated. */
    commandeWindows: MORCEAUX_FR.verifier.commandeWindows,
    commandeDig: MORCEAUX_FR.verifier.commandeDig,
  },
};

export const MORCEAUX: Readonly<Record<Langue, typeof MORCEAUX_FR>> = { fr: MORCEAUX_FR, en: MORCEAUX_EN };
