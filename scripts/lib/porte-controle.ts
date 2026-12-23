// What a closed production door must answer at each address of lib/porte.ts. One pure
// function, shared by `npm run probe:prod` (the production, from outside) and the e2e tests (the local build), so that
// both ask the same addresses and expect the same answers.
import { fr } from "../../lib/i18n/fr";
import type { AdressePorte } from "../../lib/porte";

export type Reponse = {
  status: number;
  contentType: string;
  texte: string;
  /** The origin the page was asked from: an online page must not point its share image at a local server. */
  origine?: string;
};

/**
 * Signs of Sovermap data. None may ever appear behind a closed door, written plainly, as HTML entities (checked on the
 * decoded text) or escaped inside a string of Next.js' page payload (\"statut\":).
 */
export const SIGNES_DE_DONNEES: readonly RegExp[] = [
  /raw\.githubusercontent\.com/i,
  /etat\.json/i,
  /donnees-courant/i,
  /\\?"statut\\?"\s*:/i,
];

/** The few entities React or a server may write in HTML, decoded, to compare texts as a reader sees them. */
export function texteLisible(html: string): string {
  return html
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/&#x27;|&#39;|&apos;/gi, "'")
    .replace(/&quot;|&#34;|&#x22;/gi, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export const estHtml = (r: Reponse) => /text\/html/i.test(r.contentType);

/** The texts a closed door shows, from the dictionary. */
export type TextesPorte = { question: string; titreAttente: string; statutAttente: string; titre404: string };

export const TEXTES_PORTE: TextesPorte = {
  question: fr.site.question,
  titreAttente: fr.attente.title,
  statutAttente: fr.attente.status,
  titre404: fr.notFound.title,
};

/**
 * The problems of one answer, in French; an empty list when the closed door answers as it must. It refers to nothing
 * imported (the texts come as a parameter): the browser script copies its source (scripts/lib/porte-navigateur.ts).
 */
export function ecartsPorte(adresse: AdressePorte, reponse: Reponse, textes: TextesPorte = TEXTES_PORTE): string[] {
  const ecarts: string[] = [];
  const ou =
    adresse.entetes === undefined ? adresse.chemin : `${adresse.chemin} (${Object.keys(adresse.entetes).join(", ")})`;
  const texte = texteLisible(reponse.texte);
  const statut = (attendu: number) => {
    if (reponse.status !== attendu) ecarts.push(`${ou} répond ${reponse.status}, pas ${attendu}`);
  };
  switch (adresse.attendu) {
    case "attente":
      statut(200);
      if (!estHtml(reponse)) ecarts.push(`${ou} n'est pas une page HTML`);
      for (const attendu of [textes.question, textes.titreAttente, textes.statutAttente]) {
        if (!texte.includes(attendu)) ecarts.push(`${ou} : la page d'attente ne dit pas « ${attendu} »`);
      }
      if (!/<link rel="icon" href="\/icon\.svg"/.test(reponse.texte))
        ecarts.push(`${ou} : l'icône de la page d'attente manque`);
      if (!/<link rel="icon" href="\/icon-96\.png"/.test(reponse.texte))
        ecarts.push(`${ou} : l'icône en PNG de la page d'attente manque`);
      if (!/<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"/.test(reponse.texte))
        ecarts.push(`${ou} : l'icône d'écran d'accueil manque`);
      {
        // The share image: absolute, /partage.png; from a page served online, in https and never on a local server.
        const local = (hote: string) => ["localhost", "127.0.0.1", "[::1]"].includes(hote);
        const og = /<meta property="og:image" content="([^"]+)"/.exec(reponse.texte)?.[1];
        let image: URL | null = null;
        try {
          image = og === undefined ? null : new URL(og);
        } catch {
          image = null;
        }
        const pageLocale = reponse.origine !== undefined && local(new URL(reponse.origine).hostname);
        if (image === null || image.pathname !== "/partage.png") ecarts.push(`${ou} : l'image de partage manque`);
        else if (!pageLocale && (image.protocol !== "https:" || local(image.hostname)))
          ecarts.push(`${ou} : l'image de partage pointe vers une adresse locale ou non https`);
      }
      break;
    case "attente-rsc":
      statut(200);
      if (!/text\/x-component/i.test(reponse.contentType))
        ecarts.push(`${ou} n'est pas une réponse de navigation interne`);
      if (!reponse.texte.includes(textes.statutAttente)) ecarts.push(`${ou} : ce n'est pas la page d'attente`);
      break;
    case "robots-ferme":
      statut(200);
      if (!/^Disallow:\s*\/\s*$/m.test(texte)) ecarts.push(`${ou} n'interdit pas tout`);
      if (/^Allow:/im.test(texte)) ecarts.push(`${ou} autorise une adresse`);
      break;
    case "plan-vide":
      statut(200);
      if (/<url>|<sitemap>/i.test(texte)) ecarts.push(`${ou} n'est pas vide`);
      break;
    case "fichier":
      statut(200);
      if (estHtml(reponse)) ecarts.push(`${ou} répond une page HTML, pas son fichier`);
      break;
    case "security-txt": {
      // RFC 9116 (lib/securite-txt.ts): the contact, a date of expiry still to come, the canonical address.
      statut(200);
      if (!/^text\/plain/i.test(reponse.contentType)) ecarts.push(`${ou} n'est pas du texte brut`);
      if (!/^Contact: mailto:security@sovermap\.com$/m.test(texte)) ecarts.push(`${ou} : le contact manque`);
      if (!/^Canonical: https:\/\/sovermap\.com\/\.well-known\/security\.txt$/m.test(texte))
        ecarts.push(`${ou} : l'adresse canonique manque`);
      const expire = Date.parse(/^Expires: (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)$/m.exec(texte)?.[1] ?? "");
      if (!Number.isFinite(expire)) ecarts.push(`${ou} : la date Expires manque ou est illisible`);
      else if (expire <= Date.now()) ecarts.push(`${ou} : la date Expires est passée`);
      else if (expire > Date.now() + 366 * 86_400_000) ecarts.push(`${ou} : la date Expires dépasse un an`);
      break;
    }
    case "introuvable":
      statut(404);
      if (estHtml(reponse) && !texte.includes(textes.titre404)) ecarts.push(`${ou} : ce n'est pas la page 404 du site`);
      break;
    case "refusee":
      if (reponse.status < 400 || reponse.status > 499)
        ecarts.push(`${ou} répond ${reponse.status}, pas un refus (4xx)`);
      if (/^image\//i.test(reponse.contentType)) ecarts.push(`${ou} sert une image`);
      break;
    default: {
      const jamais: never = adresse.attendu;
      ecarts.push(`${ou} : réponse attendue inconnue (${String(jamais)})`);
    }
  }
  for (const signe of SIGNES_DE_DONNEES) {
    if (signe.test(reponse.texte) || signe.test(texte))
      ecarts.push(`${ou} montre un signe de données (${signe.source})`);
  }
  return ecarts;
}

/**
 * The problem of one request that the firewall must refuse (lib/robots-ia.ts, REFUS_DU_PARE_FEU), in French; null when
 * it answers with the firewall's refusal: 403 and « x-vercel-mitigated: deny ». The message says what was read, so a
 * refusal of another kind shows, and names a method other than GET. It refers to nothing
 * imported: the browser script copies it.
 */
export function ecartPareFeu(
  adresse: { readonly chemin: string; readonly entetes?: Readonly<Record<string, string>>; readonly methode?: string },
  status: number,
  mitige: string | null,
): string | null {
  if (status === 403 && mitige === "deny") return null;
  const methode = adresse.methode === undefined ? "" : `${adresse.methode} `;
  const avec =
    adresse.entetes === undefined
      ? ""
      : ` (${Object.entries(adresse.entetes)
          .map(([cle, valeur]) => `${cle}: ${valeur}`)
          .join(", ")})`;
  return `${methode}${adresse.chemin}${avec} répond ${status}, x-vercel-mitigated ${mitige ?? "absent"} : pas le refus du pare-feu (403, deny)`;
}

/**
 * The problem of one of the site's own requests that the firewall must let through (lib/robots-ia.ts,
 * PASSAGES_DU_PARE_FEU), in French; null unless the firewall refuses it: 403 and « x-vercel-mitigated: deny ». It
 * refers to nothing imported: the browser script copies it.
 */
export function ecartPassage(
  adresse: { readonly chemin: string; readonly entetes?: Readonly<Record<string, string>>; readonly methode?: string },
  status: number,
  mitige: string | null,
): string | null {
  if (status !== 403 || mitige !== "deny") return null;
  const methode = adresse.methode === undefined ? "" : `${adresse.methode} `;
  const avec =
    adresse.entetes === undefined
      ? ""
      : ` (${Object.entries(adresse.entetes)
          .map(([cle, valeur]) => `${cle}: ${valeur}`)
          .join(", ")})`;
  return `${methode}${adresse.chemin}${avec} répond 403, x-vercel-mitigated deny : le pare-feu refuse une demande du site`;
}
