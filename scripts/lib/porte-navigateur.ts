// The script that asks the production door's list in a browser tab of the site (rule of point 01, chantier 2): in
// Edge, through Claude in Chrome, as a visitor's browser does — it passes Vercel's Security Checkpoint and the
// protection of the previews, which a script from the command line cannot and must not get round. Every address of
// lib/porte.ts, one at a time and one second apart, judged by the very functions probe:prod uses: their source is
// copied into the script, so both always apply the same rules.
import { ADRESSES_PORTE } from "../../lib/porte";
import { PASSAGES_DU_PARE_FEU, REFUS_DU_PARE_FEU } from "../../lib/robots-ia";
import {
  ecartPareFeu,
  ecartPassage,
  ecartsPorte,
  estHtml,
  SIGNES_DE_DONNEES,
  TEXTES_PORTE,
  texteLisible,
} from "./porte-controle";

/**
 * A text in ASCII only: every other UTF-16 unit becomes a « \u » escape, valid in the strings, templates and regular
 * expressions of the script (the only places where it holds such characters). The script is copied by hand into a
 * tool, where a non-breaking space or a typographic apostrophe could silently become another character.
 */
export function enAscii(texte: string): string {
  let sortie = "";
  for (let i = 0; i < texte.length; i += 1) {
    const code = texte.charCodeAt(i);
    sortie += code < 128 ? texte.charAt(i) : `\\u${code.toString(16).padStart(4, "0")}`;
  }
  return sortie;
}

/**
 * The script made to run in the background of the tab, its result left in `window.__porte` (« en cours » until then):
 * Claude in Chrome's JavaScript tool waits for no promise and stops a run after 45 seconds, and the list lasts about a
 * minute. Read the result afterwards with `JSON.stringify(window.__porte)`. A second launch while the first runs does
 * nothing (one pass at a time, CLAUDE.md).
 */
export function enArrierePlan(script: string): string {
  if (!script.startsWith("await ")) throw new Error("le script ne commence pas par await");
  const corps = script.slice("await ".length).replace(/;\s*$/, "");
  return enAscii(
    `if (window.__porte === "en cours") {\n  "déjà en cours";\n} else {\n  window.__porte = "en cours";\n` +
      `  (async () => {\n    try {\n      window.__porte = await ${corps};\n    } catch (e) {\n` +
      `      window.__porte = "erreur : " + String(e);\n    }\n  })();\n  "lancé";\n}`,
  );
}

/**
 * The text of the script; the browser tool returns its last value: `{ origine, version, adresses, checkpoint, ecarts,
 * pareFeu }`. `ecarts`: the door's list (lib/porte.ts). `pareFeu`: then the requests that the firewall must refuse
 * (lib/robots-ia.ts, REFUS_DU_PARE_FEU) and those it must let through (PASSAGES_DU_PARE_FEU), judged as probe:prod
 * judges them, one problem each where the rule does not do so (the reviews of PR 11 and PR 13). A `checkpoint` stops the
 * run there, named with its method and headers: what follows is not checked.
 * `espacementMs`: the pause between two requests to the site (one second at least, brief § 0.2; the tests use 0).
 */
export function scriptNavigateur(espacementMs = 1_000): string {
  return enAscii(`await (async () => {
  // A script run by tsx names its functions with __name (specs/001-sovermap/pieges-connus.md, 30).
  const __name = (f) => f;
  const TEXTES_PORTE = ${JSON.stringify(TEXTES_PORTE)};
  const SIGNES_DE_DONNEES = [${SIGNES_DE_DONNEES.map(String).join(", ")}];
  const texteLisible = ${texteLisible.toString()};
  const estHtml = ${estHtml.toString()};
  const ecartsPorte = ${ecartsPorte.toString()};
  const ecartPareFeu = ${ecartPareFeu.toString()};
  const ecartPassage = ${ecartPassage.toString()};
  const adresses = ${JSON.stringify(ADRESSES_PORTE)};
  const refus = ${JSON.stringify(REFUS_DU_PARE_FEU)};
  const passages = ${JSON.stringify(PASSAGES_DU_PARE_FEU)};
  // A request named whole: its method (GET unsaid), its path and query, its headers.
  const nommer = (a) =>
    (a.methode ? a.methode + " " : "") +
    a.chemin +
    (a.entetes ? " (" + Object.entries(a.entetes).map(([cle, valeur]) => cle + ": " + valeur).join(", ") + ")" : "");
  const ecarts = [];
  const pareFeu = [];
  let derniere = 0;
  for (const adresse of adresses) {
    const attente = derniere + ${Math.max(0, Math.round(espacementMs))} - Date.now();
    if (attente > 0) await new Promise((resolve) => setTimeout(resolve, attente));
    derniere = Date.now();
    const r = await fetch(adresse.chemin, {
      cache: "no-store",
      redirect: adresse.entetes === undefined ? "manual" : "follow",
      headers: { ...adresse.entetes },
    });
    const version = document.querySelector('meta[name="sovermap-version"]')?.getAttribute("content") ?? null;
    // Vercel's Security Checkpoint: neither green nor red; stop at once and say where (CLAUDE.md).
    if (r.status === 403 && r.headers.get("x-vercel-mitigated") === "challenge") {
      return { origine: location.origin, version, adresses: adresses.length, checkpoint: nommer(adresse), ecarts, pareFeu };
    }
    const redirige = r.type === "opaqueredirect";
    ecarts.push(
      ...ecartsPorte(
        adresse,
        {
          status: redirige ? 300 : r.status,
          contentType: r.headers.get("content-type") ?? "",
          texte: redirige ? "" : await r.text(),
          origine: location.origin,
        },
        TEXTES_PORTE,
      ),
    );
  }
  // The firewall's requests: those it must refuse, then those it must let through, each judged by its own function.
  const demandes = refus
    .map((adresse) => ({ adresse, juger: ecartPareFeu }))
    .concat(passages.map((adresse) => ({ adresse, juger: ecartPassage })));
  for (const { adresse, juger } of demandes) {
    const attente = derniere + ${Math.max(0, Math.round(espacementMs))} - Date.now();
    if (attente > 0) await new Promise((resolve) => setTimeout(resolve, attente));
    derniere = Date.now();
    const r = await fetch(adresse.chemin, {
      cache: "no-store",
      redirect: "manual",
      headers: { ...adresse.entetes },
      method: adresse.methode ?? "GET",
    });
    const version = document.querySelector('meta[name="sovermap-version"]')?.getAttribute("content") ?? null;
    if (r.status === 403 && r.headers.get("x-vercel-mitigated") === "challenge") {
      return { origine: location.origin, version, adresses: adresses.length, checkpoint: nommer(adresse), ecarts, pareFeu };
    }
    const ecart = juger(adresse, r.type === "opaqueredirect" ? 300 : r.status, r.headers.get("x-vercel-mitigated"));
    if (ecart !== null) pareFeu.push(ecart);
  }
  const version = document.querySelector('meta[name="sovermap-version"]')?.getAttribute("content") ?? null;
  return { origine: location.origin, version, adresses: adresses.length, checkpoint: null, ecarts, pareFeu };
})()`);
}
