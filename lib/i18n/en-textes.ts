// The words of the text pages in English (part E; plan K, step 2): lib/i18n/fr-textes.ts page for page, section for
// section, block for block, segment for segment, in the same order and under the same exports. Each
// address is the French one after /en (spec.md, EX-26). The three legal pages (Report an error, Privacy, Legal
// notice) open on a notice, before their first section: the French version is authoritative, and a link leads
// to it. British English, with the vocabulary of lib/i18n/en.ts; the names of French bodies and the titles of French
// laws and decrees stay in French.
// English typography: no space before : ; ! ? or %, curly quotes “ ”, dates as
// 29 November 2026, numbers as 1,920 and 37.2%.
import { CONTACT, CONTACT_SECURITE, HEBERGEUR } from "@/lib/editeur";
import { LOGICIELS } from "@/lib/credits";
import type { Bloc, PageDeTexte, Section, Segment } from "@/lib/textes";
import { NOMS_COURTS } from "./navigateur-coque";
import { REPONSES_EN } from "./reponses";

const NBSP = " ";
/** The day the pages were last rewritten, in one of their two languages: the site maps give it, so it is a true one. */
const REVISION = "2026-12-23";
/** The privacy and legal pages, whose words have not moved since. */
const REVISION_LEGALE = "2026-12-14";

/**
 * English typography for a text written with plain spaces. English puts no space before « : ; ! ? % » and its quotes
 * are typed as they are: nothing is added there. What stays from the French function is what must not break across
 * two lines: a non-breaking space after « § », « No. » and « n° » before their number, inside a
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
    : "valeur" in s || "donnee" in s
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
 * The notice at the head of an English legal page (Report an error, Privacy, Legal notice), before its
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
  titre: NOMS_COURTS.en["/a-propos"],
  description:
    "Sovermap is an independent public measuring instrument. Every day, through the DNS, it records who hosts the websites of the French state and local authorities.",
  chapo:
    "Every day, Sovermap measures who hosts the websites of the French state and local authorities. It is an independent site, with no connection to the state.",
  sections: [
    {
      titre: "What is Sovermap?",
      blocs: [
        {
          paragraphe: [
            "Sovermap is a public measuring instrument. Every day, through the DNS alone, it records who hosts the websites of the French state and of other French public bodies, communes included. It shows the operator, its parent company and the country of their headquarters, with the level of proof of each fact.",
          ],
        },
        {
          paragraphe: [
            "The DNS is the internet’s directory. Sovermap never visits the sites it measures: it downloads no page and opens no connection to them.",
          ],
        },
        {
          paragraphe: [
            "The domains come from the official list of public-sector domain names, supplemented by other open sources. There are tens of thousands of them, and a small share belongs to the state. Their counts for the day are on the ",
            { lien: "Data quality", vers: "/en/qualite" },
            " page.",
          ],
        },
        {
          paragraphe: [
            "Sovermap is independent of the state. It does have ties to companies it describes: its hosting, its data and its domain name depend on companies that may appear in its measurements. The page ",
            { lien: "Sovermap’s own hosting profile", vers: "/en/radiographie-de-sovermap" },
            " names them.",
          ],
        },
        {
          paragraphe: [
            "Its code (EUPL 1.2 licence) and its data (Licence Ouverte 2.0) are public. Anyone can repeat the measurement by hand: the ",
            { lien: "method", vers: "/en/methode" },
            " says how, command by command.",
          ],
        },
        { paragraphe: ["The site has no accounts and sets no cookies or trackers of its own."] },
        {
          paragraphe: [
            "To write to the site: ",
            { valeur: CONTACT },
            " (see also the ",
            { lien: "legal notice", vers: "/en/mentions-legales" },
            ").",
          ],
        },
      ],
    },
    {
      titre: "What Sovermap does",
      blocs: [
        {
          liste: [
            ["Facts, with no grade and no ranking. A dependency is described; nobody is judged."],
            [
              "The whole chain: name servers, addresses, network, operator, parent company and the countries of their headquarters.",
            ],
            ["A level of proof for each fact: “confirmed” for two independent sources, “probable” for only one."],
            ["A measurement every day, of the websites of the state and of other public bodies, communes included."],
            ["The exact command to repeat each measurement by hand."],
            ["The change log, and the day’s open data with its checksums."],
            [
              "Limits stated plainly: Sovermap gives the country of the headquarters, never the location of the servers, nor an opinion on whether the law is respected.",
            ],
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "From ",
      { lien: "Sovermap’s method", vers: "/en/methode" },
      " and ",
      { lien: "its sources", vers: "/en/sources" },
      ".",
    ],
  ],
  revision: REVISION,
});

export const corrections: PageDeTexte = soignee({
  chemin: "/en/corrections",
  avis: versionFrancaise("/corrections"),
  titre: NOMS_COURTS.en["/corrections"],
  description:
    "Does something on Sovermap look wrong to you? Here is how to report it, what happens next, and how to use your right of reply.",
  chapo:
    "Does something look wrong? Report it. Sovermap can be mistaken: a source running late, a company linked to the wrong parent, a misclassified site. Every correction is dated. No response time is guaranteed.",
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
            [
              "A report waits until a person reads it, with no guaranteed delay; it is then checked against the sources of the layer concerned.",
            ],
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
      "Loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique, Article 1-1, III (right of reply), on Légifrance.",
    ],
    [
      "Décret n° 2007-1527 du 24 octobre 2007 relatif au droit de réponse applicable aux services de communication au public en ligne, Articles 1 to 5.",
    ],
    ["Sovermap’s method and its change log, where every change is confirmed."],
  ],
  revision: REVISION,
});

/** The glossary: a section of the page of the questions since chantier 5, a page of its own before. */
const SECTION_GLOSSAIRE: Section = {
  titre: "Glossary",
  ancre: "glossaire",
  blocs: [
    { paragraphe: ["The site’s words, in a few words each."] },
    {
      liste: [
        ["DNS: the internet’s directory. It gives the addresses that match a name. It is all that Sovermap measures."],
        ["Domain: a name registered with a registry, for example ", { valeur: "impots.gouv.fr" }, "."],
        ["Web name: the name that leads to a domain’s website, often ", { valeur: "www." }, " followed by the domain."],
        ["Name servers: the servers that answer for a domain in the DNS."],
        [
          "DNSSEC: a signature on DNS answers. It makes it possible to check that they were not altered on the way. Sovermap says whether those answers could be verified. It does not judge the absence of a signature.",
        ],
        ["CNAME: an alias, that is, a name that points to another name."],
        ["Address: an IPv4 or IPv6 address, the number that a name leads to."],
        [
          "AS (autonomous system): a network of the internet, identified by a number, for example ",
          { valeur: "AS16276" },
          ". Each address belongs to the network that announces it.",
        ],
        ["Operator: the company, or the public body, that runs a network."],
        [
          "Parent company: the company, or the public body, that controls the operator, at the very top of the chain of ownership.",
        ],
        [
          "No parent company: no company controls this operator. It belongs, for example, to individuals, to its employees, to funds or to many shareholders. Sovermap writes this only when a source says so, and never names the individuals.",
        ],
        [
          "Parent company not found: the operator is known, but Sovermap has not found its parent company. The site is then counted apart, because the operator’s country does not tell the parent company’s. One exception: if the operator itself is headquartered outside the European Union, the site is counted as outside the EU.",
        ],
        [
          "Reference headquarters: the operator’s or its parent company’s. Sovermap keeps the one that comes last in this order: France, the rest of the European Union, the rest of Europe, the rest of the world. It is never the location of the servers.",
        ],
        [
          "CDN (content delivery network): a network placed in front of a site, which serves it to visitors from its own servers.",
        ],
        ["Hosted by: the site’s address leads to this operator’s network."],
        [
          "Delivered by: the site’s address leads to a CDN run by this company. From outside, the host behind it cannot be seen.",
        ],
        ["Confirmed: at least two independent sources say the same thing."],
        ["Probable: only one source says it, and nothing contradicts it."],
        [
          "Independent sources: two sources that share neither their author nor their database. To say who owns a company, the company and its group count as one source. Another one is then needed, from outside: an authority’s decision, another group’s accounts, or an official register that itself establishes the ownership. What the company declares to a register does not count. Nor do audited accounts: the auditor gives an opinion on the accounts as a whole, not on this link.",
        ],
        [
          "Undetermined: the sources are missing, or contradict each other. Sovermap shows the disagreement and never guesses.",
        ],
        [
          "Did not answer: a name or a server that did not answer that day. It is counted apart, never among the undetermined.",
        ],
        [
          "Category: the area of the country of headquarters, from the nearest to the farthest. They are “France”, “EU outside France”, “Europe outside the EU” (the United Kingdom, Switzerland, Norway…) and “outside Europe”.",
        ],
        ["Outside the EU: the site’s operator, or its parent company, is headquartered outside the European Union."],
        [
          "French government sites: those under ",
          { valeur: ".gouv.fr" },
          ", and those of the offices and bodies listed by the state’s directory (DILA’s Référentiel) and by SIG’s Observatoire. The sites of state agencies and of public higher education institutions are added to them. Their number for the day is on the ",
          { lien: "Data quality", vers: "/en/qualite" },
          " page.",
        ],
        [
          "SecNumCloud: a qualification that ANSSI gives to cloud services. A company may have a qualified service that a site it serves does not use.",
        ],
        [
          "Hosting profile: a domain’s page. It shows who serves its site, step by step, from the name to the country of the headquarters.",
        ],
        [
          "Hosting change log: the changes in hosting, day by day. A change enters it only once two collections in a row have seen it.",
        ],
      ],
    },
  ],
};

/** The stakes page (“What is at stake”): every factual sentence ends with its dated source, read at the source. */
export const pourquoi: PageDeTexte = soignee({
  chemin: "/en/pourquoi-ca-compte",
  titre: NOMS_COURTS.en["/pourquoi-ca-compte"],
  description:
    "Law, economics, geopolitics, the debate: what is at stake when a government site depends on a company headquartered abroad. Every fact has its source.",
  chapo:
    "The country where a host is headquartered can decide which law applies to the data. This page sets out the law, the economy, geopolitics and the debate, in that order. Every fact has its source. Sovermap describes dependencies. It never says that a site is at fault.",
  sections: [
    {
      titre: "Law: the United States",
      blocs: [
        {
          paragraphe: [
            "A United States law says that communications and storage providers subject to that law must comply with the obligations of the chapter of the United States Code on access to stored communications: to preserve, back up or disclose, when legal process asks for it, the data of their customers that they hold or control, even when it is stored outside the United States (18 U.S.C. § 2713, added by Public Law 115-141 of 23 March 2018, known as the CLOUD Act).",
          ],
        },
        {
          paragraphe: [
            "Section 702 of the United States Foreign Intelligence Surveillance Act (FISA) allowed the targeting of non-US persons believed to be outside the United States, and the issuing of orders to communications service providers (Congressional Research Service, note LSB11444, 22 June 2026).",
          ],
        },
        {
          paragraphe: [
            "That section ended on 12 June 2026: Public Law 119-87 of 30 April 2026 had moved this end date from 30 April to 12 June, by amending section 403 of the 2008 law (Public Law 119-87, section 1; Congressional Research Service, 22 June 2026).",
          ],
        },
        {
          paragraphe: [
            "Orders and authorisations in force on 12 June 2026 remain valid until they end, at most one year after they were issued, and the legal protections of the providers that comply with them continue to apply (Congressional Research Service, 22 June 2026).",
          ],
        },
        {
          paragraphe: [
            "A decision of the Foreign Intelligence Surveillance Court (FISC) dated 17 March 2026 allowed collection to continue for another year; as of 16 December 2026, the court’s approvals were due to end on 17 March 2027 (Nextgov, 16 December 2026).",
          ],
        },
        {
          paragraphe: [
            "On 16 December 2026, the House of Representatives voted, by 333 votes to 88, for a bill that would extend section 702 until 17 June 2027; the bill still had to go before the Senate (Associated Press and Nextgov, 16 December 2026).",
          ],
        },
        {
          paragraphe: [
            "Under that bill, any authorisation still in force on 17 June 2027 would end that day (Nextgov, 16 December 2026).",
          ],
        },
      ],
    },
    {
      titre: "Law: the European Union",
      blocs: [
        {
          paragraphe: [
            "A judgment of a court or a decision of an authority of a third country that asks for personal data to be transferred or disclosed can be recognised or enforced only if it is based on an international agreement in force, such as a mutual legal assistance treaty (Regulation (EU) 2016/679, Article 48).",
          ],
        },
        {
          paragraphe: [
            "The European Data Protection Board states that, if a controller or a processor established in the Union answers a request from an authority of a third country, that sending of data is a transfer: it must comply with Article 6 and Chapter V of the Regulation, whether or not an international agreement exists (Guidelines 02/2024, version adopted on 4 June 2025).",
          ],
        },
        {
          paragraphe: [
            "Without an international agreement, other legal bases and other grounds for transfer may apply, including the derogations of Article 49 (Guidelines 02/2024, 4 June 2025).",
          ],
        },
        {
          paragraphe: [
            "The European Data Act entered into force on 11 January 2024 and has applied since 12 September 2025 (European Commission, pages on the Data Act, updated on 27 November 2026).",
          ],
        },
        {
          paragraphe: [
            "It lets a customer switch cloud service provider; from 12 January 2027, switching charges, data egress charges included, are removed, after a transition period that began on 11 January 2024 (European Commission, 27 November 2026; Arcep, 24 July 2026).",
          ],
        },
        {
          paragraphe: [
            "According to the Commission, its Chapter VII protects non-personal data against unlawful access by governments of third countries (European Commission, pages on the Data Act, 27 November 2026).",
          ],
        },
      ],
    },
    {
      titre: "Law: the EU and the United States",
      blocs: [
        {
          paragraphe: [
            "The Court of Justice of the European Union invalidated two earlier Commission decisions on data transfers to the United States, by the judgment of 6 October 2015 (case C-362/14) and the one of 16 July 2020 (case C-311/18), because they did not ensure protection essentially equivalent to that of Union law (Court of Justice, press release No. 106/25, 3 September 2025).",
          ],
        },
        {
          paragraphe: [
            "On 10 July 2023, the Commission adopted a new adequacy decision, for the EU-US Data Privacy Framework (Implementing Decision (EU) 2023/1795), after a United States presidential order of 7 October 2022 (Executive Order 14086) that adds safeguards governing intelligence agencies (Court of Justice, press release No. 106/25, 3 September 2025).",
          ],
        },
        {
          paragraphe: [
            "On 3 September 2025, the General Court of the European Union dismissed the action for annulment of that decision (case T-553/23): it held that, on the date the decision was adopted, the United States ensured an adequate level of protection for data transferred to organisations in that country (Court of Justice, press release No. 106/25, 3 September 2025).",
          ],
        },
        {
          paragraphe: [
            "The General Court points out that the Commission must monitor United States law continuously and may suspend, amend or repeal its decision if that law changes (Court of Justice, press release No. 106/25, 3 September 2025).",
          ],
        },
        {
          paragraphe: [
            "An appeal was lodged on 31 October 2025 before the Court of Justice under number C-703/25 P (WilmerHale, note of 1 December 2025); an appeal can only concern points of law (Court of Justice, press release No. 106/25, 3 September 2025).",
          ],
        },
      ],
    },
    {
      titre: "Law: France",
      blocs: [
        {
          paragraphe: [
            "Article 31 of the loi n° 2024-449 du 21 mai 2024 (law of 21 May 2024) asks the state administration, its agencies and certain groupings to make sure, for data of particular sensitivity, that the cloud service protects that data against any access by public authorities of third countries that Union law or the law of a Member State does not allow (report No. 3054 of the National Assembly, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The décret n° 2026-272 du 14 avril 2026 (decree of 14 April 2026) makes this obligation applicable and brings six public interest groupings under it (Banque des Territoires, 16 April 2026).",
          ],
        },
        {
          paragraphe: [
            "Administrations that had started a move to the cloud before this decree can ask the minister for a derogation: at most eighteen months if an acceptable offer exists in France, one year renewable while none exists (report No. 3054 of the National Assembly, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The “Cloud au centre” doctrine (circular of 5 July 2021, updated by the circular of 31 May 2023) asks for a SecNumCloud-qualified offering only for data of particular sensitivity whose breach could harm public order, public safety, the health or life of people, or intellectual property (DINUM, rule R9; report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "An ANSSI SecNumCloud qualification covers a designated service, not a company; a decision of 31 July 2026 finds, for an infrastructure service, that this service offers, among other things, protection against non-European law (qualification decision No. 3395/ANSSI/SDE/NP, 31 July 2026, SecNumCloud 3.2 framework).",
          ],
        },
        {
          paragraphe: [
            "The framework requires a headquarters in the European Union and limits the capital held by entities headquartered outside the Union: at most 24% for any one of them and 39% for all of them together, with no veto right and no right to appoint the majority of the governing bodies (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "It also requires the provider to be autonomous in running the service, and that no subcontractor outside the Union has the technical possibility of accessing the data (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The committee of inquiry notes that these criteria do not rule out an offering built on technology from outside Europe if the European provider shows that it controls the operation and that the technology supplier has no access to the data; the S3NS offering, from Thales with Google Cloud, was qualified in December 2025 (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "In June 2026, 17 service offerings held the SecNumCloud qualification, provided by 10 operators (report No. 3054, 8 July 2026, citing ANSSI).",
          ],
        },
        {
          paragraphe: [
            "The Director General of ANSSI points out that SecNumCloud does not guarantee protection of the data against the cloud operator itself, but protection by that operator against third parties (report No. 3054, 8 July 2026).",
          ],
        },
      ],
    },
    {
      titre: "The economy",
      blocs: [
        {
          paragraphe: [
            "According to the private market research firm Synergy Research Group, the European cloud market reached €61 billion in 2024, six times its 2017 level (press release of 24 July 2025).",
          ],
        },
        {
          paragraphe: [
            "According to the same firm, the share of European providers in their market fell from 29% in 2017 to 15% in 2022 and has stayed at around 15% since; Amazon, Microsoft and Google together held 70% of it (press release of 24 July 2025).",
          ],
        },
        {
          paragraphe: [
            "Cloud service orders on the Ugap Nuage public market, the public purchasing body, were multiplied by four between 2022 and 2025, from €20 million to €84 million (report No. 3054 of the National Assembly, 8 July 2026, citing DINUM, February 2026).",
          ],
        },
        {
          paragraphe: [
            "On the hosting of data in the cloud, DINUM told the committee of inquiry that in 2025, for the strict scope of central administrations, 99% of their cloud orders went to European players, mostly French; according to the report, the figure is 89% when state agencies are added and 70% across the whole Ugap market (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The very large global cloud providers (the hyperscalers) accounted for 45% of cloud orders on the Ugap market in 2022 and 25% in 2025; their amounts rose, from €12.9 million in 2024 to €21.7 million in 2025 (report No. 3054, 8 July 2026, citing DINUM).",
          ],
        },
        {
          paragraphe: [
            "In 2025, SecNumCloud-qualified offerings received 49.7% of the orders of central administrations on the Nuage public market (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The committee of inquiry notes commercial practices that tend to lock customers into proprietary architectures, which makes portability and the use of several clouds difficult, and tied sales (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The Data Act bans charges for switching cloud provider from 12 January 2027; before that date, they could be charged (Arcep, press release of 2 July 2026).",
          ],
        },
        {
          paragraphe: [
            "For data transfer charges when switching provider, the maximum amount is set at zero euros by an order of 17 November 2025, published on 30 November 2025, on a proposal from Arcep (Arcep, press release of 2 July 2026).",
          ],
        },
        {
          paragraphe: [
            "On 18 November 2025, the European Commission launched three market investigations into cloud computing under the Digital Markets Act, to examine whether Amazon Web Services and Microsoft Azure should be designated gatekeepers, and whether the obligations of that law suit cloud computing (European Commission, page of 18 November 2025).",
          ],
        },
        {
          paragraphe: [
            "On 25 June 2026, the Commission told Amazon and Microsoft that, in its preliminary position, these two services should be designated gatekeepers; among its reasons it cites customer lock-in effects and high switching costs (European Commission, page of 25 June 2026).",
          ],
        },
        {
          paragraphe: [
            "On 8 December 2026, the Commission designated Amazon Web Services and Microsoft Azure as gatekeepers under the Digital Markets Act; it writes that they are the two largest cloud providers in the Union and that proprietary technical features make it difficult to switch provider; the two companies had six months to bring their services into compliance with the obligations of that law (European Commission, press release IP/26/2704, 8 December 2026).",
          ],
        },
      ],
    },
    {
      titre: "Geopolitics",
      blocs: [
        {
          paragraphe: [
            "The National Assembly’s committee of inquiry describes the risk of a cut-off: a decision of the President of the United States could interrupt digital services supplied to the Union, in general or for certain people (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "United States presidential Executive Order 14203, signed on 6 February 2025, allows sanctions on people linked to the International Criminal Court; among other things, it forbids providing funds, goods or services to the people it targets, and, according to the report, this ban falls on American persons and companies, subsidiaries included (Federal Register, 12 February 2025; report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "According to the report, two sanctioned judges testified that they had lost access to American digital services, sometimes without warning (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "According to the committee of inquiry, the European Commission had not added these sanctions to the blocking regulation, which protects European operators against the effect of certain foreign sanctions, for lack of consensus among the Member States (report No. 3054, 8 July 2026).",
          ],
        },
        {
          paragraphe: [
            "The United States Trade Representative says it has presented the concerns of the United States about European cloud certification to the WTO Committee on Government Procurement and in exchanges with Union officials (United States Trade Representative, report of 31 March 2026).",
          ],
        },
        {
          paragraphe: [
            "At the Franco-German summit on European digital sovereignty, in Berlin on 18 November 2025, France and Germany announced a joint working group, a common definition of a European digital service and sovereignty indicators for the cloud (Élysée, 18 November 2025).",
          ],
        },
        {
          paragraphe: [
            "They asked the Commission for the highest level of protection for the most sensitive data, taking into account the effects of the extraterritorial laws of countries outside the Union (Élysée, 18 November 2025).",
          ],
        },
        {
          paragraphe: [
            "On 3 June 2026, the European Commission proposed a law on the cloud and AI (the Cloud and AI Development Act, proposal COM(2026) 502) that sets four assurance levels for cloud services: level 1 rests on self-assessment, levels 2 to 4 on an audit by a third party (European Commission, 3 June 2026; European Parliament, Legislative Train, 20 November 2026).",
          ],
        },
        {
          paragraphe: [
            "The proposal provides that public buyers that need to protect public order use levels 2, 3 or 4, and the others level 1; the European Parliament follows this proposal under reference 2026/0138(COD), with the committees on industry and on the internal market (European Parliament, Legislative Train, 20 November 2026).",
          ],
        },
        {
          paragraphe: [
            "According to a brief from the European Union Institute for Security Studies, which gives the views of its authors, the European cybersecurity certification scheme for cloud services (EUCS) had not been adopted in November 2025: Member States were divided over sovereignty criteria (headquarters in Europe, majority European ownership, data in the Union), which were dropped from a version of March 2024 (European Union Institute for Security Studies, brief of November 2025; United States Trade Representative, 31 March 2026).",
          ],
        },
      ],
    },
    {
      titre: "The debate",
      blocs: [
        {
          paragraphe: [
            "Institutions, trade organisations and providers take different positions. Here is what each one says, under its own name.",
          ],
        },
        {
          paragraphe: [
            "Positions that take the provider’s country of headquarters, or the law it is subject to, as a criterion.",
          ],
        },
        {
          liste: [
            [
              "The Senate recommends making a clause of non-submission to foreign extraterritorial laws compulsory in public cloud contracts (recommendation 24), and enforcing the use of SecNumCloud-qualified offerings for public data of particular sensitivity (recommendation 25) (Senate, report No. 830, volume I, committee of inquiry on public procurement, 8 July 2025).",
            ],
            [
              "The National Assembly’s committee of inquiry writes that a cut-off would have massive technical, economic and social effects, and recommends that a committee of economists assess the state of the dependencies and the effect of a generalised cut-off (report No. 3054, recommendation No. 6, 8 July 2026).",
            ],
            [
              "The same committee notes that so-called hybrid offerings, which pair a European operator with the technology of a foreign supplier, make their customer vulnerable to a lack of updates from the main technology supplier (report No. 3054, 8 July 2026).",
            ],
            [
              "The Director General of ANSSI told that committee that no purely technological answer can deal with these risks: encryption protects neither against the CLOUD Act nor against a cut-off, which leads to asking about the nationality of providers, without keeping to a binary reading; the Director General also finds insufficient the argument, often put forward by some cloud players, of encrypting the data, because processing it requires the decryption key to be present in the cloud, alongside the data, which lets the provider access it (report No. 3054, 8 July 2026).",
            ],
            [
              "The organisation CISPE, which describes itself as the voice of cloud infrastructure service providers in Europe, sees in the Commission’s proposal a step towards Europe’s strategic autonomy, while noting fundamental flaws and significant omissions in public procurement; it asks that public buyers at least study European offerings, and that levels 1 and 2 not be called sovereign (CISPE, press release of 4 June 2026).",
            ],
          ],
        },
        {
          paragraphe: ["Positions that prefer technical and contractual safeguards to this criterion."],
        },
        {
          liste: [
            [
              "The trade association CCIA, which describes itself as an international not-for-profit trade association, finds the Commission’s proposal discriminatory: it would exclude international providers that it calls “trusted” according to where they are headquartered or how they are organised, which would limit users’ choice and risk fragmenting the single market; it asks for the proposal to be dropped and for exclusions based on origin to be replaced with verifiable technical security criteria (CCIA, press release of 3 June 2026).",
            ],
            [
              "AmCham EU, which says it speaks for American companies committed to Europe, holds that sovereignty should be defined by the customer’s control over its data and systems rather than by the place of headquarters; that barriers based on origin raise costs, slow deployment and reduce innovation; and that technical, contractual and operational safeguards are preferable to blanket exclusions (AmCham EU, position paper of 7 October 2026).",
            ],
            [
              "The United States Trade Representative says that the definition of sensitive data in the French circular of 31 May 2023 is vague and could increasingly preclude foreign cloud providers from French public purchasing (United States Trade Representative, report of 31 March 2026).",
            ],
            [
              "The three large American cloud providers heard by the National Assembly’s committee of inquiry say they have put in place technical protections (encryption keys held by the customer, confidential computing) that prevent their staff from accessing the data; one also says it has committed by contract to challenge requests from American authorities systematically in court, and another says it tries to redirect them to its customers (report No. 3054, 8 July 2026).",
            ],
          ],
        },
      ],
    },
    {
      titre: "What Sovermap does not conclude from this",
      blocs: [
        {
          paragraphe: [
            "Sovermap describes dependencies, with their sources. It never says that a site is “compliant” or “non-compliant”, nor that a host is dangerous or sovereign, and it does not rank hosts. It takes no side in any of the positions in the debate.",
          ],
        },
        {
          paragraphe: [
            "The country of a parent company’s headquarters is a fact of ownership. It is not a judgement on the company, on the quality of its service or on what it has handed over or would hand over.",
          ],
        },
        {
          paragraphe: [
            "What these rules mean for a particular site depends on the nature of its data, the contracts of its publisher and the host’s link to the law in question. Sovermap sees none of this.",
          ],
        },
        {
          paragraphe: [
            "That a company has at least one SecNumCloud-qualified offering does not mean that this site uses it: the qualification covers a service.",
          ],
        },
        {
          paragraphe: [
            "Each fact on this page is written as of the date of its source. The site does not follow what happens to the texts it cites, such as the bill the House of Representatives voted on 16 December 2026: what has changed since is not read here.",
          ],
        },
        {
          paragraphe: [
            "Sovermap does not treat a dependency as a fault. To see how Sovermap measures, and what each word means, read ",
            { lien: "the method", vers: "/en/methode" },
            " and the ",
            { lien: "glossary", vers: "/en/questions-frequentes#glossaire" },
            ".",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "18 U.S.C. § 2713 (Public Law 115-141, division V, 23 March 2018), on law.cornell.edu; Public Law 119-87 of 30 April 2026, on govinfo.gov; 50 U.S.C. § 1881a, note, on law.cornell.edu.",
    ],
    [
      "Congressional Research Service, note LSB11444 “The Impact of FISA Section 702’s Repeal”, 22 June 2026 (copy on everycrsreport.com).",
    ],
    [
      "Nextgov, “House passes bill to extend key FISA program through June”, 16 December 2026; Associated Press, “House approves short-term extension of divisive national security surveillance measure”, 16 December 2026 (copy on wsls.com).",
    ],
    [
      "Regulation (EU) 2016/679 (GDPR), Article 48; European Data Protection Board, Guidelines 02/2024 on Article 48, version 2.1, adopted on 4 June 2025, on edpb.europa.eu.",
    ],
    [
      "European Commission, “Data Act explained” and the page on the Data Act, updated on 27 November 2026, on digital-strategy.ec.europa.eu; Arcep, “Le cadre réglementaire”, 24 July 2026, and press release “Liberté de choix des services cloud pour les entreprises clientes”, 2 July 2026, on arcep.fr.",
    ],
    [
      "Court of Justice of the European Union, press release No. 106/25 of 3 September 2025 (judgment of the General Court in case T-553/23), on curia.europa.eu; Commission Implementing Decision (EU) 2023/1795, 10 July 2023, cited by that press release.",
    ],
    [
      "WilmerHale, “European Court of Justice to Review Challenge to EU-U.S. Data Privacy Framework”, 1 December 2025, on wilmerhale.com (appeal C-703/25 P).",
    ],
    [
      "Assemblée nationale (the National Assembly), report No. 3054 of the committee of inquiry on structural dependencies and systemic vulnerabilities in the digital sector, volume I, filed on 8 July 2026, on assemblee-nationale.fr.",
    ],
    [
      "Banque des Territoires, article on the six public interest groupings brought under SecNumCloud and the definition of sensitive data, 16 April 2026, on banquedesterritoires.fr.",
    ],
    [
      "DINUM, “Cloud au centre” doctrine, rule R9, on numerique.gouv.fr; ANSSI, qualification decision No. 3395/ANSSI/SDE/NP of 31 July 2026, on messervices.cyber.gouv.fr.",
    ],
    [
      "Sénat (the Senate), report No. 830 (2024-2025), volume I, committee of inquiry on public procurement, 8 July 2025, on senat.fr.",
    ],
    [
      "Synergy Research Group, “European Cloud Providers’ Local Market Share Now Holds Steady at 15%”, 24 July 2025, on srgresearch.com.",
    ],
    [
      "European Commission, pages on the market investigations into cloud computing under the Digital Markets Act, 18 November 2025 and 25 June 2026, on digital-markets-act.ec.europa.eu; press release IP/26/2704, 8 December 2026, on europa.eu.",
    ],
    [
      "Federal Register, volume 90, No. 28, 12 February 2025, pages 9369 to 9373 (presidential Executive Order 14203 of 6 February 2025), on govinfo.gov.",
    ],
    [
      "United States Trade Representative (USTR), 2026 National Trade Estimate Report on Foreign Trade Barriers, 31 March 2026, chapter on the European Union, on ustr.gov.",
    ],
    [
      "Présidence de la République, Franco-German summit on European digital sovereignty, Berlin, 18 November 2025, on elysee.fr.",
    ],
    [
      "European Commission, proposal COM(2026) 502 on the cloud and AI, 3 June 2026, on digital-strategy.ec.europa.eu; European Parliament, Legislative Train, file 2026/0138(COD), as of 20 November 2026, on europarl.europa.eu.",
    ],
    [
      "European Union Institute for Security Studies, brief “Technical is political”, November 2025 (the views are those of its authors), on iss.europa.eu.",
    ],
    [
      "CISPE, “Europe Takes a Tentative Step Towards Strategic Autonomy”, 4 June 2026, on cispe.cloud; CCIA, “Discriminatory EU Cloud and AI Development Act Risks Severe Market Fragmentation”, 3 June 2026, on ccianet.org; AmCham EU, “Cloud and AI Development Act”, position paper of 7 October 2026.",
    ],
  ],
  revision: REVISION,
});

/** The credits: sections of the page of the sources since chantier 5, a page of its own before. */
const SECTIONS_CREDITS: readonly Section[] = [
  {
    titre: "Credits",
    ancre: "credits",
    blocs: [{ paragraphe: ["The fonts, the software and the data that Sovermap is made of."] }],
  },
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
    ],
  },
];

export const radiographieDeSovermap: PageDeTexte = soignee({
  chemin: "/en/radiographie-de-sovermap",
  titre: NOMS_COURTS.en["/radiographie-de-sovermap"],
  description:
    "Sovermap, too, depends on companies whose parent company has its headquarters outside the European Union: its hosting, its data, its collection.",
  chapo:
    "Sovermap, too, depends on companies whose parent company has its headquarters outside the European Union. It says so, in the same words as for the sites it measures.",
  sections: [
    {
      titre: "The chain of sovermap.com",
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
              ") that IPtoASN assigns to the network AS16509 of Amazon.com, Inc., whose headquarters is in the United States: the method therefore files the site under Amazon. It does not see Vercel Inc., which hosts and serves it from these addresses (headquarters in the United States); US law (18 U.S.C. § 2713, CLOUD Act) may require it to disclose data it holds, even outside the United States. Its server functions run in Paris.",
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
              "Data and collection, outside this chain: the data and the collection are at GitHub, which belongs to Microsoft Corporation, whose headquarters is in the United States.",
            ],
            ["In your browser: nothing but the site itself. No font, no script, no image comes from another domain."],
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "The measurement: the DNS answers of two resolvers, validated by DNSSEC (1.1.1.1 and 8.8.8.8); IPtoASN; the method’s tables of networks and companies (Amazon.com, Inc. and Cloudflare, Inc.: their registry and their documents, cited in these tables).",
    ],
    ["Brevo: its legal notice and its general terms and conditions (version of 1 October 2025)."],
    ["The site’s security headers (no third-party domain allowed)."],
  ],
  // The chain was measured on 01/12/2026 (checked again on 08/12/2026): no date on screen, as the French page.
  revision: REVISION,
});

export const methode: PageDeTexte = soignee({
  chemin: "/en/methode",
  titre: NOMS_COURTS.en["/methode"],
  description:
    "How Sovermap measures who hosts a public website: through the DNS, layer by layer, with two sources for every confirmed result. You can redo it all by hand.",
  chapo:
    "Every day, Sovermap queries the DNS, the public directory of internet names. It goes from a site’s name to its address, then to the network, the company and its parent. You can redo each measurement by hand.",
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
              "whether the company has at least one SecNumCloud-qualified offering (in the published data, the qualifications are not linked to the companies);",
            ],
            ["aggregates, and the changes confirmed day after day."],
          ],
        },
        { paragraphe: ["It does not show:"] },
        {
          liste: [
            ["where the servers are physically located;"],
            ["where users’ data is stored;"],
            ["the state’s internal systems;"],
            ["whether a site respects the law;"],
            ["the origin host hidden behind a CDN (“not observable”)."],
          ],
        },
        {
          paragraphe: [
            "The site’s question, “Who hosts the French state?”, is read in its everyday sense: who serves its sites to visitors. When a content delivery network (CDN) is placed in front of a site, Sovermap writes “delivered by”, not “hosted by”: the CDN serves the site, but the origin host, behind it, is not observable from outside.",
          ],
        },
        {
          paragraphe: [
            "A dependency is not a fault, and Sovermap never judges whether a choice is lawful: the rules depend on the sensitivity of the data, which it does not see (see ",
            { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
            ").",
          ],
        },
        {
          paragraphe: [
            "Blue means one thing only: the reference headquarters is outside the European Union. The colour is never alone: a line in words says it again.",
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
            "The figure on the home page covers French government sites: the domains under ",
            { valeur: ".gouv.fr" },
            ", plus those of the offices and bodies of the French state listed by DILA’s Référentiel and SIG’s Observatoire, plus those of state agencies and of public higher education institutions (list of the Ministry of Higher Education). Their number for the day is on the Data quality page. The figure limited to the domains under ",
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
            [
              "The operator of that network, a company or a public body. The address registry names its holder; a second source is needed for the link to be confirmed: a business register, a page where the company itself says who it is, or the addresses it publishes.",
            ],
            ["Its ultimate parent company (GLEIF, then an official register or the group’s annual report)."],
            [
              "The country of each one’s headquarters: a site depends on a headquarters outside the European Union as soon as the company that serves it, or its ultimate parent company, has its own there; its category follows the farther of the two.",
            ],
            [
              "SecNumCloud: does the company have at least one qualified offering? This does not mean that the site uses it.",
            ],
            [
              "The CDN placed in front of the site, recognised by an alias, by its official list of addresses or by its network. Its operator is the company its documents name. Here too, a second source is needed to confirm.",
            ],
            ["The domain’s email, which does not count in the figure on the home page."],
          ],
        },
      ],
    },
    {
      titre: "The levels of proof",
      blocs: [
        {
          liste: [
            [
              "Confirmed: for each layer, at least two independent sources agree. Every day, all French government domains are measured a second time by a European control resolver (Quad9). The other sites get a second opinion from another public resolver (Cloudflare): a name is “confirmed” as soon as both resolvers see the same companies. A name whose answer comes from Quad9 itself (the fallback, below) has no such second opinion that day.",
            ],
            [
              "Independent: two sources that come neither from the same issuer nor from the same database. To say who owns a company, it and its group count only once, and at least one source must come from outside: an authority’s decision, another group’s accounts, or an official register that itself establishes the ownership. What the company declares there does not count. Nor do audited accounts: the auditor gives an opinion on the accounts as a whole, not on this link.",
            ],
            ["Probable: a single source, consistent."],
            [
              "Undetermined: the sources are missing or contradict each other; the disagreement is shown. An “undetermined” gives its reason when the collection knows it. The share of “undetermined” is published every day.",
            ],
            [
              "Parent company not found: the company that serves the site is known, but its parent company was not found after a search. The company’s country is shown, with the date of the search when it is known; the site is never placed in the category of that company’s headquarters, and this share is counted apart from “undetermined”. If the company’s own headquarters is itself outside the European Union, the site is counted as outside the EU.",
            ],
            [
              "Does not answer: a name, a name server or a mail server that did not answer that day is never “undetermined”. A web name that does not answer is counted apart, outside the total on which the home page’s figure is based. A server that does not answer does not weigh on the result of its layer. A domain none of whose servers answered is counted apart in that layer.",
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
              "On a day when a list or the method changes, the log keeps only certain moves: the website, its name servers or its email changed both network and company, and the new answer was seen two days running.",
            ],
            [
              "If a collection changes more than 2% of the classifications, nothing is published, and the previous day’s state stays displayed.",
            ],
            ["Witness domains, whose behaviour is known, are checked at each collection."],
            ["Beyond 2% of domains whose failure the control resolver does not confirm, nothing is published."],
            [
              "When the collection’s resolver does not answer for a domain, the collection asks Quad9, a public resolver, the same questions before counting the domain as failed: its answer is kept and says its path (“quad9”, on the site’s profile and in the open data, instead of “knot-local”, the collection’s own resolver). A “the name does not exist” answer from Quad9 is never kept (it blocks some domains that way). The collection stops only if 15% of the domains still fail after this fallback. The fallback is limited: at most 800 are asked to Quad9 per half of the collection, and it is suspended for ten minutes when ten domains in a row get no answer; beyond that, a failing domain is counted as failed at once.",
            ],
            [
              "The measurement is polite: a user agent that identifies itself, no request to the measured sites, and a limited rate. The aim is never to exceed 10 queries per second to any one server. A wider limit is published: never more than 15 queries in one second to any one server, and at most one second above 10 (or 0.1% of the seconds, if that is more). Every day, the collection’s overruns, the resolver’s own queries included (its DNSSEC validation, for example), are published in the open data, then examined.",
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
            ". Each hosting profile gives, in expert mode, the commands for each of its layers.",
          ],
        },
      ],
    },
    {
      blocs: [{ paragraphe: ["Version of the method: 0.7."] }],
    },
  ],
  sources: [["The detailed method, in Sovermap’s public repository."]],
  // The page's last change (its texts; method 0.5, of 08/12/2026).
  revision: REVISION,
});

export const confidentialite: PageDeTexte = soignee({
  chemin: "/en/confidentialite",
  datee: true,
  avis: versionFrancaise("/confidentialite"),
  titre: NOMS_COURTS.en["/confidentialite"],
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
            "One exception comes from its host, Vercel: a visitor mistaken for a bot may be shown a challenge. After a successful challenge, Vercel keeps in that browser a technical security cookie, a “challenge session”, valid for one hour and tied to that browser (Vercel’s documentation of its firewall concepts); Sovermap does not read it.",
          ],
        },
        {
          paragraphe: [
            "The rule that applies is Article 82 of the loi Informatique et Libertés (the French Data Protection Act): it exempts from consent what is strictly necessary for an online communication service expressly requested by the user. Among its examples, the CNIL cites the trackers that ensure the security of an authentication mechanism, ",
            { citation: "for example by limiting robotic or unexpected access attempts" },
            // The CNIL's words are French: the page keeps its French title, and the quotation says it is translated.
            ` (its page “Cookies et traceurs${NBSP}: que dit la loi${NBSP}?”; our translation).`,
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
              "Retention: Vercel’s dashboard shows one hour of runtime logs for this site (its documentation, updated on 28 August 2026). Neither its terms, nor its privacy notice, nor its data processing addendum (last updated on 17 March 2026, which says it applies to the Pro and Enterprise plans) gives a period for keeping these logs.",
            ],
            [
              "Transfer: Vercel Inc. has its headquarters in the United States (440 N Barranca Avenue #4133, Covina, CA 91723). Its privacy policy states that it complies with the EU-U.S. Data Privacy Framework, the subject of the European Commission’s adequacy decision (EU) 2023/1795. An appeal has been brought before the Court of Justice against the judgment of the General Court of the EU that upheld this decision (case C-703/25 P). US law (18 U.S.C. § 2713, CLOUD Act) may require Vercel Inc. to disclose data it holds, even outside the United States.",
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
              "A GitHub issue is public: anyone can read it. The privacy policy of GitHub, Inc. applies to it; it states that GitHub complies with the EU-U.S. Data Privacy Framework. Do not write any personal data in it. Issues are used to correct the site (legitimate interest, GDPR, Article 6(1)(f)) and stay public until they are deleted; you can ask for their deletion at ",
              { valeur: CONTACT },
              ".",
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
              " through Brevo SAS, a company established in Paris, which sends them on the publisher’s behalf, as a processor (within the meaning of the GDPR): the recipient’s address and the message pass through it. Its terms say that it hosts the data with OVH, in France, and with Google Cloud, in the European Union, and that it uses Cloudflare (content delivery network and firewall), relying for that transfer on the EU-U.S. framework and standard contractual clauses; they give no period for keeping the sending logs.",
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
      "Vercel’s pages: its terms (updated on 19 October 2026; sections 4, 11.1 and 11.4), its privacy policy (“Privacy Notice”, updated on 1 June 2026) and its data processing addendum (updated on 17 March 2026); its documentation of logs (updated on 28 August 2026).",
    ],
    [
      "Cloudflare’s privacy policy (effective 4 November 2025) and GitHub’s privacy statement (effective 27 April 2026).",
    ],
    [
      "Notice of appeal C-703/25 P, Official Journal of the European Union, C/2025/6610 of 22 December 2025 (against the General Court’s judgment T-553/23 of 3 September 2025).",
    ],
    [
      "Brevo: its legal notice, its privacy policy and its general terms and conditions (version of 1 October 2025), including its data processing agreement and the list of its sub-processors.",
    ],
  ],
  // 30/11/2026: as the French: what Vercel's documents say of the logs. 01/12/2026: as the
  // French: the publisher named on the legal notice, Brevo. 03/12/2026: rule 0.7 (the firewall's settings and the plan's
  // budget leave the page).
  revision: REVISION_LEGALE,
});

export const sources: PageDeTexte = soignee({
  chemin: "/en/sources",
  titre: NOMS_COURTS.en["/sources"],
  description:
    "Where Sovermap’s data comes from: the public register of its sources, their licences, the day’s downloads and the attributions.",
  chapo:
    "Each source has its entry in a public register, before any use. Sovermap publishes only what its sources allow it to republish.",
  sections: [
    {
      titre: "The register",
      blocs: [
        {
          paragraphe: [
            "Each source has its entry in the project’s register, in Sovermap’s public repository: its producer, its address, what Sovermap takes from it, its licence or its terms quoted word for word, its robots.txt file, its limits, its attribution and the decision taken.",
          ],
        },
        {
          paragraphe: [
            "A new source, or a change of decision, enters the register first, before any use. A site’s robots.txt file is read before any other request to it. An anti-bot protection is never circumvented: a file closed to bots is never downloaded by a program.",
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
            ["Pending: it requires a contact address or another step before any use."],
          ],
        },
      ],
    },
    ...SECTIONS_CREDITS,
  ],
  sources: [
    ["Sovermap’s register of sources: its rules and its possible decisions."],
    ["The licences of the site’s dependencies and fonts."],
  ],
  revision: REVISION,
});

/**
 * The legal notice, as the French one: the publisher and
 * director of the publication, a private individual publishing as a non-professional, named here and on the French
 * page only (the name comes from the server's environment, lib/editeur-nom.ts, never from the repository); their
 * address and telephone private (LCEN, article 1-1, II), their identity held by the host (C.11, done); the host, the
 * other services, the right of reply. Without a name, the page says “a private individual”: the lists of pages (footer,
 * plan, sitemap) use that version, which names no one.
 */
export function mentionsLegalesAvec(nom: string | null): PageDeTexte {
  return soignee({
    chemin: "/en/mentions-legales",
    datee: true,
    avis: versionFrancaise("/mentions-legales"),
    titre: NOMS_COURTS.en["/mentions-legales"],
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
              `${HEBERGEUR.nom}, ${HEBERGEUR.adresseAnglaise}. Telephone: ${HEBERGEUR.telephone}, the number Vercel publishes on its copyright policy page.`,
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
        "Loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique, Article 1-1 (I, II and III), version in force, on Légifrance; décret n° 2007-1527 du 24 octobre 2007 (online right of reply).",
      ],
      [
        "Vercel, privacy policy (updated on 1 June 2026), terms (updated on 19 October 2026) and copyright policy page (vercel.com/legal/dmca-policy).",
      ],
      ["Brevo: its legal notice and its general terms and conditions (version of 1 October 2025)."],
    ],
    revision: REVISION_LEGALE,
    horsIndex: true,
  });
}

/** The legal notice without the publisher's name: for the lists of pages, the sitemap's filter and the tests. */
export const mentionsLegales: PageDeTexte = mentionsLegalesAvec(null);

/**
 * The site map (RGAA 4.1.2, criterion 12.1): with the main menu, the second way to every page. The search
 * of the Atlas finds the domains, not the pages: a map, linked from the footer of every page, finds the pages.
 */
export const planDuSite: PageDeTexte = soignee({
  chemin: "/en/plan-du-site",
  titre: NOMS_COURTS.en["/plan-du-site"],
  description:
    "All of Sovermap’s pages: the ministries, the companies and public bodies, the territories, the government online services, the data, the method and the site.",
  chapo: "All of Sovermap’s pages, by section.",
  sections: [
    {
      titre: "Explore",
      blocs: [
        {
          liste: [
            [
              { lien: "Home", vers: "/en" },
              ": the share of French government sites that depend on a headquarters outside the European Union, the globe of the headquarters, and the search for a domain.",
            ],
            [
              { lien: "Ministries", vers: "/en/ministeres" },
              ": each ministry and government office with its sites, then the other institutions.",
            ],
            [
              { lien: "Compare two ministries", vers: "/en/ministeres/comparer" },
              ": their sites and their operators, side by side.",
            ],
            [
              { lien: "Companies and public bodies", vers: "/en/societes" },
              ": those that serve the measured sites, each with its domains.",
            ],
            [
              { lien: "Territories", vers: "/en/territoires" },
              ": the regions, the départements, the communes and the groups of communes.",
            ],
            [
              { lien: "Government online services", vers: "/en/demarches" },
              ": the most used, and who serves each one.",
            ],
            [
              "One hosting profile in English for each French government domain, and one page per country of headquarters. The search finds each of these domains, and the pages of the ministries, companies and countries lead to them. The profiles of the other measured domains are in French only.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Understand",
      blocs: [
        {
          liste: [
            [{ lien: "Method", vers: "/en/methode" }, ": how each site is measured, and how to redo the measurement."],
            [
              { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
              ": why the country of the headquarters matters.",
            ],
            [
              { lien: "Questions and glossary", vers: "/en/questions-frequentes" },
              ": who hosts French government websites, in the day’s figures, and what the words mean.",
            ],
            [
              { lien: "Sovermap’s own hosting profile", vers: "/en/radiographie-de-sovermap" },
              ": the site put through its own measure.",
            ],
          ],
        },
      ],
    },
    {
      titre: "Data",
      blocs: [
        {
          liste: [
            [{ lien: "Open data", vers: "/en/donnees" }, ": the day’s files, their licences and their checksums."],
            [{ lien: "Data quality", vers: "/en/qualite" }, ": what the day’s collection measured, and its checks."],
            [{ lien: "Hosting change log", vers: "/en/journal" }, ": which sites changed hosts, day by day."],
            [{ lien: "Sources and licences", vers: "/en/sources" }, ": where the data comes from."],
            [{ lien: "Cite Sovermap", vers: "/en/citer" }, ": the reference to write, with the date."],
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
            [{ lien: "Privacy", vers: "/en/confidentialite" }, "."],
            [{ lien: "Legal notice", vers: "/en/mentions-legales" }, "."],
          ],
        },
      ],
    },
  ],
  sources: [["The site’s own pages, arranged as the menu arranges them."]],
  revision: REVISION,
});

/**
 * The questions in English: the French ones (lib/i18n/fr-textes.ts), question for question, block for block and segment
 * for segment; the day's figures and sentences are « donnee » segments read from the data.
 */
const QUESTIONS: readonly { ancre: string; question: string; blocs: readonly Bloc[] }[] = [
  {
    ancre: "impots",
    question: "Who hosts the French tax website?",
    blocs: [
      { paragraphe: [{ donnee: "impots" }] },
      {
        paragraphe: [
          "That is the measurement of ",
          { donnee: "jour" },
          ". ",
          { lien: "The hosting profile of impots.gouv.fr", vers: "/en/radiographie/impots.gouv.fr" },
          " shows the source for each step.",
        ],
      },
    ],
  },
  {
    ancre: "qui-heberge",
    question: "Who hosts French government websites?",
    blocs: [
      { paragraphe: [{ donnee: "sitesDesMinisteres" }] },
      {
        paragraphe: [
          `An operator is the company, or the public body, that runs the network where the site’s address leads. ${REPONSES_EN.siegeRetenu}`,
        ],
      },
      {
        paragraphe: [
          "The next questions count every French government site that answers, which is more. The ",
          { lien: "Companies and public bodies", vers: "/en/societes" },
          " page lists every operator of the domains measured. The ",
          { lien: "Ministries", vers: "/en/ministeres" },
          " page gives the sites of each ministry.",
        ],
      },
    ],
  },
  {
    ancre: "etats-unis",
    question: "Which French government websites depend on an American company?",
    blocs: [
      { paragraphe: [{ donnee: "paysEtatsUnis" }] },
      {
        paragraphe: [
          "This count covers both the confirmed results and the probable ones. The page for the ",
          { lien: "United States", vers: "/en/pays/etats-unis" },
          " also counts name servers and email, for all public bodies, so its totals are larger. It lists these operators, and the page of each one gives its domains.",
        ],
      },
    ],
  },
  {
    ancre: "hors-ue",
    question: "What share of French government websites depends on a company based outside the European Union?",
    blocs: [
      {
        paragraphe: [
          "At least ",
          { donnee: "auMoins" },
          ", on ",
          { donnee: "jour" },
          ". Of the ",
          { donnee: "domaines" },
          " French government sites that answer, that is the share whose operator, or its parent company, is headquartered outside the EU. For each one, every step that leads outside the EU has two independent sources.",
        ],
      },
      {
        paragraphe: [
          "For a further ",
          { donnee: "probable" },
          ", this is probable: one step has only a single source. For ",
          { donnee: "mereNonTrouvee" },
          ", the parent company has not been found. For ",
          { donnee: "nonDetermine" },
          ", the measurement is not conclusive. For all the others, ",
          { donnee: "dansLUnion" },
          ", the reference headquarters is in the EU, France included.",
        ],
      },
      {
        paragraphe: [
          "This figure looks only at the website. The country pages also count name servers and email, so their totals are larger. The ",
          { lien: "method", vers: "/en/methode" },
          " gives the full definition.",
        ],
      },
    ],
  },
  {
    ancre: "hebergeurs-francais",
    question: "Which French hosts serve French government websites?",
    blocs: [
      { paragraphe: [{ donnee: "paysFrance" }] },
      {
        paragraphe: [
          "A French company whose parent company is abroad counts as foreign. The page for ",
          { lien: "France", vers: "/en/pays/france" },
          " lists all these operators, each with its domains. Sovermap recommends none of them.",
        ],
      },
    ],
  },
  {
    ancre: "en-france",
    question: "Are French government websites hosted in France?",
    blocs: [
      {
        paragraphe: [
          "Sovermap does not measure that, because it does not locate servers. It gives the country where the operator of each site has its headquarters, and that of its parent company. A foreign company can host a site in France, and a French company can host one abroad. The table on ",
          { lien: "the home page", vers: "/en" },
          " shows the countries for the latest day measured.",
        ],
      },
    ],
  },
  {
    ancre: "commune",
    question: "Who owns the company that hosts a French town’s website?",
    blocs: [
      {
        paragraphe: [
          "Start from the ",
          { lien: "Territories", vers: "/en/territoires" },
          " page: choose the region, the département, then the commune. Its page lists its sites. The profile of each site, in French, says which operator serves it and who owns that operator.",
        ],
      },
      { paragraphe: [{ donnee: "collectivites" }] },
    ],
  },
  {
    ancre: "ministere",
    question: "How can I find out who hosts a ministry’s websites?",
    blocs: [
      {
        paragraphe: [
          "Each of the ",
          { donnee: "ministeres" },
          " ministries and government offices on ",
          { lien: "the list", vers: "/en/ministeres" },
          " has its own page. It gives its sites, the operator of each one and the country of the reference headquarters. The ",
          { lien: "Compare two ministries", vers: "/en/ministeres/comparer" },
          " page shows two side by side.",
        ],
      },
    ],
  },
  {
    ancre: "site-precis",
    question: "How can I find out who hosts a given website?",
    blocs: [
      {
        paragraphe: [
          "Type its name in the search box on ",
          { lien: "the home page", vers: "/en" },
          ", for example ",
          { valeur: "impots.gouv.fr" },
          ". Every measured domain has its own page, its hosting profile: in English for French government sites, in French only for the others. It says which operator serves the site, who owns that operator, and where both have their headquarters. Each fact comes with its source, its date and its level of proof. A site that is not on the open lists Sovermap uses has no profile.",
        ],
      },
    ],
  },
  {
    ancre: "cloud-act",
    question: "What does the CLOUD Act mean for a public website?",
    blocs: [
      {
        paragraphe: [
          "Under a United States law, providers subject to that country’s law must disclose the data they hold, on lawful request. This applies even to data stored outside the United States (18 U.S.C. § 2713, added by the CLOUD Act of 2018).",
        ],
      },
      {
        paragraphe: [
          "What it means for a site therefore depends on the data its operator holds. Sovermap does not see that data, so it does not say which sites are affected. The ",
          { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
          " page quotes the laws, with their dates.",
        ],
      },
    ],
  },
  {
    ancre: "secnumcloud",
    question: "What does SecNumCloud mean for a public website?",
    blocs: [
      {
        paragraphe: [
          "It is a qualification that ANSSI, the French cybersecurity agency, awards to cloud services. It covers a named service, never a whole company. It attests in particular that the service offers protection against non-European law.",
        ],
      },
      {
        paragraphe: [
          "The state’s “Cloud au centre” policy asks for a qualified service for particularly sensitive data. Sovermap does not see that data. A company may have a qualified service that a site it serves does not use. The DNS does not show which service a site uses, so Sovermap links no site to a qualified service. The ",
          { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
          " page quotes the laws and the policy.",
        ],
      },
    ],
  },
  {
    ancre: "cloud-souverain",
    question: "What is a sovereign cloud?",
    blocs: [
      {
        paragraphe: [
          "There is no single definition, and Sovermap adopts none. Most often, the term means a cloud whose provider is subject to European or French law only. No foreign law could then require it to hand over data.",
        ],
      },
      {
        paragraphe: [
          "Sovermap gives facts, each with its source: the country of every operator’s headquarters, and that of its parent company. The ",
          { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
          " page quotes the laws and gives their dates.",
        ],
      },
    ],
  },
  {
    ancre: "non-determine",
    question: "What does “undetermined” mean?",
    blocs: [
      {
        paragraphe: [
          "The sources are missing, or contradict each other, and Sovermap never guesses. On ",
          { donnee: "jour" },
          ", that was the case for ",
          { donnee: "nonDetermine" },
          " of the ",
          { donnee: "domaines" },
          " French government sites that answer. For a further ",
          { donnee: "mereNonTrouvee" },
          ", the operator is known, but its parent company has not been found. This says nothing about the site itself. It is the limit of what can be established from outside. The ",
          { lien: "glossary", vers: "/en/questions-frequentes#glossaire" },
          " explains the other words.",
        ],
      },
    ],
  },
  {
    ancre: "quest-ce-que-sovermap",
    question: "What is Sovermap?",
    blocs: [
      {
        paragraphe: [
          "An independent measuring instrument, open to all, with no connection to the French state. Every day, it records who hosts the websites of the state and of other French public bodies, communes included. It shows the operator, its parent company and the country where each has its headquarters, with the level of proof of each fact. The ",
          { lien: "About", vers: "/en/a-propos" },
          " page says what it does, and what it does not do.",
        ],
      },
    ],
  },
  {
    ancre: "mesure",
    question: "How does Sovermap measure hosting?",
    blocs: [
      {
        paragraphe: [
          "Only through the DNS, the internet’s directory. Sovermap never visits the sites it measures, and does not try to locate their servers. Public registers then link each network to its operator, and each operator to its parent company. A fact is “confirmed” when two independent sources give it. It is “probable” when only one does.",
        ],
      },
      {
        paragraphe: [
          "Anyone can repeat the measurement by hand, command by command: the ",
          { lien: "method", vers: "/en/methode" },
          " says how. The code is public.",
        ],
      },
    ],
  },
  {
    ancre: "juge",
    question: "Does Sovermap judge a host or a site?",
    blocs: [
      {
        paragraphe: [
          "No. It describes dependencies, with their sources and their dates. It never says that a site is “compliant” or “non-compliant”, or whether any hosting is “sovereign”. It sees neither a site’s data nor its publisher’s contracts. A dependency is not a fault. The ",
          { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
          " page quotes the laws.",
        ],
      },
    ],
  },
  {
    ancre: "a-jour",
    question: "Are the figures up to date?",
    blocs: [
      {
        paragraphe: [
          "Yes. The measurement is repeated every day, and the figures on this page are those of ",
          { donnee: "jour" },
          ". The ",
          { lien: "Data quality", vers: "/en/qualite" },
          " page gives the age of each source and the checks passed before publication. The ",
          { lien: "hosting change log", vers: "/en/journal" },
          " gives the latest changes in hosting.",
        ],
      },
    ],
  },
  {
    ancre: "sources-des-donnees",
    question: "Where does Sovermap’s data come from?",
    blocs: [
      {
        paragraphe: [
          "From the DNS, the internet’s open directory, then from public lists and registers. The official lists give the domains of public bodies, and the body each one belongs to. The registers give the networks and the companies. The ",
          { lien: "Sources and licences", vers: "/en/sources" },
          " page names each source and its licence. The ",
          { lien: "method", vers: "/en/methode" },
          " says how they are used.",
        ],
      },
    ],
  },
  {
    ancre: "donnees",
    question: "Is the data free to use, and how do I cite it?",
    blocs: [
      {
        paragraphe: [
          "Yes, it can be reused freely, under the Licence Ouverte 2.0. One exception: the organisation names taken from the RIPE database stay under its terms. The code is under the EUPL 1.2 licence. The ",
          { lien: "Open data", vers: "/en/donnees" },
          " page gives the day’s files in CSV and JSON, with their checksums. The ",
          { lien: "Cite Sovermap", vers: "/en/citer" },
          " page gives the reference to use.",
        ],
      },
    ],
  },
  {
    ancre: "donnee-fausse",
    question: "A figure looks wrong: what can I do?",
    blocs: [
      {
        paragraphe: [
          "Report it. The ",
          { lien: "Report an error", vers: "/en/corrections" },
          " page explains how to do it, what happens next and how to use the right of reply. A confirmed error is corrected at the next collection, and the correction is dated.",
        ],
      },
    ],
  },
];

export const questionsFrequentes: PageDeTexte = soignee({
  chemin: "/en/questions-frequentes",
  titre: NOMS_COURTS.en["/questions-frequentes"],
  description:
    "Who hosts the French tax website? Which government sites depend on an American company? The answers, with the day’s figures, then a glossary.",
  chapo:
    "Here are the answers to the questions most often asked about the hosting of French public websites. All figures are for the latest day measured. A glossary follows the answers.",
  sections: [...QUESTIONS.map((q) => ({ titre: q.question, ancre: q.ancre, blocs: q.blocs })), SECTION_GLOSSAIRE],
  sources: [
    [
      "Sovermap’s published data, state of ",
      { donnee: "jour" },
      " (",
      { lien: "Open data", vers: "/en/donnees" },
      ").",
    ],
    [
      "Sovermap’s ",
      { lien: "method", vers: "/en/methode" },
      " and ",
      { lien: "glossary", vers: "/en/questions-frequentes#glossaire" },
      ".",
    ],
    ["For the legal texts: ", { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" }, " and its sources."],
  ],
  revision: REVISION,
});

/**
 * “Cite Sovermap” in English: the French page (lib/i18n/fr-textes.ts), segment for segment. The
 * reference of the day’s state is etat.json’s own, in French, marked as such on the page (WCAG 3.1.2).
 */
export const citer: PageDeTexte = soignee({
  chemin: "/en/citer",
  titre: NOMS_COURTS.en["/citer"],
  description:
    "How to cite Sovermap: the reference for the day’s data, the site, a page or a figure, with the licence and the date to give.",
  chapo:
    "Always give the date: the data changes every day. Here is the reference to write for the data, the site, a page or a figure.",
  sections: [
    {
      titre: "Cite the day’s data",
      ancre: "donnees",
      blocs: [
        {
          paragraphe: [
            "The reference to write is the one in the day’s state file, word for word (it is in French, whatever the language of your text):",
          ],
        },
        { liste: [[{ donnee: "reference" }]] },
        {
          paragraphe: [
            "It gives the source, the date of the published state and the licence, as the Licence Ouverte 2.0 asks. It must not suggest that Sovermap, or the producers of its sources, endorse your work. The files themselves are on the page ",
            { lien: "Open data", vers: "/en/donnees" },
            ".",
          ],
        },
      ],
    },
    {
      titre: "Cite the site or a page",
      ancre: "site",
      blocs: [
        {
          paragraphe: [
            "The site: Sovermap, “Who hosts the French state?”, ",
            { valeur: "https://sovermap.com" },
            ", then the date you consulted it.",
          ],
        },
        {
          paragraphe: [
            "A page: its title, “Sovermap”, the date of the data it shows and its address. At the foot of each data page, “Cite this page” gives that form ready-made.",
          ],
        },
      ],
    },
    {
      titre: "Cite a figure",
      ancre: "chiffre",
      blocs: [
        {
          paragraphe: [
            "Give a figure with its date and what it counts. For example, on ",
            { donnee: "jour" },
            ": ",
            { donnee: "domaines" },
            " French government sites answered. At least ",
            { donnee: "auMoins" },
            " of them were served by an operator headquartered outside the European Union, or whose parent company is.",
          ],
        },
        {
          paragraphe: [
            "“At least” is the confirmed share: for each of these sites, two independent sources establish every step that leads outside the Union. The “probable” and “undetermined” shares are cited separately. ",
            { lien: "The method", vers: "/en/methode" },
            " gives the full definition, and ",
            { lien: "Questions and glossary", vers: "/en/questions-frequentes" },
            " answers the most common questions.",
          ],
        },
      ],
    },
    {
      titre: "Say the country of the headquarters, not that of the servers",
      ancre: "siege",
      blocs: [
        {
          paragraphe: [
            "Sovermap gives the country of the operator’s headquarters and that of its parent company’s, never where the servers are. Write “served by a company or a body headquartered in such a country”, not “hosted in such a country”.",
          ],
        },
      ],
    },
    {
      titre: "For software and robots",
      ancre: "robots",
      blocs: [
        {
          paragraphe: [
            "The file ",
            { valeur: "/llms.txt" },
            " summarises the site and points to the day’s complete files. It is better to take those than to read the pages one by one. The file ",
            { valeur: "/llms-full.txt" },
            " gathers the site’s main pages into a single text.",
          ],
        },
      ],
    },
  ],
  sources: [
    ["The Licence Ouverte 2.0 (Etalab): the source and the date of last update of the information reused."],
    [
      "The day’s state file, ",
      { valeur: "etat.json" },
      ", field ",
      { valeur: "citer" },
      ", and the page ",
      { lien: "Open data", vers: "/en/donnees" },
      ".",
    ],
  ],
  revision: REVISION,
});

/** Every text page, in the order of the site's footer. */
export const PAGES_DE_TEXTE: readonly PageDeTexte[] = [
  aPropos,
  methode,
  pourquoi,
  questionsFrequentes,
  sources,
  citer,
  radiographieDeSovermap,
  corrections,
  confidentialite,
  mentionsLegales,
  planDuSite,
];
