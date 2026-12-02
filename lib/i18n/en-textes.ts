// The words of the text pages in English (part E; plan K, step 2): lib/i18n/fr-textes.ts page for page, section for
// section, block for block, segment for segment, in the same order and under the same exports. Translated by the AI
// that wrote the French texts; the AI's line under the title on the same pages as in French (ia, lib/textes.ts). Each
// address is the French one after /en (spec.md, EX-26). The four legal pages (Report an error, Accessibility, Privacy,
// Legal notice) open on a notice, before their first section: the French version is authoritative, and a link leads
// to it. British English, with the vocabulary of lib/i18n/en.ts; the names of French bodies and the titles of French
// laws and decrees stay in French.
// English typography: no space before : ; ! ? or %, curly quotes “ ” (‘ ’ for the ‘State’ scope), dates as
// 29 November 2026, numbers as 1,920 and 37.2%.
import { CONTACT, CONTACT_SECURITE, HEBERGEUR } from "@/lib/editeur";
import { LOGICIELS } from "@/lib/credits";
import type { PageDeTexte, Segment } from "@/lib/textes";

const NBSP = " ";
const REVISION = "2026-11-22";
/** The pages revised in chantier 3 (F). */
const REVISION_C3 = "2026-11-29";
/** The pages revised after the owner's point 05 (01/12/2026): the publisher named, Brevo, the AI's line. */
const REVISION_POINT_05 = "2026-12-01";
/** The accessibility statement, with the English pages it covers (K, published on 03/12/2026). */
const REVISION_K = "2026-12-03";

/**
 * English typography for a text written with plain spaces. English puts no space before « : ; ! ? % » and its quotes
 * are typed as they are: nothing is added there. What stays from the French function is what must not break across
 * two lines (the review of E.11): a non-breaking space after « § », « No. » and « n° » before their number, inside a
 * date (21 June; 21 juin in a French title), between a standard and its version (WCAG 2.2) and between a number and
 * what it counts (200 lines). Applied to every text of every page, so that none can miss it.
 */
const MOIS =
  "January|February|March|April|May|June|July|August|September|October|November|December|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const UNITES =
  "lines|pixels|queries|names|days|domains|sites|seconds|hours|minutes|months|years|services|providers|files|characters|bytes|requests|companies|ministries|pages|layers";
export function typographie(texte: string): string {
  return texte
    .replace(/\b(No\.|[nN]°) (?=\d)/g, `$1${NBSP}`)
    .replace(/§ (?=\d)/g, `§${NBSP}`)
    .replace(new RegExp(`\\b(\\d{1,2}) (${MOIS})\\b`, "g"), `$1${NBSP}$2`)
    .replace(/\b(WCAG|EUPL|RGAA|Licence Ouverte) (?=\d)/g, `$1${NBSP}`)
    .replace(new RegExp(`(\\d) (${UNITES})\\b`, "g"), `$1${NBSP}$2`);
}

const segment = (s: Segment): Segment =>
  typeof s === "string"
    ? typographie(s)
    : "valeur" in s
      ? s
      : "citation" in s
        ? { citation: typographie(s.citation) }
        : { ...s, lien: typographie(s.lien) };

/** A page, its typography set. */
function soignee(p: PageDeTexte): PageDeTexte {
  return {
    ...p,
    titre: typographie(p.titre),
    description: typographie(p.description),
    chapo: typographie(p.chapo),
    sections: p.sections.map((s) => ({
      ...s,
      ...(s.titre === undefined ? {} : { titre: typographie(s.titre) }),
      blocs: s.blocs.map((b) =>
        "paragraphe" in b ? { paragraphe: b.paragraphe.map(segment) } : { liste: b.liste.map((e) => e.map(segment)) },
      ),
    })),
    sources: p.sources.map((s) => s.map(segment)),
    ...(p.avis === undefined ? {} : { avis: p.avis.map(segment) }),
  };
}

/**
 * The notice at the head of an English legal page (Report an error, Accessibility, Privacy, Legal notice), before its
 * first section: the French text is the one that counts, and the link leads to it, at its French address, in French
 * (hreflang).
 */
const versionFrancaise = (chemin: string): readonly Segment[] => [
  "This translation is provided for convenience; ",
  { lien: "the French version", vers: chemin, langue: "fr" },
  " is authoritative.",
];

export const aPropos: PageDeTexte = soignee({
  chemin: "/en/a-propos",
  court: "About",
  titre: "About Sovermap",
  description:
    "Sovermap is an independent site: every day, it measures, through the DNS, who serves French public websites, with its sources and its method.",
  chapo: "An independent site, with no connection to the French State.",
  sections: [
    {
      blocs: [
        {
          paragraphe: [
            "Yet it is not without ties to the companies it describes: it uses the free plans of Vercel (for the site) and of GitHub, a subsidiary of Microsoft (for the code and the data); its domain name is registered, for a fee, with Cloudflare, which also serves its DNS and routes its email free of charge; its outgoing messages go through Brevo. These companies may be among those it measures (see ",
            { lien: "Sovermap, put through its own X-ray", vers: "/en/radiographie-de-sovermap" },
            ").",
          ],
        },
        {
          paragraphe: [
            "Every day, Sovermap measures, through the DNS alone (the Internet’s directory), the French public websites on the official list of public-sector domain names, supplemented by other open sources: tens of thousands of registered domains, a small share of which makes up the ‘State’ scope.",
            " Their counts for the day are on the ",
            { lien: "Quality", vers: "/en/qualite" },
            " page.",
          ],
        },
        {
          paragraphe: [
            "For each one, it gives the company or the organisation that serves it, and the countries of its headquarters and of its parent company’s, layer by layer, with the source and the date of each layer.",
          ],
        },
        {
          paragraphe: ["It never visits the measured sites: no page is downloaded, no connection is opened to them."],
        },
        {
          paragraphe: [
            "Its code (EUPL 1.2 licence) and its data (Licence Ouverte 2.0) are public. Anyone can redo the measurement by hand: ",
            { lien: "the method", vers: "/en/methode" },
            " shows how, command by command.",
          ],
        },
        { paragraphe: ["The site has no accounts and no advertising, and sets no cookie or tracker of its own."] },
        {
          paragraphe: [
            "Its publisher is a private individual, who publishes it in a non-professional capacity (see the ",
            { lien: "legal notice", vers: "/en/mentions-legales" },
            "). To write to the site: ",
            { valeur: CONTACT },
            ".",
          ],
        },
      ],
    },
  ],
  sources: [
    ["Sovermap’s method, § 1 and § 3; the day’s counts, on the Quality page."],
    ["Sovermap’s register of sources (the official list of public-sector domain names)."],
  ],
  revision: REVISION_POINT_05,
  ia: true,
});

export const corrections: PageDeTexte = soignee({
  chemin: "/en/corrections",
  avis: versionFrancaise("/corrections"),
  court: "Report an error",
  titre: "Report an error",
  description:
    "Does a piece of Sovermap’s data seem wrong to you? How to report it, what happens next, and the right of reply.",
  chapo:
    "Sovermap can be wrong: a source running late, a company linked to the wrong parent company, a misclassified site. Report it: every report is read, and every correction is dated.",
  sections: [
    {
      titre: "How to report",
      blocs: [
        {
          liste: [
            [
              "Through a GitHub issue, with the template “Signaler une erreur” (report an error). Caution: an issue is public. Do not write any personal data in it.",
            ],
            [
              "By email, to ",
              { valeur: CONTACT },
              ". Your address is never published; the message is kept for one year at most (see ",
              { lien: "Privacy", vers: "/en/confidentialite" },
              ").",
            ],
          ],
        },
        {
          paragraphe: ["Give the address of the page, what seems wrong to you and, if you have one, a source."],
        },
      ],
    },
    {
      titre: "What happens next",
      blocs: [
        {
          liste: [
            ["The report is read, and checked against the sources of the layer concerned."],
            ["If the error is confirmed, the data is corrected at the next collection, and the correction is dated."],
            ["If the rule itself is at fault, the method changes version, and that day is marked “new rules”."],
          ],
        },
      ],
    },
    {
      titre: "The right of reply",
      blocs: [
        {
          paragraphe: [
            "Any person named or designated on the site has a right of reply. The request is addressed to the director of the publication, at ",
            { valeur: CONTACT },
            ", or to the site’s host (see the ",
            { lien: "legal notice", vers: "/en/mentions-legales" },
            "), which forwards it to the director without delay. It must be made within three months of the message in question being put online.",
          ],
        },
        {
          paragraphe: [
            "It is made by registered letter with acknowledgement of receipt, or by any other means that guarantees your identity and proves its receipt (décret n° 2007-1527, Article 1). It gives the references of the message in question and how to access it on the site, the name of its author if it is stated, the nature of the content (writing, sounds or images), the disputed passages and the substance of the requested reply (Article 2).",
          ],
        },
        {
          paragraphe: [
            "The reply is published free of charge, within three days of its receipt, following the message in question or accessible from it, for as long as that message remains online. It is limited to the length of that message, and to 200 lines at most.",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "Loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique, Article 1-1, III (right of reply), read on Légifrance on 29 November 2026.",
    ],
    [
      "Décret n° 2007-1527 du 24 octobre 2007 relatif au droit de réponse applicable aux services de communication au public en ligne, Articles 1 to 5.",
    ],
    ["Sovermap’s method, its versions and the journal of confirmed changes."],
  ],
  revision: REVISION_POINT_05,
  ia: false,
});

export const accessibilite: PageDeTexte = soignee({
  chemin: "/en/accessibilite",
  avis: versionFrancaise("/accessibilite"),
  court: "Accessibility",
  titre: "Accessibility statement",
  description:
    "Sovermap’s accessibility statement: fully compliant with RGAA 4.1.2 according to its self-assessment of 29 November 2026, without an external audit, and its limits.",
  chapo:
    "Sovermap is not required by law to publish this statement: it publishes it voluntarily. It applies to the site https://sovermap.com.",
  sections: [
    {
      titre: "Compliance status",
      blocs: [
        {
          paragraphe: [
            "Sovermap (https://sovermap.com) is fully compliant with the référentiel général d’amélioration de l’accessibilité (RGAA), version 4.1.2.",
          ],
        },
      ],
    },
    {
      titre: "Test results",
      blocs: [
        {
          paragraphe: [
            "The self-assessment of 29 November 2026, without an external audit, reveals that 100% of the criteria of RGAA version 4.1.2 are met: 69 applicable criteria, all met; 37 criteria not applicable (no video, no sound, no frame, no CAPTCHA, no personal data requested). The full grid, criterion by criterion, is published in the code repository (docs/audit-rgaa.md).",
          ],
        },
        {
          paragraphe: [
            "Its limits, stated plainly: no independent auditor has repeated it; it used no real screen reader, but a virtual screen reader, in the tests; a test on a real phone is carried out before the site opens. A defect that escaped this assessment is reported like an error (below).",
          ],
        },
      ],
    },
    {
      titre: "Non-accessible content",
      blocs: [
        { paragraphe: ["No non-compliance is known; no exemption is claimed."] },
        {
          paragraphe: [
            "Three pieces of content cannot be read in full without sight; each has its text equivalent, on the same page:",
          ],
        },
        {
          liste: [
            ["The Atlas’s three-dimensional globe: the table of countries, below the globe, gives the same figures."],
            ["A ministry’s constellation: the list of its domains, by operator, on the same page."],
            [
              "The map of France on the territories’ pages: the lists on the same page (regions, departments, communes and groups of communes) give the same territories, with their links.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Preparation of this statement",
      blocs: [
        {
          paragraphe: [
            "This statement was prepared on 29 November 2026, and updated on 30 November 2026 (the “Report an error” page added to the pages checked), then on 1 December 2026 (the assessment named for what it is: a self-assessment, without an external audit), then on 3 December 2026 (the same pages in English added to the pages checked).",
          ],
        },
        {
          paragraphe: [
            "Technologies used: HTML, CSS, SVG, JavaScript, WebGL (for the globe). The content of each page is in its HTML: it can be read without JavaScript. Two exceptions, a limit of Next.js (the site’s framework): the “not found” page of an address Sovermap does not know (a domain, an operator, a ministry, a country, a territory, a day of the log) and the “data unavailable” page are shown only with JavaScript.",
          ],
        },
        {
          paragraphe: [
            "Test environment: Microsoft Edge, Mozilla Firefox and WebKit (Safari’s engine), on a computer and on a phone (Pixel 7 profile), from 320 to 1,920 pixels wide, with the text enlarged to 200%, with increased text spacing, with the keyboard alone, and with reduced motion.",
          ],
        },
        {
          paragraphe: [
            "Tools: axe-core (automatic checks), html-validate (code validity), Guidepup’s virtual screen reader (what a person hears), Lighthouse, and the site’s end-to-end checks (colour contrast measured on the rendered image, keyboard navigation, headings, links, tables and forms).",
          ],
        },
        {
          paragraphe: [
            "Pages checked: the Atlas (the home page and its search), an X-ray in “Simple” and in “Expert” mode, the list of ministries, a ministry, “Compare two ministries”, an operator, a country, the territories, the Quality page, the Data page, the Method, the Legal notice, the Accessibility page, the Site map, the “Report an error” page (the contact, checked on 30 November 2026) and the error page (404); the same pages in English, checked on 30 November 2026.",
          ],
        },
      ],
    },
    {
      titre: "Feedback and contact",
      blocs: [
        {
          paragraphe: [
            "If you cannot access a piece of content or a service, write to contact@sovermap.com, or use the ",
            { lien: "Report an error", vers: "/en/corrections" },
            " page: we will tell you another way to access it, and the defect will be corrected.",
          ],
        },
      ],
    },
    {
      titre: "Remedies",
      blocs: [
        {
          paragraphe: [
            "If you have found an accessibility defect that prevents you from accessing a piece of content or a feature of the site, have reported it to us and have received no response from us, you can send your complaints or a request for referral to the Défenseur des droits:",
          ],
        },
        {
          liste: [
            ["write to it through the form on its website (defenseurdesdroits.fr);"],
            ["contact the delegate of the Défenseur des droits in your region;"],
            [
              "send it a letter by post, free of charge, without a stamp: Défenseur des droits, Libre réponse 71120, 75342 Paris CEDEX 07.",
            ],
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "Loi n° 2005-102 du 11 février 2005, Article 47 (as amended by ordonnance n° 2023-859); décret n° 2019-768, Article 2: a free site published by a private individual falls within none of the categories subject to the obligation.",
    ],
    [
      "RGAA 4.1.2, criteria and tests, and DINUM’s model accessibility statement (accessibilite.numerique.gouv.fr, read on 29 November 2026; version 5 of the RGAA is announced for the end of 2026).",
    ],
    [
      "The self-assessment grid (docs/audit-rgaa.md in the repository), the design journal (measured contrasts) and the site’s end-to-end tests.",
    ],
  ],
  revision: REVISION_K,
  ia: false,
});

export const glossaire: PageDeTexte = soignee({
  chemin: "/en/glossaire",
  court: "Glossary",
  titre: "Glossary",
  description:
    "Sovermap’s words explained simply: DNS, network (AS), operating company, parent company, CDN, SecNumCloud, confirmed, probable.",
  chapo: "The site’s words, in a few words each.",
  sections: [
    {
      blocs: [
        {
          liste: [
            [
              "DNS: the Internet’s directory. It translates a name into server addresses. Sovermap measures only the DNS.",
            ],
            ["Domain: a name registered with a registry, for example ", { valeur: "impots.gouv.fr" }, "."],
            [
              "Web name: the name under which a domain’s site is served, often ",
              { valeur: "www." },
              " followed by the domain.",
            ],
            ["Name servers: the servers that answer for a domain in the DNS."],
            ["CNAME: an alias. One name points to another name."],
            ["Address: an IPv4 or IPv6 address, where the name leads."],
            [
              "AS (autonomous system): a network of the Internet, identified by a number, for example ",
              { valeur: "AS16276" },
              ". Each address belongs to the network that announces it.",
            ],
            ["Operator: the company, or the public body, that operates a network (AS)."],
            [
              "Ultimate parent company: the company that controls the operating company, at the top of the chain of ownership.",
            ],
            [
              "Country of headquarters: the country where the company that serves the site has its headquarters, and that of its parent company; the farther of the two, the retained headquarters, sets the category. It is never the location of the servers.",
            ],
            [
              "CDN (content delivery network): a network placed in front of a site, which serves it to visitors from its own servers.",
            ],
            ["Hosted by: the operator whose network serves the site when no CDN sits in between."],
            [
              "Delivered by: the company whose CDN serves the site to visitors. Behind a CDN, the origin host is not observable from outside.",
            ],
            ["Confirmed: for each layer, at least two independent sources agree."],
            ["Probable: a single source, consistent."],
            [
              "Undetermined: the sources are missing or contradict each other; the disagreement is shown. Sovermap never guesses.",
            ],
            [
              "Outside the EU: the company that serves the site, or its parent company, has its headquarters outside the European Union.",
            ],
            [
              "‘State’ scope: the domains under ",
              { valeur: ".gouv.fr" },
              ", plus those of the State’s services and establishments listed by the Référentiel de l’organisation administrative de l’État (DILA) and SIG’s Observatoire, plus those of State agencies and of public higher education institutions (list of the Ministry of Higher Education). Their number for the day is on the ",
              { lien: "Quality", vers: "/en/qualite" },
              " page.",
            ],
            [
              "SecNumCloud: an ANSSI qualification for cloud offerings. That a company has at least one qualified offering does not mean that a site it serves uses it.",
            ],
            ["X-ray: a domain’s page, layer by layer, from its name to the country of headquarters."],
            ["Journal: the changes in hosting confirmed by two successive collections, day by day."],
          ],
        },
      ],
    },
  ],
  sources: [["Sovermap’s method (§ 2, vocabulary; § 3, scope; § 5, confidence levels; layer 8, SecNumCloud)."]],
  revision: REVISION,
  ia: true,
});

export const pourquoi: PageDeTexte = soignee({
  chemin: "/en/pourquoi-ca-compte",
  court: "Why it matters",
  titre: "Why it matters",
  description:
    "The country of a company’s headquarters can decide which law applies to the data it holds: the rules of the United States, the EU and France, one source per sentence.",
  chapo:
    "The country of a company’s headquarters can decide which law applies to the data it holds. Here are the rules, one source per sentence. Sovermap describes dependencies; it never says that a site is at fault.",
  sections: [
    {
      titre: "United States law",
      blocs: [
        {
          paragraphe: [
            "A United States law provides that the providers subject to United States law disclose, on lawful request, the data they hold, even when it is stored outside the United States (18 U.S.C. § 2713, added by the CLOUD Act of 2018).",
          ],
        },
      ],
    },
    {
      titre: "European law",
      blocs: [
        {
          paragraphe: [
            "Under European law, a request from a court or an authority of a third country is recognised only if it is based on an international agreement (GDPR, Article 48).",
          ],
        },
        {
          paragraphe: [
            "In 2020, the Court of Justice of the European Union invalidated the previous framework for data transfers between the Union and the United States (judgment of 16 July 2020, C-311/18).",
          ],
        },
        {
          paragraphe: [
            "The current framework was challenged in an action that the General Court of the European Union dismissed on 3 September 2025; an appeal has been brought before the Court of Justice (Implementing Decision 2023/1795; T-553/23; C-703/25 P).",
          ],
        },
      ],
    },
    {
      titre: "French law",
      blocs: [
        {
          paragraphe: [
            "Loi n° 2024-449 du 21 mai 2024 (Article 31) and its implementing decree, décret n° 2026-272 du 14 avril 2026 (published in the Journal officiel on 16 April 2026), require the State, its agencies and certain groupings, when they entrust data of particular sensitivity to a private cloud, to ensure that this data is protected against any access by the authorities of third countries, other than one authorised by European law.",
          ],
        },
        {
          paragraphe: [
            "The “Cloud au centre” doctrine (rule R9, on DINUM’s website, read on 22 November 2026) requires a SecNumCloud-qualified cloud offering for data of particular sensitivity. These rules depend on the sensitivity of the data, which Sovermap does not see.",
          ],
        },
      ],
    },
    {
      titre: "SecNumCloud",
      blocs: [
        {
          paragraphe: [
            "An ANSSI SecNumCloud qualification covers a designated service, not a company; among other things, it attests that this service offers protection against non-European law (qualification decision No. 3395/ANSSI/SDE/NP of 31 July 2026, SecNumCloud 3.2 framework).",
          ],
        },
        {
          paragraphe: [
            "This is why Sovermap will write, once it links the qualifications to the companies: ",
            {
              citation:
                "This company has at least one SecNumCloud-qualified offering. This does not mean that this site uses it.",
            },
          ],
        },
        {
          paragraphe: [
            "Hosting a site on a qualified offering does not remove the need to secure the site itself (ANSSI’s guide on hosting sensitive information systems).",
          ],
        },
      ],
    },
    {
      titre: "What Sovermap does not conclude from this",
      blocs: [
        {
          paragraphe: [
            "A dependency is not a fault. Sovermap sees neither a site’s data, nor how sensitive that data is, nor the contracts that bind its publisher to its providers.",
          ],
        },
      ],
    },
  ],
  sources: [
    ["18 U.S.C. § 2713 (Pub. L. 115-141, Division V, 2018), on uscode.house.gov and govinfo.gov."],
    [
      "Regulation (EU) 2016/679 (GDPR), Article 48; CJEU, 16 July 2020, C-311/18; Implementing Decision (EU) 2023/1795; General Court of the EU, 3 September 2025, T-553/23; appeal C-703/25 P.",
    ],
    ["Loi n° 2024-449 du 21 mai 2024, Article 31; décret n° 2026-272; DINUM’s “Cloud au centre” doctrine, rule R9."],
    [
      "ANSSI: qualification decision No. 3395/ANSSI/SDE/NP of 31 July 2026; guide on hosting sensitive information systems.",
    ],
    [
      "Sovermap’s legal framework (docs/juridique.md, § 1), where each text is cited with its address and the date it was read.",
    ],
  ],
  revision: REVISION,
  ia: true,
});

export const credits: PageDeTexte = soignee({
  chemin: "/en/credits",
  court: "Credits",
  titre: "Credits",
  description:
    "Sovermap’s code and its licence, the fonts under free licences, the free software and the base maps it is made of.",
  chapo: "The fonts, the software and the data that Sovermap is made of.",
  sections: [
    {
      titre: "The code",
      blocs: [{ paragraphe: ["The code is published under the EUPL 1.2 licence."] }],
    },
    {
      titre: "The fonts",
      blocs: [
        {
          paragraphe: [
            "The fonts are served by the site itself, under the SIL Open Font License 1.1; their licences are served with them.",
          ],
        },
        {
          liste: [
            ["Chakra Petch: Copyright 2018 The Chakra Petch Project Authors."],
            ["Manrope: Copyright 2019 The Manrope Project Authors."],
            ["IBM Plex Mono: Copyright 2017 IBM Corp."],
          ],
        },
      ],
    },
    {
      titre: "The free software",
      blocs: [
        {
          paragraphe: [
            "The free software of the site and of the collection, drawn from their dependencies, each with its version and its licence:",
          ],
        },
        // lib/credits.ts, written by scripts/credits.ts; tests/credits.test.ts fails when it no longer matches.
        {
          liste: LOGICIELS.map((l) => [`${l.nom}${l.version === null ? "" : ` ${l.version}`} (${l.licence} licence).`]),
        },
      ],
    },
    {
      titre: "The data",
      blocs: [
        { paragraphe: ["The globe’s base map: Natural Earth (public domain)."] },
        {
          paragraphe: [
            "The territories’ base map: IGN, ADMIN EXPRESS COG CARTO PE, November 2026 edition, Licence Ouverte 2.0; outlines simplified by Sovermap.",
          ],
        },
        { paragraphe: ["The other sources: Sovermap’s register of sources, in its public repository."] },
      ],
    },
  ],
  sources: [
    ["The site’s dependencies (package.json) and the fonts’ licences (public/licenses)."],
    ["Sovermap’s register of sources (entries 12 and 41)."],
  ],
  revision: REVISION_POINT_05,
  ia: false,
});

export const radiographieDeSovermap: PageDeTexte = soignee({
  chemin: "/en/radiographie-de-sovermap",
  court: "Sovermap, X-rayed",
  titre: "Sovermap, put through its own X-ray",
  description:
    "Sovermap, too, depends on companies whose parent company has its headquarters outside the European Union: its hosting, its data, its collection.",
  chapo:
    "Sovermap, too, depends on companies whose parent company has its headquarters outside the European Union. It says so, in the same words as for the sites it measures.",
  sections: [
    {
      titre: "The chain of sovermap.com, measured on 1 December 2026",
      ancre: "chaine-mesuree",
      blocs: [
        {
          paragraphe: [
            "Measured as every public site is: through the DNS only, then with the method’s tables (each address’s network according to IPtoASN, each network’s company, each company’s headquarters).",
          ],
        },
        {
          liste: [
            [
              "Name servers: two servers of Cloudflare (",
              { valeur: "addyson.ns.cloudflare.com" },
              ", ",
              { valeur: "ned.ns.cloudflare.com" },
              "), on the network AS13335 of Cloudflare, Inc., whose headquarters is in the United States. The zone is signed (DNSSEC).",
            ],
            [
              "Site: sovermap.com and www.sovermap.com answer from two addresses (",
              { valeur: "216.198.79.1" },
              ", ",
              { valeur: "64.29.17.1" },
              ") that IPtoASN assigns to the network AS16509 of Amazon.com, Inc., whose headquarters is in the United States: the method therefore files the site under Amazon. It does not see Vercel Inc., which hosts and serves it from these addresses (its free “Hobby” plan; headquarters in the United States); its server functions run in the Paris region (",
              { valeur: "cdg1" },
              ").",
            ],
            [
              "Mail: the messages written to the site’s addresses are routed by Cloudflare (",
              { valeur: "route1.mx.cloudflare.net" },
              " to ",
              { valeur: "route3.mx.cloudflare.net" },
              "), on the same network AS13335. Those the site sends go out through Brevo SAS, whose headquarters is in France: the zone publishes their two signing keys (DKIM), as aliases to Brevo (",
              { valeur: "brevo1._domainkey" },
              " and ",
              { valeur: "brevo2._domainkey" },
              ").",
            ],
            [
              "Certificates: only the authority named in the zone (CAA records) is allowed to issue them for sovermap.com: Let’s Encrypt (",
              { valeur: "letsencrypt.org" },
              ").",
            ],
            ["Domain name: registered with Cloudflare, Inc., its registrar."],
            [
              "Data and collection, outside this chain: the data is published on GitHub, and the collection runs on the servers of GitHub Actions; GitHub belongs to Microsoft Corporation, whose headquarters is in the United States.",
            ],
            ["In your browser: nothing but the site itself. No font, no script, no image comes from another domain."],
            [
              "Its content security policy (CSP) allows no other domain, but keeps one leeway, “unsafe-inline”, for scripts: Next.js writes each page’s data in small inline scripts, and the two other ways do not suit pages kept in a cache (a code at each visit, or an integrity that only covers external scripts). Site analysis tools note it; the details are in the repository’s SECURITY.md file.",
            ],
          ],
        },
        {
          paragraphe: [
            "Why these choices: free plans, for a project with almost no budget. This is not a recommendation.",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "The measurement of 1 December 2026: the DNS answers of two resolvers, validated by DNSSEC (1.1.1.1 and, that day, 8.8.8.8: the collection’s second resolver, 9.9.9.9, was refusing the queries of the measuring computer); IPtoASN, a copy of 20 November 2026 kept in the public repository; the method’s tables of networks and companies (Amazon.com, Inc. and Cloudflare, Inc.: their registry and their documents, cited in these tables).",
    ],
    [
      "Brevo: its legal notice and its general terms and conditions (version of 1 October 2025), read on 1 December 2026.",
    ],
    ["Sovermap’s technical plan (hosting, decisions D2 and C3-1; quotas)."],
    ["The site’s security policy (no third parties) and its end-to-end tests (no request to another domain)."],
  ],
  // The chain measured again on 01/12/2026 (F.5; the owner's point 05: Universal SSL off, so Let's Encrypt alone in the
  // CAA; Brevo's DKIM), as the French page.
  revision: "2026-12-01",
  ia: false,
});

export const methode: PageDeTexte = soignee({
  chemin: "/en/methode",
  court: "Method",
  titre: "The method",
  description:
    "How Sovermap measures each public website through the DNS, layer by layer, with two sources for “confirmed”, and how to redo each measurement by hand.",
  chapo: "How Sovermap measures each public website, layer by layer, and how to redo each measurement by hand.",
  sections: [
    {
      titre: "What Sovermap shows, and what it does not show",
      ancre: "ce-que-sovermap-montre",
      blocs: [
        { paragraphe: ["It shows, for each domain on the reference list:"] },
        {
          liste: [
            ["whether it responds, and its name servers;"],
            [
              "its addresses, its network, the operator of that network (a company or a public body), its ultimate parent company and the country of each one’s headquarters;",
            ],
            ["whether a content delivery network (CDN) is placed in front of the site;"],
            [
              "whether the company has at least one SecNumCloud-qualified offering (coming soon: meanwhile, the record says that the qualifications are not yet linked to the companies);",
            ],
            ["aggregates, and the changes confirmed day after day."],
          ],
        },
        { paragraphe: ["It does not show:"] },
        {
          liste: [
            ["where the servers are physically located;"],
            ["where users’ data is stored;"],
            ["the State’s internal systems;"],
            ["whether a site respects the law;"],
            ["the origin host hidden behind a CDN (“not observable”)."],
          ],
        },
        {
          paragraphe: [
            "The site’s question, “Who hosts the French State?”, is read in its everyday sense: who serves its sites to visitors. When a content delivery network (CDN) is placed in front of a site, Sovermap writes “delivered by”, not “hosted by”: the CDN serves the site, but the origin host, behind it, is not observable from outside.",
          ],
        },
        {
          paragraphe: [
            "A dependency is not a fault, and Sovermap never judges whether a choice is lawful: the rules depend on the sensitivity of the data, which it does not see (see ",
            { lien: "Why it matters", vers: "/en/pourquoi-ca-compte" },
            ").",
          ],
        },
      ],
    },
    {
      titre: "What is measured",
      blocs: [
        {
          paragraphe: [
            "The official list of public-sector domain names (DINUM), supplemented by other open sources. Internal or technical names (interministerial network, pre-production, acceptance testing, tools) are neither measured nor displayed. The figure counts each registered domain only once, by its web name: ",
            { valeur: "www." },
            " if it responds, otherwise the domain itself.",
          ],
        },
        {
          paragraphe: [
            "The headline figure covers the ‘State’ scope: the domains under ",
            { valeur: ".gouv.fr" },
            ", plus those of the State’s services and establishments listed by DILA’s Référentiel and SIG’s Observatoire, plus those of State agencies and of public higher education institutions (list of the Ministry of Higher Education). Their number for the day is on the Quality page. The figure limited to the domains under ",
            { valeur: ".gouv.fr" },
            " is published alongside.",
          ],
        },
      ],
    },
    {
      titre: "The chain of layers",
      blocs: [
        {
          liste: [
            ["The domain."],
            ["Its name servers."],
            ["Its addresses, and the chain of its aliases."],
            ["The network that announces each address, established by two independent sources."],
            ["The operator of that network, a company or a public body."],
            ["Its ultimate parent company (GLEIF, then an official register or the group’s annual report)."],
            [
              "The country of each one’s headquarters: a site depends on a headquarters outside the European Union as soon as the company that serves it, or its ultimate parent company, has its own there; its category follows the farther of the two.",
            ],
            [
              "SecNumCloud: does the company have at least one qualified offering? This does not mean that the site uses it. The linking of the qualifications to the companies is in progress.",
            ],
            ["The CDN placed in front of the site, recognised by an alias or by its network."],
            ["The domain’s email, outside the headline figure."],
          ],
        },
      ],
    },
    {
      titre: "The confidence levels",
      blocs: [
        {
          liste: [
            [
              "Confirmed: for each layer, at least two independent sources agree. Every day, all the domains in the ‘State’ scope are submitted again to a European control resolver (Quad9).",
            ],
            ["Probable: a single source, consistent."],
            [
              "Undetermined: the sources are missing or contradict each other; the disagreement is shown. The share of “undetermined” is published every day.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Before publishing",
      blocs: [
        {
          liste: [
            ["A change is published only after two successive collections that agree."],
            [
              "If a collection changes more than 2% of the classifications, nothing is published, and the previous day’s state stays displayed.",
            ],
            ["Witness domains, whose behaviour is known, are checked at each collection."],
            ["Beyond 2% of domains whose failure the control resolver does not confirm, nothing is published."],
            [
              "The measurement is polite: a user agent that identifies itself, no request to the measured sites, and a limited rate. The aim is never to exceed 10 queries per second to any one server. A tolerance judges the trial of each new version of the collection: never more than 15 queries in one second to any one server, and at most one second above 10 (or 0.1% of the seconds, if that is more). It does not judge a day’s publication: every day, the Quality page publishes the collection’s overruns, the resolver’s own queries included (its DNSSEC validation, for example), which are then examined.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Redoing a measurement by hand",
      blocs: [
        {
          paragraphe: [
            "On Windows: ",
            { valeur: "Resolve-DnsName -Name www.impots.gouv.fr -Server 9.9.9.9" },
            ". On macOS or Linux: ",
            { valeur: "dig www.impots.gouv.fr @9.9.9.9" },
            ". Each X-ray gives, in expert mode, the commands for each of its layers.",
          ],
        },
      ],
    },
    {
      titre: "Sovermap and the eGovernment Benchmark 2026",
      blocs: [
        {
          paragraphe: [
            "The European Commission publishes, in the eGovernment Benchmark 2026, a pilot indicator: 37.2% of government websites were hosted on infrastructure ultimately controlled by an organisation whose headquarters is outside the European Union (snapshot of November 2025, European aggregate). This indicator’s chain is the same as Sovermap’s: address, network, organisation, ultimate owner, country of headquarters, without geolocation.",
          ],
        },
        {
          paragraphe: [
            "The two figures differ in their scope (the Union’s government websites, with no French figure published; here, the French State’s domains), in their date and their frequency (a single snapshot; here, every day), and in their threshold of proof (here, two sources per layer for “confirmed”). They therefore cannot be compared directly.",
          ],
        },
      ],
    },
    {
      titre: "The versions of the method",
      blocs: [
        {
          liste: [
            ["0.1 (18 November 2026): first draft, tested on 21 real names."],
            [
              "0.2 (19 November 2026): internal names excluded, the unit and the scope of the figure, the check of all the State’s domains.",
            ],
            [
              "0.2 (collection v1) (20 November 2026): email measured, the registered domain, established from the Public Suffix List, the witness domains and the DNS failures among the safeguards.",
            ],
            [
              "0.2.1 (21 November 2026): the “internal subzone” rule and its safeguards, the order and the pace of the measurement.",
            ],
            [
              "0.2.2 (21 November 2026): the ‘State’ scope extended to the sites listed by SIG’s Observatoire and to public higher education institutions, with the reasons for each domain.",
            ],
            ["0.2.3 (22 November 2026): the “technical tool” rule never excludes a site listed by SIG’s Observatoire."],
            [
              "0.2.4 (22 November 2026): the resolver asks for full names (without minimisation), which makes it send fewer queries; no effect on the figure.",
            ],
            [
              "0.2.5 (22 November 2026): a SecNumCloud-qualified service is linked to a company only through its qualification decision, and only current qualifications count; the top of a chain is the company that no other company consolidates.",
            ],
            [
              "0.3 (22 November 2026): a site counts as dependent on a headquarters outside the European Union when the company that serves it, or its ultimate parent company, has its headquarters there; the record shows both headquarters and the one retained, the farther one.",
            ],
            [
              "0.3.1 (24 November 2026): the addresses of the online procedures tracked by DINUM’s Observatoire enter the measured list, without changing anything in the ‘State’ scope.",
            ],
            [
              "0.3.2 (24 November 2026): the 3% of domains outside the ‘State’ scope submitted again each day to the control resolver follow a rotation of 33 days, set by their name, instead of a random draw; a name that is not submitted again keeps the agreement of its last check as long as what serves it does not change, 40 days at most; behind a CDN, a name’s networks are published by their AS number alone.",
            ],
            [
              "0.3.3 (29 November 2026): a failing name or zone keeps the failure code of its published record as long as it keeps failing; two consecutive days of failure are enough to publish a failure, whatever their codes. The rule of the figure does not change, but such a failure is published a little earlier: the figures may move a little; the published files grow less each day.",
            ],
          ],
        },
      ],
    },
  ],
  sources: [
    ["Sovermap’s method, docs/methode.md (§ 1 to § 7, § 10 and § 11), in its public repository."],
    ["European Commission, eGovernment Benchmark 2026 (report under the CC BY 4.0 licence), read on 18 November 2026."],
  ],
  // 23/11/2026: the reading of the site's question beside “delivered by” (brief E.1).
  revision: "2026-11-23",
  ia: true,
});

export const confidentialite: PageDeTexte = soignee({
  chemin: "/en/confidentialite",
  avis: versionFrancaise("/confidentialite"),
  court: "Privacy",
  titre: "Privacy",
  description:
    "What Sovermap knows about its visitors: no cookie or tracker of its own; its host’s logs; the messages written to it; your rights.",
  chapo:
    "Sovermap has no accounts, no cookies and no trackers. All that remains is its host’s technical logs, the messages you write to it and, rarely, a challenge from its firewall.",
  sections: [
    {
      titre: "The data controller",
      blocs: [
        {
          paragraphe: [
            "The data controller is Sovermap’s publisher, a private individual acting in a non-professional capacity (see the ",
            { lien: "legal notice", vers: "/en/mentions-legales" },
            "). The publisher can be reached at ",
            { valeur: CONTACT },
            ".",
          ],
        },
      ],
    },
    {
      titre: "No cookies, no trackers",
      blocs: [
        {
          paragraphe: [
            "Sovermap sets no cookie of its own and writes nothing in your browser. It loads nothing from another domain: no font, no script, no image, no audience measurement. There is therefore no banner to accept. When you follow a link to another site, your browser does not tell it that you come from Sovermap.",
          ],
        },
        {
          paragraphe: [
            "One exception comes from its host, Vercel: a visitor mistaken for a bot may be shown a challenge. After a successful challenge, Vercel keeps in that browser a technical security cookie, a “challenge session”, valid for one hour and tied to that browser (Vercel’s documentation of its firewall concepts, read on 22 November 2026); Sovermap does not read it. Vercel’s bot protection is turned off on this site; what remains active is its automatic protections against attacks, and a rule of the site, with no challenge and no cookie: it refuses the reading of the X-rays to the declared AI training bots alone, and refuses to everyone a few requests the site never makes itself (status read on 1 December 2026). Its “Attack Challenge Mode”, a challenge for every visitor, remains off: it would be turned on only during a real attack.",
          ],
        },
        {
          paragraphe: [
            "The rule that applies is Article 82 of the loi Informatique et Libertés (the French Data Protection Act): it exempts from consent what is strictly necessary for an online communication service expressly requested by the user. Among its examples, the CNIL cites the trackers that ensure the security of an authentication mechanism, ",
            { citation: "for example by limiting robotic or unexpected access attempts" },
            // The CNIL's words are French: the page keeps its French title, and the quotation says it is translated.
            ` (its page “Cookies et traceurs${NBSP}: que dit la loi${NBSP}?”, read on 23 November 2026; our translation).`,
          ],
        },
      ],
    },
    {
      titre: "The host’s technical logs",
      blocs: [
        {
          paragraphe: [
            "Like any host, Vercel Inc. records, for each request, the visitor’s IP address, browser and time. These logs serve to run and protect the site. The publisher is responsible for them; Vercel acts on the publisher’s behalf, as a processor (within the meaning of the GDPR).",
          ],
        },
        {
          paragraphe: [
            "Its terms also allow it, during and after the contract, to use the data its service generates, its logs included, “for any business purposes in its sole discretion”, and to disclose them only in aggregate or de-identified form; they say it processes personal data as a controller or as a processor, as applicable. Its privacy notice applies to what it processes as a controller; it lists the IP address of visitors to its customers’ sites among the information it receives from them, and excludes what it processes on a customer’s behalf, which that customer’s own notice governs: for this site, this page.",
          ],
        },
        {
          liste: [
            [
              "Legal basis: the publisher’s legitimate interest in running and protecting the site (GDPR, Article 6(1)(f)).",
            ],
            [
              "Retention: Vercel’s dashboard shows one hour of runtime logs on the site’s free plan (its documentation, updated on 28 August 2026). Neither its terms, nor its privacy notice, nor its data processing addendum (last updated on 17 March 2026, which says it applies to the Pro and Enterprise plans) gives a period for keeping these logs.",
            ],
            [
              "Transfer: Vercel Inc. has its headquarters in the United States (440 N Barranca Avenue #4133, Covina, CA 91723). Its privacy policy states that it complies with the EU-U.S. Data Privacy Framework, the subject of the European Commission’s adequacy decision (EU) 2023/1795. An appeal against the judgment of the General Court of the EU that upheld this decision is pending before the Court of Justice (case C-703/25 P; no judgment known as of 29 November 2026).",
            ],
          ],
        },
      ],
    },
    {
      titre: "Reports",
      blocs: [
        {
          liste: [
            [
              "A GitHub issue is public: anyone can read it. The privacy policy of GitHub, Inc. applies to it; it states that GitHub complies with the EU-U.S. Data Privacy Framework. Do not write any personal data in it.",
            ],
            [
              "Messages written to ",
              { valeur: CONTACT },
              " or to ",
              { valeur: CONTACT_SECURITE },
              " go through the email routing of Cloudflare, Inc., which forwards them to the publisher’s mailbox, with an email provider established in the United States. They are used only to handle the request (a correction, a flaw), on the basis of the publisher’s legitimate interest in keeping the site accurate and secure (GDPR, Article 6(1)(f)), and are kept for one year at most. Cloudflare and this provider state that they comply with the EU-U.S. Data Privacy Framework.",
            ],
            [
              "The site’s replies go out from ",
              { valeur: CONTACT },
              " through Brevo SAS, a company established in Paris, which sends them on the publisher’s behalf, as a processor (within the meaning of the GDPR): the recipient’s address and the message pass through it. Its terms say that it hosts the data with OVH, in France, and with Google Cloud, in the European Union, and that it uses Cloudflare (content delivery network and firewall); they give no period for keeping the sending logs.",
            ],
          ],
        },
      ],
    },
    {
      titre: "What Sovermap measures",
      blocs: [
        {
          paragraphe: [
            "The data measured concerns organisations and companies, not people. The rare DNS fields that may contain personal data (an administrator’s email address in an SOA record, the registries’ contacts) are never kept.",
          ],
        },
      ],
    },
    {
      titre: "Your rights",
      blocs: [
        {
          paragraphe: [
            "You can request access to your data, its rectification, its erasure or the restriction of its processing, or object to it (GDPR, Articles 15 to 21), by writing to ",
            { valeur: CONTACT },
            ". You can also lodge a complaint with the CNIL (GDPR, Article 77).",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "Regulation (EU) 2016/679 (GDPR): Articles 6, 13, 15 to 21, 28 and 77, and Chapter V; Implementing Decision (EU) 2023/1795.",
    ],
    [
      "Loi n° 78-17, Article 82 (cookies and trackers); the CNIL’s guidelines, délibération n° 2020-091 du 17 septembre 2020.",
    ],
    [
      "Vercel’s pages: its terms (updated on 19 October 2026; sections 4, 11.1 and 11.4), its privacy policy (“Privacy Notice”, updated on 1 June 2026) and its data processing addendum (updated on 17 March 2026), read on 30 November 2026; its documentation of logs (Hobby plan, updated on 28 August 2026), read on 29 November 2026; the status of its firewall for this site, read on 1 December 2026.",
    ],
    [
      "Cloudflare’s privacy policy (effective 4 November 2025) and GitHub’s privacy statement (effective 27 April 2026), read on 29 November 2026.",
    ],
    [
      "Notice of appeal C-703/25 P, Official Journal of the European Union, C/2025/6610 of 22 December 2025 (against the General Court’s judgment T-553/23 of 3 September 2025).",
    ],
    [
      "Brevo: its legal notice, its privacy policy and its general terms and conditions (version of 1 October 2025), including its data processing agreement and the list of its sub-processors, read on 1 December 2026.",
    ],
    ["Sovermap’s legal framework (docs/juridique.md, § 2.1 and § 2.2)."],
  ],
  // 30/11/2026: as the French: what Vercel's documents say of the logs, and the firewall's rule (the reviews of PR 11).
  // 01/12/2026: as the French: the publisher named on the legal notice, Brevo, the firewall's state read again.
  revision: REVISION_POINT_05,
  ia: false,
});

export const sources: PageDeTexte = soignee({
  chemin: "/en/sources",
  court: "Sources",
  titre: "Sources and attributions",
  description:
    "Sovermap’s sources: their public register, its decisions, the day’s downloads and the attributions, with the actual date of each file.",
  chapo:
    "Sovermap publishes only what its sources allow it to republish. Each has its entry in a public register, before any use.",
  sections: [
    {
      titre: "The register",
      blocs: [
        {
          paragraphe: [
            "Each source has its entry in the project’s register, the file ",
            { valeur: "docs/sources.md" },
            " in Sovermap’s public repository: its producer, its address, what Sovermap takes from it, its licence or its terms quoted word for word with the date they were read, its robots.txt file, its limits, its attribution and the decision taken.",
          ],
        },
        {
          paragraphe: [
            "A new source, or a change of decision, enters the register first, before any use. A site’s robots.txt file is read before any other request to it. An anti-bot protection is never circumvented: a file closed to bots is retrieved by hand, in an ordinary browser, and dated.",
          ],
        },
      ],
    },
    {
      titre: "The decisions",
      blocs: [
        {
          liste: [
            ["Retained: the source establishes facts that Sovermap publishes, in keeping with its terms."],
            [
              "Retained for checks only: it serves to verify, never to classify on its own; nothing from it is republished.",
            ],
            ["Set aside, sometimes for now: it is not used; its entry says why, and what it would take to reopen it."],
            ["Pending: it requires a contact address or a manual retrieval."],
          ],
        },
      ],
    },
  ],
  sources: [["Sovermap’s register of sources (docs/sources.md): its rules and its possible decisions."]],
  revision: REVISION,
  ia: false,
});

/**
 * The legal notice (brief of chantier 3, F.1; the owner's point 05, (2)(c)), as the French one: the publisher and
 * director of the publication, a private individual publishing as a non-professional, named here and on the French
 * page only (the name comes from the server's environment, lib/editeur-nom.ts, never from the repository); their
 * address and telephone private (LCEN, article 1-1, II), their identity held by the host (C.11, done); the host, the
 * other services, the right of reply. Without a name, the page says “a private individual”: the lists of pages (footer,
 * plan, sitemap) use that version, which names no one.
 */
export function mentionsLegalesAvec(nom: string | null): PageDeTexte {
  return soignee({
    chemin: "/en/mentions-legales",
    avis: versionFrancaise("/mentions-legales"),
    court: "Legal notice",
    titre: "Legal notice",
    description:
      "Sovermap’s publisher, its host, its other services and the right of reply, under Article 1-1 of the loi pour la confiance dans l’économie numérique.",
    chapo: "Who publishes Sovermap, who hosts it, and how to write to the site.",
    sections: [
      {
        titre: "The publisher",
        blocs: [
          {
            paragraphe: [
              `Publisher and director of the publication: ${nom === null ? "a private individual" : `${nom}, private individual`}, in a non-professional capacity.`,
            ],
          },
          {
            paragraphe: [
              `${nom === null ? "Their name, address and telephone number are not published" : "Their address and telephone number are not published"}: Article 1-1, II, of the loi pour la confiance dans l’économie numérique (the French law on confidence in the digital economy) allows this for a person who publishes a site in a non-professional capacity, provided that they have given their host their personal identification details. Their identification details (surname, first names, home address and telephone number) have been given to the host, Vercel: they are recorded in the account that hosts the site.`,
            ],
          },
          { paragraphe: ["To write to the site and its director of the publication: ", { valeur: CONTACT }, "."] },
        ],
      },
      {
        titre: "The host",
        blocs: [
          {
            paragraphe: [
              `${HEBERGEUR.nom}, ${HEBERGEUR.adresseAnglaise}. Vercel publishes no telephone number in its privacy policy, in its terms or on its contact pages (read on 29 November 2026).`,
            ],
          },
        ],
      },
      {
        titre: "The other services",
        blocs: [
          {
            liste: [
              ["The domain name, its DNS and the email routing: Cloudflare, Inc., San Francisco, United States."],
              ["The site’s outgoing email: Brevo SAS, Paris, France."],
              [
                "The code and the data files: GitHub, Inc., San Francisco, United States, a subsidiary of Microsoft Corporation.",
              ],
            ],
          },
        ],
      },
      {
        titre: "The right of reply",
        blocs: [
          {
            paragraphe: [
              "Any person named or designated on the site has a right of reply. The request is addressed to the director of the publication, at ",
              { valeur: CONTACT },
              ", or to the host, which forwards it to the director without delay. It must be made within three months of the message in question being put online. The reply is published within three days of its receipt, following that message or accessible from it (see ",
              { lien: "Report an error", vers: "/en/corrections" },
              ").",
            ],
          },
        ],
      },
    ],
    sources: [
      [
        "Loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique, Article 1-1 (I, II and III), version in force, read on Légifrance on 29 November 2026; décret n° 2007-1527 du 24 octobre 2007 (online right of reply).",
      ],
      [
        "Vercel, privacy policy (updated on 1 June 2026) and terms (updated on 19 October 2026), read on 29 November 2026.",
      ],
      [
        "Brevo: its legal notice and its general terms and conditions (version of 1 October 2025), read on 1 December 2026.",
      ],
    ],
    revision: REVISION_POINT_05,
    ia: false,
    horsIndex: true,
  });
}

/** The legal notice without the publisher's name: for the lists of pages, the sitemap's filter and the tests. */
export const mentionsLegales: PageDeTexte = mentionsLegalesAvec(null);

/**
 * The site map (RGAA 4.1.2, criterion 12.1; MEGA C3, G.3): with the main menu, the second way to every page. The search
 * of the Atlas finds the domains, not the pages: a map, linked from the footer of every page, finds the pages.
 */
export const planDuSite: PageDeTexte = soignee({
  chemin: "/en/plan-du-site",
  court: "Site map",
  titre: "Site map",
  description:
    "All of Sovermap’s pages: the data (the Atlas, the ministries, the operators, the territories, the procedures, the journal), the method and the site.",
  chapo: "All of Sovermap’s pages, by section.",
  sections: [
    {
      titre: "The data",
      blocs: [
        {
          liste: [
            [
              { lien: "The Atlas", vers: "/en" },
              ": the share of the State’s sites that depend on a headquarters outside the European Union, the countries of the headquarters, and the search for a domain.",
            ],
            [
              { lien: "The ministries", vers: "/en/ministeres" },
              " and the State services, each with its domains; ",
              { lien: "Compare two ministries", vers: "/en/ministeres/comparer" },
              ".",
            ],
            [
              { lien: "The companies and organisations", vers: "/en/societes" },
              " that host or deliver the measured sites, each with its domains.",
            ],
            [
              { lien: "The territories", vers: "/en/territoires" },
              ": the regions, the departments, the communes and the groups of communes.",
            ],
            [{ lien: "The online procedures", vers: "/en/demarches" }, " and what serves each of them."],
            [{ lien: "The journal", vers: "/en/journal" }, " of confirmed changes, day by day."],
            [{ lien: "Quality and freshness", vers: "/en/qualite" }, " of the day’s collection."],
            [{ lien: "The open data", vers: "/en/donnees" }, ": the day’s files, their licences and their checksums."],
            [
              "One X-ray in English per domain in the ‘State’ scope, and one page per country of headquarters: the Atlas’s search finds each of these domains, and the pages of the ministries, of the companies and of the countries lead to them; the X-rays of the other measured domains are in French only.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Understanding",
      blocs: [
        {
          liste: [
            [{ lien: "The method", vers: "/en/methode" }, ", which can be redone by hand."],
            [{ lien: "The sources", vers: "/en/sources" }, ", their licences and their limits."],
            [{ lien: "Why it matters", vers: "/en/pourquoi-ca-compte" }, "."],
            [{ lien: "The glossary", vers: "/en/glossaire" }, "."],
            [{ lien: "Sovermap put through its own X-ray", vers: "/en/radiographie-de-sovermap" }, "."],
          ],
        },
      ],
    },
    {
      titre: "The site",
      blocs: [
        {
          liste: [
            [{ lien: "About", vers: "/en/a-propos" }, "."],
            [{ lien: "Report an error", vers: "/en/corrections" }, "."],
            [{ lien: "Accessibility", vers: "/en/accessibilite" }, "."],
            [{ lien: "Privacy", vers: "/en/confidentialite" }, "."],
            [{ lien: "Credits", vers: "/en/credits" }, "."],
            [{ lien: "Legal notice", vers: "/en/mentions-legales" }, "."],
          ],
        },
      ],
    },
  ],
  sources: [["The site’s pages, and criterion 12.1 of RGAA 4.1.2 (DINUM): a menu and a site map."]],
  revision: REVISION_C3,
  ia: false,
});

/** Every text page, in the order of the site's footer. */
export const PAGES_DE_TEXTE: readonly PageDeTexte[] = [
  aPropos,
  methode,
  pourquoi,
  glossaire,
  sources,
  radiographieDeSovermap,
  corrections,
  accessibilite,
  confidentialite,
  credits,
  mentionsLegales,
  planDuSite,
];
