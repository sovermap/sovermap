// The words of the text pages in English: lib/i18n/fr-textes.ts page for page, section for
// section, block for block, segment for segment, in the same order and under the same exports. Each
// address is the French one after /en. The three legal pages (Report an error, Privacy, Legal
// notice) open on a notice, before their first section: the French version is authoritative, and a link leads
// to it. British English, with the vocabulary of lib/i18n/en.ts; the names of French bodies and the titles of French
// laws and decrees stay in French.
// English typography: no space before : ; ! ? or %, curly quotes “ ”, dates as
// 29 November 2026, numbers as 1,920 and 37.2%.
import { CONTACT, CONTACT_SECURITE, HEBERGEUR } from "@/lib/editeur";
import { LOGICIELS } from "@/lib/credits";
import { DEPOT } from "@/lib/llms";
import type { Bloc, PageDeTexte, Section, Segment } from "@/lib/textes";
import { NOMS_COURTS } from "./navigateur-coque";
import { REPONSES_EN } from "./reponses";

const NBSP = " ";
/** The day the pages were last rewritten, in one of their two languages: the site maps give it, so it is a true one. */
const REVISION = "2026-12-25";
/** The privacy and legal pages: a day of their own, for their words move less often. */
const REVISION_LEGALE = "2026-12-25";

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
        "paragraphe" in b
          ? { paragraphe: b.paragraphe.map(segment) }
          : { ...b, liste: b.liste.map((e) => e.map(segment)) },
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
            "The domains come from the official list of public-sector domain names, supplemented by other open sources. There are tens of thousands of them, and only a small share belongs to the state. Their counts for the day are on the ",
            { lien: "Data quality", vers: "/en/qualite" },
            " page.",
          ],
        },
        {
          paragraphe: [
            "Sovermap is independent of the state. It does, however, have ties to companies it describes. Its hosting, its data and its domain name depend on companies that may appear in its measurements. The page ",
            { lien: "Sovermap’s own hosting profile", vers: "/en/radiographie-de-sovermap" },
            " names them.",
          ],
        },
        {
          paragraphe: [
            "Its code (EUPL 1.2 licence) and its data (Licence Ouverte 2.0) are public. Anyone can repeat the measurement by hand: the ",
            { lien: "method", vers: "/en/methode" },
            " says how.",
          ],
        },
        { paragraphe: ["The site has no accounts and sets no cookies or trackers of its own."] },
        {
          paragraphe: [
            "Contact: ",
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
            ["Facts, with no grade and no ranking. A dependency is described, and nobody is judged."],
            [
              "The whole chain: name servers, addresses, network, operator, parent company and the countries of their headquarters.",
            ],
            ["A level of proof for each fact: “confirmed” for two independent sources, “probable” for only one."],
            ["A measurement every day, of the websites of the state and of other public bodies, communes included."],
            [
              "The three commands to repeat the measurement of a domain by hand: the website, the name servers and email.",
            ],
            ["The change log, and the day’s open data with its checksums."],
            [
              "Its limits: Sovermap gives the country of the headquarters, never the location of the servers, nor an opinion on whether the law is respected.",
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
              ". Your address is never published. The message is kept for one year at most (see ",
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
              "Your report waits for a person to read it, with no guaranteed response time. That person then checks it against the sources of the layer in question: the step of the measurement where the error would be.",
            ],
            ["If the error is confirmed, the data is corrected at the next collection, and the correction is dated."],
            ["If the rule itself is at fault, the method changes version. That day is marked “new rules”."],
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
            "It is made by registered letter with acknowledgement of receipt, or by any other means that guarantees your identity and proves its receipt (décret n° 2007-1527, Article 1). It gives (Article 2):",
          ],
        },
        {
          liste: [
            ["The references of the message in question, and how to find it on the site."],
            ["The name of its author, if it is stated."],
            ["The nature of the content: writing, sounds or images."],
            ["The disputed passages."],
            ["The substance of the reply requested."],
          ],
        },
        {
          paragraphe: [
            "The reply is published free of charge, within three days of its receipt. It appears after the message in question, or is accessible from it, for as long as that message remains online. It is limited to the length of that message, and to 200 lines at most.",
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

/** The glossary: a section of the page of the questions. */
const SECTION_GLOSSAIRE: Section = {
  titre: "Glossary",
  ancre: "glossaire",
  blocs: [
    { paragraphe: ["Short definitions of the words used on this site."] },
    {
      termes: true,
      liste: [
        ["DNS: the internet’s directory. It gives the addresses that match a name. It is all that Sovermap measures."],
        ["Domain: a name registered with a registry, for example ", { valeur: "impots.gouv.fr" }, "."],
        ["Web name: the name that leads to a domain’s website, often ", { valeur: "www." }, " followed by the domain."],
        ["Name servers: the servers that answer for a domain in the DNS."],
        [
          "DNSSEC: a signature on DNS answers. It makes it possible to check that they were not altered on the way. Sovermap says whether those answers could be verified. It does not judge the absence of a signature.",
        ],
        [
          "Resolver: a server that looks up answers in the DNS. Sovermap has its own, and queries others to check its measurements.",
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
          "Parent company not found: the operator is known, but Sovermap has not found its parent company. The site is then counted apart, because the operator’s country does not tell us the parent company’s. One exception: if the operator itself is headquartered outside the European Union, the site is counted as outside the EU. But this operator is placed in no country: its parent company could be elsewhere.",
        ],
        [
          "Reference headquarters: the farther from France of two, the operator’s or its parent company’s. From nearest to farthest: France, the rest of the European Union, the rest of Europe, the rest of the world. It is never the location of the servers.",
        ],
        [
          "CDN (content delivery network): a network placed in front of a site, which serves it to visitors from its own servers.",
        ],
        ["Hosted by: the site’s address leads to this operator’s network."],
        [
          "Delivered by: the site’s address leads to a CDN run by this company. From outside, the host behind it cannot be seen.",
        ],
        ["Confirmed: at least two independent sources say the same thing."],
        ["Probable: only one source says it, and no other says the opposite."],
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
          "Category: the area of the country of headquarters, from the nearest to the farthest. They are “France”, “rest of the EU”, “outside the EU, in Europe” (the United Kingdom, Switzerland, Norway…) and “outside Europe”.",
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
        ["Layer: a step of the measurement, for example the addresses, the network or the operator."],
        [
          "Hosting profile: a domain’s page. It shows who serves its site, step by step, from the name to the country of the headquarters.",
        ],
        [
          "Hosting change log: the changes in hosting, day by day. A change enters it only after two collections in a row have seen it.",
        ],
      ],
    },
  ],
};

/** The stakes page (“What is at stake”): every factual paragraph ends with its dated source, read at the source. */
export const pourquoi: PageDeTexte = soignee({
  chemin: "/en/pourquoi-ca-compte",
  titre: NOMS_COURTS.en["/pourquoi-ca-compte"],
  description:
    "Law, economics, geopolitics, the debate: what is at stake when a government site depends on a company headquartered abroad. Every fact has its source.",
  chapo:
    "The country where a host is headquartered can decide which law applies to the data. This page sets out the law, the economy, geopolitics and the debate, in that order. Every fact has its source. Sovermap describes dependencies. It never says that a site is at fault.",
  sections: [
    {
      titre: "Law: what the United States can ask for",
      blocs: [
        {
          paragraphe: [
            "A communications or storage provider subject to United States law can be required to disclose its customers’ data, even when it is stored outside that country. When legal process asks for it, the provider must preserve, back up or disclose the data it holds or controls. This rule, added by the CLOUD Act, refers to the chapter of the US Code on access to stored communications (18 U.S.C. § 2713, Public Law 115-141 of 23 March 2018).",
          ],
        },
        {
          paragraphe: [
            "Section 702 of the Foreign Intelligence Surveillance Act (FISA) allowed the targeting of non-US persons believed to be outside the United States. Communications service providers could be served with orders (Congressional Research Service, note LSB11444, 22 June 2026).",
          ],
        },
        {
          paragraphe: [
            "That section ended on 12 June 2026. It was due to end on 30 April, but a law had pushed that date back (Public Law 119-87 of 30 April 2026). Orders and authorisations already given remain valid until they end, at most one year after they were issued. Providers that comply with them keep their legal protections (Congressional Research Service, 2026).",
          ],
        },
        {
          paragraphe: [
            "On 17 March 2026, before that section ended, the Foreign Intelligence Surveillance Court, or FISC, had allowed this collection to continue for another year. As of 16 December, its approvals were due to end on 17 March 2027 (Nextgov, 16 December 2026).",
          ],
        },
        {
          paragraphe: [
            "Congress then passed a bill that extends section 702 until 17 June 2027: the House of Representatives on 16 December 2026, by 333 votes to 88, then the Senate on 20 December, by 73 votes to 25. The President of the United States signed it on 30 December. The extension takes effect only once several steps are done. The FISC decision of 17 March 2026 must be released; US intelligence released it on 21 December, before the signature. The Treasury must give Congress a full accounting of the Judgment Fund, which pays court judgments against the federal government. The Director of National Intelligence must then certify that all this is done, and say so on the office’s website. As of 31 December, Sovermap had not found that notice. If the extension takes effect, it applies as if it dated from 11 June 2026, and any authorisation still in force on the new expiry date ends (bill S. 1353 and its status, on govinfo.gov; US intelligence community, 21 December 2026; White House, 30 December 2026; Associated Press, 16 December 2026, for the House vote).",
          ],
        },
      ],
    },
    {
      titre: "Law: what the European Union requires",
      blocs: [
        {
          paragraphe: [
            "A court or authority in a third country, outside the EU, may ask for the transfer or disclosure of personal data. Its decision can be recognised or enforced only if it is based on an international agreement in force, such as a mutual legal assistance treaty (GDPR, Regulation 2016/679, Article 48).",
          ],
        },
        {
          paragraphe: [
            "Answering such a request is a transfer of data, the European Data Protection Board points out. This applies to the controller, who decides how the data is used, and to its processor, if they are established in the EU. With or without an international agreement, the transfer must comply with Article 6 and Chapter V of the Regulation. Without one, other legal bases and other grounds for transfer may apply, including the derogations of Article 49 (Guidelines 02/2024, 4 June 2025).",
          ],
        },
        {
          paragraphe: [
            "The cloud means computing services rented remotely. The EU’s Data Act lets a customer switch provider. According to the European Commission, its Chapter VII protects non-personal data against unlawful access by governments of third countries. The Data Act entered into force on 11 January 2024 and has applied since 12 September 2025 (European Commission, 27 November 2026).",
          ],
        },
      ],
    },
    {
      titre: "Law: sending data to the United States",
      blocs: [
        {
          paragraphe: [
            "The Court of Justice of the European Union has invalidated two Commission decisions on sending data to the United States: one on 6 October 2015, the other on 16 July 2020. Neither decision ensured protection essentially equivalent to that of EU law (Court of Justice, press release 106/25, 3 September 2025).",
          ],
        },
        {
          paragraphe: [
            "On 10 July 2023, the Commission adopted a new decision, known as an adequacy decision, for the EU-US Data Privacy Framework. A United States presidential order of 7 October 2022 had added safeguards governing the intelligence agencies (press release 106/25, 2025).",
          ],
        },
        {
          paragraphe: [
            "On 3 September 2025, the EU’s General Court dismissed an action for annulment of that decision. It held that, on the date of its adoption, the United States ensured an adequate level of protection for data transferred to organisations in that country. It also noted that the Commission must monitor United States law continuously. If that law changes, the Commission may suspend, amend or repeal its decision (press release 106/25, 2025).",
          ],
        },
        {
          paragraphe: [
            "On 31 October 2025, an appeal against that judgment was lodged with the Court of Justice (WilmerHale, 1 December 2025). It can only concern points of law (press release 106/25, 2025).",
          ],
        },
      ],
    },
    {
      titre: "Law: France’s rules for the state’s cloud",
      blocs: [
        {
          paragraphe: [
            "Article 31 of loi n° 2024-449, the French law of 21 May 2024, protects data of particular sensitivity. The state administration, its agencies and certain public consortiums must make sure that the cloud service protects it against any access by public authorities of third countries. The one exception is access that EU law or the law of a Member State allows (report 3054 of the National Assembly, 8 July 2026). The article does not cover local authorities. A bill would extend it to regions, départements and communes of more than 30,000 inhabitants, among others (report 2522 of the National Assembly, 25 February 2026).",
          ],
        },
        {
          paragraphe: [
            "Décret n° 2026-272, the decree of 14 April 2026, makes this obligation applicable and brings six public consortiums (GIPs) under it (Banque des Territoires, 16 April 2026). A public administration that had started its move to the cloud before then can ask the minister for a derogation. If an acceptable offer exists in France, the derogation lasts eighteen months at most. While none exists, it lasts one year and can be renewed (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "The state’s policy, known as “Cloud au centre”, asks for a SecNumCloud-qualified service only for certain data of particular sensitivity. A breach of that data could harm public order, public safety, people’s health or lives, or intellectual property. A European qualification of at least an equivalent level is also accepted. The policy comes from a circular of 5 July 2021, updated by that of 31 May 2023 (DINUM, rule R9, and report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "A SecNumCloud qualification from ANSSI, the French cybersecurity agency, covers a designated service, not a company. One decision finds that an infrastructure service offers, among other things, protection against non-European law (decision 3395/ANSSI/SDE/NP of 31 July 2026, SecNumCloud 3.2 framework).",
          ],
        },
        {
          paragraphe: [
            "The framework, which sets the requirements, asks for the provider to have its headquarters in the European Union. An entity headquartered outside the EU may hold at most 24% of the capital, and all such entities together 39%. They must have neither a veto right nor the right to appoint the majority of the governing bodies. The provider must be autonomous in running the service. No subcontractor outside the EU may have the technical possibility of accessing the data (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Technology from outside Europe is not ruled out, notes the National Assembly’s committee of inquiry on digital dependencies. The European provider must show that it controls the operation of the service. It must also show that the technology supplier has no access to the data. The S3NS offering, from Thales with Google Cloud, was qualified in December 2025 (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "As of 17 December 2026, ANSSI’s catalogue listed 32 qualified services from 15 providers (catalogue of certified, qualified and approved products and services, § 3.3.1). ANSSI’s Director General says that SecNumCloud guarantees that the cloud operator protects the data against third parties. The qualification does not guarantee its protection against that operator itself (report 3054, 2026).",
          ],
        },
      ],
    },
    {
      titre: "The economy: who supplies the cloud, and how to switch",
      blocs: [
        {
          paragraphe: [
            "Amazon, Microsoft and Google together held 70% of the European cloud market, according to the private market research firm Synergy Research Group. The share of European providers fell from 29% in 2017 to 15% in 2022, and has stayed at around 15% since. In 2024, this market reached €61 billion, six times its 2017 level (press release of 24 July 2025).",
          ],
        },
        {
          paragraphe: [
            "Cloud orders increased fourfold between 2022 and 2025 on the Nuage public market of Ugap, the French public purchasing body. They went from €20 million to €84 million (report 3054, 2026, citing DINUM, February 2026).",
          ],
        },
        {
          paragraphe: [
            "In 2022, the very large global cloud providers, known as hyperscalers, accounted for 45% of cloud orders on the Ugap market. In 2025 their share was 25%, but their amounts had risen, from €12.9 million in 2024 to €21.7 million (report 3054, 2026, citing DINUM).",
          ],
        },
        {
          paragraphe: [
            "According to DINUM, then the French government’s digital directorate, 99% of the cloud orders of central administrations, in the strict sense, went to European players in 2025, mostly French. It gave this figure to the committee of inquiry, when asked about data hosting. According to the report, the figure is 89% when state agencies are added. Across the whole Ugap market, it is 70%. In the same year, SecNumCloud-qualified offerings received 49.7% of the orders of central administrations on the Nuage public market (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Some commercial practices tend to lock customers into technology that only one provider has, the committee of inquiry notes. It then becomes difficult to move from one cloud to another, or to use several. It also reports tied selling (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "The Data Act removes the charges for switching provider from 12 January 2027, data egress charges included. This rule does not cover a service that is mostly custom-built for one customer and not sold on a broad scale. A transition, from 11 January 2024 to 12 January 2027, limits these charges to the provider’s direct costs (Regulation 2023/2854, Articles 29 and 31; European Commission, 27 November 2026). In France, an order of 17 November 2025 set at zero euros the maximum charge for transferring data when switching. Proposed by Arcep, the telecoms regulator, it was published on 30 November 2025 (Arcep, 2 July 2026).",
          ],
        },
        {
          paragraphe: [
            "On 8 December 2026, the Commission designated Amazon Web Services and Microsoft Azure as “gatekeepers”, companies that others have to go through, under the Digital Markets Act. It writes that they are the two largest cloud providers in the EU. In its view, proprietary technical features make it difficult to switch provider. The two companies have six months, from that date, to bring their services into line with the obligations of that law (European Commission, 8 December 2026).",
          ],
        },
        {
          paragraphe: [
            "Three market investigations, launched on 18 November 2025, had preceded that decision. They also examined whether the obligations of the law suit the cloud (European Commission, 18 November 2025). On 25 June 2026, the Commission had already told the two companies its preliminary position, in favour of designation. Among its reasons, it cited customer lock-in effects and high switching costs (European Commission, 25 June 2026).",
          ],
        },
      ],
    },
    {
      titre: "Geopolitics: sanctions and cloud certification",
      blocs: [
        {
          paragraphe: [
            "The National Assembly’s committee of inquiry describes the risk of a cut-off. A decision of the President of the United States could interrupt digital services supplied to the EU, in general or for certain people (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "A United States presidential order of 6 February 2025 allows sanctions on people linked to the International Criminal Court. Among other things, it forbids providing funds, goods or services to the people it targets (Executive Order 14203, Federal Register, 12 February 2025). On 9 October 2026 the Court itself was added to the sanctions list, with licences for certain transactions (US Treasury, OFAC). According to the report, the order’s ban applies to American persons and companies, subsidiaries included (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "Two sanctioned judges testified that they had lost access to American digital services, sometimes without warning. A blocking regulation protects European operators against the effect of certain foreign sanctions. According to the report, the European Commission had not added these American sanctions to it, for lack of consensus among the Member States (report 3054, 2026).",
          ],
        },
        {
          paragraphe: [
            "On 18 November 2025, in Berlin, France and Germany held a summit on European digital sovereignty. They announced a joint working group, a common definition of a European digital service and sovereignty indicators for the cloud. For the most sensitive data, they asked the Commission for the highest level of protection. It would take into account the effects of extraterritorial laws, those of non-EU countries that apply beyond their own borders (Élysée, 18 November 2025).",
          ],
        },
        {
          paragraphe: [
            "On 3 June 2026, the European Commission proposed a law on the cloud and AI, with four assurance levels. Level 1 rests on self-assessment, levels 2 to 4 on an audit by a third party (European Commission, 3 June 2026). Public buyers would require level 1, or one of levels 2 to 4 if they need to protect public order. The European Parliament is following the proposal with its committees on industry and on the internal market (European Parliament, 20 November 2026).",
          ],
        },
        {
          paragraphe: [
            "A planned European cybersecurity certification for the cloud, EUCS, had not been adopted in November 2025, according to a brief from the European Union Institute for Security Studies. The brief gives the views of its authors. Member States were divided over sovereignty criteria: headquarters in Europe, majority European ownership, data in the EU. These criteria were dropped from a version of March 2024 (brief of November 2025, and United States Trade Representative, 31 March 2026).",
          ],
        },
        {
          paragraphe: [
            "The United States Trade Representative says it has raised its country’s concerns about European cloud certification at the WTO, in the Committee on Government Procurement. It says it has also raised them with EU officials (report of 31 March 2026).",
          ],
        },
      ],
    },
    {
      titre: "The debate: should the country of headquarters count?",
      blocs: [
        {
          paragraphe: [
            "Institutions, trade organisations and providers take different positions. Here is what each one says, under its own name.",
          ],
        },
        {
          paragraphe: [
            "For some, the provider’s country of headquarters, or the law it is subject to, is a criterion.",
          ],
        },
        {
          liste: [
            [
              "The Senate’s committee of inquiry on public procurement recommends making a clause compulsory in public cloud contracts: non-submission to foreign extraterritorial laws. It also recommends enforcing the use of SecNumCloud-qualified offerings for public data of particular sensitivity (report 830, recommendations 24 and 25, 8 July 2025).",
            ],
            [
              "The National Assembly’s committee of inquiry writes that a cut-off would have massive technical, economic and social effects. It recommends that a committee of economists assess the state of the dependencies and the effect of a general cut-off (report 3054, recommendation 6, 2026).",
            ],
            [
              "The same committee discusses so-called hybrid offerings, which pair a European operator with the technology of a foreign supplier. In its view, their customer is vulnerable to a lack of updates from the main technology supplier (report 3054, 2026).",
            ],
            [
              "For the Director General of ANSSI, no purely technological answer can deal with these risks. Encryption, an argument often put forward by some cloud players, protects neither against the CLOUD Act nor against a cut-off. The Director General finds it insufficient: to process the data, the key that decrypts it must be in the cloud, alongside it, and the provider can then access it. This raises the question of the providers’ nationality, though not as a simple yes or no (report 3054, 2026).",
            ],
            [
              "CISPE describes itself as the voice of cloud infrastructure service providers in Europe. It sees the Commission’s proposal as a step towards Europe’s strategic autonomy, but notes fundamental flaws and significant omissions in public procurement. It asks that public buyers at least study European offerings. Levels 1 and 2, in its view, should not be called sovereign (press release of 4 June 2026).",
            ],
          ],
        },
        { paragraphe: ["Others prefer technical and contractual safeguards to this criterion."] },
        {
          liste: [
            [
              "CCIA, a trade association, describes itself as international and not-for-profit. It finds this proposal discriminatory. International providers that it calls “trusted” would be excluded because of where they are headquartered or how they are organised. Users would have less choice, and the single market could fragment. CCIA asks for the proposal to be dropped. It wants exclusions based on origin to be replaced with verifiable technical security criteria (press release of 3 June 2026).",
            ],
            [
              "AmCham EU says it speaks for American companies committed to Europe. In its view, sovereignty should be defined by the customer’s control over its data and systems, rather than by the place of headquarters. Barriers based on origin, it says, raise costs, slow deployment and reduce innovation. It prefers technical, contractual and operational safeguards to blanket exclusions (position paper of 7 October 2026).",
            ],
            [
              "The United States Trade Representative says that the definition of sensitive data in the French circular of 31 May 2023 is vague. In its view, that definition could increasingly shut foreign cloud providers out of French public purchasing (report of 31 March 2026).",
            ],
            [
              "The three large American cloud providers heard by the National Assembly’s committee of inquiry say they have put technical protections in place. According to them, encryption keys held by the customer and confidential computing prevent their staff from accessing the data. One also says it has committed by contract to challenge requests from American authorities systematically in court. Another says it tries to redirect them to its customers (report 3054, 2026).",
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
            "Sovermap describes dependencies, with their sources. It never says that a site is “compliant” or “non-compliant”, nor that a host is dangerous or sovereign. It does not rank hosts. It takes no side in the debate.",
          ],
        },
        {
          paragraphe: [
            "The country of a parent company’s headquarters is a fact of ownership. It is not a judgement on the company, on the quality of its service, or on what it has handed over or would hand over.",
          ],
        },
        {
          paragraphe: [
            "What these rules mean for a site depends on the nature of its data, its publisher’s contracts and the host’s link to the law in question. Sovermap sees none of this.",
          ],
        },
        {
          paragraphe: [
            "A company may have at least one SecNumCloud-qualified offering. That does not mean that the site it hosts uses it: the qualification covers a service.",
          ],
        },
        {
          paragraphe: [
            "Each fact on this page is written as of the date of its source. The site does not follow what becomes of the texts it cites, such as the bill that the United States Congress passed in December 2026. Anything that has changed since is not shown here.",
          ],
        },
        {
          paragraphe: [
            "A dependency is not a fault. To see how Sovermap measures, and what each word means, read ",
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
      "18 U.S.C. § 2713, added by Public Law 115-141, division V, 23 March 2018, on law.cornell.edu. Public Law 119-87 of 30 April 2026, section 1, which amends section 403 of the 2008 law, on govinfo.gov. 50 U.S.C. § 1881a, note, on law.cornell.edu.",
    ],
    [
      "Congressional Research Service, note LSB11444 “The Impact of FISA Section 702’s Repeal”, 22 June 2026, copy on everycrsreport.com.",
    ],
    [
      "Nextgov, 16 December 2026, “House passes bill to extend key FISA program through June”. Associated Press, 16 December 2026, “House approves short-term extension of divisive national security surveillance measure”, copy on wsls.com. ",
      "United States Congress, bill S. 1353 as passed by both chambers, section 2, and its status as of 31 December 2026 (votes, signature), on govinfo.gov. White House, announcement of the bills signed, 30 December 2026, on whitehouse.gov. Office of the Director of National Intelligence, press release of 21 December 2026 on the FISC decision, on intelligence.gov. US Treasury, “Judgment Fund” page, on fiscal.treasury.gov.",
    ],
    [
      "Regulation (EU) 2016/679, known as the GDPR, Article 48. European Data Protection Board, Guidelines 02/2024 on Article 48, version 2.1, adopted on 4 June 2025, on edpb.europa.eu.",
    ],
    [
      "Regulation (EU) 2023/2854, known as the Data Act, Articles 29 and 31, on eur-lex.europa.eu. European Commission, “Data Act explained” and the page on the Data Act, updated on 27 November 2026, on digital-strategy.ec.europa.eu. Arcep, press release “Liberté de choix des services cloud pour les entreprises clientes”, 2 July 2026, on arcep.fr.",
    ],
    [
      "Court of Justice of the European Union, press release No. 106/25 of 3 September 2025 on the judgment of the General Court in case T-553/23, on curia.europa.eu. It cites the judgments C-362/14 of 2015 and C-311/18 of 2020 that invalidated the two earlier decisions. It also cites Commission Implementing Decision (EU) 2023/1795 of 10 July 2023, and Executive Order 14086 of 7 October 2022.",
    ],
    [
      "WilmerHale, “European Court of Justice to Review Challenge to EU-U.S. Data Privacy Framework”, 1 December 2025, on wilmerhale.com, for the appeal C-703/25 P.",
    ],
    [
      "Assemblée nationale, the National Assembly, report No. 3054 of 8 July 2026, volume I, committee of inquiry on structural dependencies and systemic vulnerabilities in the digital sector, on assemblee-nationale.fr.",
    ],
    [
      "Assemblée nationale, report No. 2522 of 25 February 2026, law committee, on the bill that would add an Article 31-1 to loi n° 2024-449, on assemblee-nationale.fr.",
    ],
    [
      "Banque des Territoires, article on the six public consortiums (GIPs) brought under SecNumCloud and the definition of sensitive data, 16 April 2026, on banquedesterritoires.fr.",
    ],
    [
      "DINUM, “Cloud au centre” policy, rule R9, on numerique.gouv.fr. ANSSI, qualification decision No. 3395/ANSSI/SDE/NP of 31 July 2026, and its catalogue of certified, qualified and approved products and services, edition of 17 December 2026, on messervices.cyber.gouv.fr.",
    ],
    [
      "Sénat, the Senate, report No. 830, session 2024-2025, volume I, committee of inquiry on public procurement, 8 July 2025, on senat.fr.",
    ],
    [
      "Synergy Research Group, “European Cloud Providers’ Local Market Share Now Holds Steady at 15%”, 24 July 2025, on srgresearch.com.",
    ],
    [
      "European Commission, market investigations into cloud computing under the Digital Markets Act, pages of 18 November 2025 and 25 June 2026, on digital-markets-act.ec.europa.eu. Press release IP/26/2704, 8 December 2026, on europa.eu.",
    ],
    [
      "Federal Register, volume 90, No. 28, 12 February 2025, pages 9369 to 9373, presidential Executive Order 14203 of 6 February 2025, on govinfo.gov. ",
      "US Treasury, OFAC, notice of 9 October 2026, “International Criminal Court Designation and General Licenses”, on ofac.treasury.gov.",
    ],
    [
      "United States Trade Representative, or USTR, 2026 National Trade Estimate Report on Foreign Trade Barriers, 31 March 2026, chapter on the European Union, on ustr.gov.",
    ],
    [
      "Présidence de la République, Franco-German summit on European digital sovereignty, Berlin, 18 November 2025, on elysee.fr.",
    ],
    [
      "European Commission, proposal COM(2026) 502, Cloud and AI Development Act, 3 June 2026, on digital-strategy.ec.europa.eu. European Parliament, Legislative Train, file 2026/0138(COD), as of 20 November 2026, on europarl.europa.eu.",
    ],
    ["European Union Institute for Security Studies, brief “Technical is political”, November 2025, on iss.europa.eu."],
    [
      "CISPE, “Europe Takes a Tentative Step Towards Strategic Autonomy”, 4 June 2026, on cispe.cloud. CCIA, “Discriminatory EU Cloud and AI Development Act Risks Severe Market Fragmentation”, 3 June 2026, on ccianet.org. AmCham EU, “Cloud and AI Development Act”, position paper of 7 October 2026.",
    ],
  ],
  revision: REVISION,
});

/** The credits: sections of the page of the sources. */
const SECTIONS_CREDITS: readonly Section[] = [
  {
    titre: "The code",
    ancre: "credits",
    blocs: [{ paragraphe: ["The code is published under the EUPL 1.2 licence."] }],
  },
  {
    titre: "The fonts",
    blocs: [
      {
        paragraphe: [
          "The fonts are served by the site itself, along with their licences. All of them are under the SIL Open Font License 1.1.",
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
        paragraphe: ["Here is the free software that the site and the collection depend on, each with its licence:"],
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
            "It is measured as every public site’s is: through the DNS only, then with the method’s tables. Those tables give each address’s network, according to IPtoASN, each network’s company and each company’s headquarters.",
          ],
        },
        {
          termes: true,
          liste: [
            [
              "Name servers: two of Cloudflare’s servers, ",
              { valeur: "addyson.ns.cloudflare.com" },
              " and ",
              { valeur: "ned.ns.cloudflare.com" },
              ". They are on the network AS13335 of Cloudflare, Inc., headquartered in the United States. The zone is signed (DNSSEC).",
            ],
            [
              "Site: sovermap.com and www.sovermap.com answer from two addresses, ",
              { valeur: "216.198.79.1" },
              " and ",
              { valeur: "64.29.17.1" },
              ". IPtoASN assigns them to the network AS16509 of Amazon.com, Inc., headquartered in the United States. The method therefore files the site under Amazon.",
            ],
            [
              "The site’s host: Vercel Inc., headquartered in the United States. It hosts the site and serves it from these addresses, but the method does not see it. US law (18 U.S.C. § 2713, CLOUD Act) may require it to disclose data it holds, even outside the United States. The site’s server functions run in Paris.",
            ],
            [
              "Incoming mail: Cloudflare routes the messages written to the site’s addresses (from ",
              { valeur: "route1.mx.cloudflare.net" },
              " to ",
              { valeur: "route3.mx.cloudflare.net" },
              "), on the same network AS13335.",
            ],
            [
              "Outgoing mail: it leaves through Brevo SAS, headquartered in France. The zone publishes its two signing keys (DKIM). They are aliases to Brevo: ",
              { valeur: "brevo1._domainkey" },
              " and ",
              { valeur: "brevo2._domainkey" },
              ".",
            ],
            [
              "Certificates: only one authority has the right to issue them for sovermap.com, the one named in the zone’s CAA records. It is Let’s Encrypt (",
              { valeur: "letsencrypt.org" },
              ").",
            ],
            ["Domain name: registered with Cloudflare, Inc., its registrar."],
            [
              "Data and collection, outside this chain: they are at GitHub, which belongs to Microsoft Corporation, headquartered in the United States.",
            ],
            ["In your browser: nothing but the site itself. No font, no script, no image comes from another domain."],
          ],
        },
      ],
    },
  ],
  sources: [
    ["The measurement: the DNS answers of two resolvers, 1.1.1.1 and 8.8.8.8, validated by DNSSEC, and IPtoASN."],
    [
      "The method’s tables of networks and companies. For Amazon.com, Inc. and Cloudflare, Inc., they cite their registry and their documents.",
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
        { paragraphe: ["For each domain on the reference list, Sovermap shows:"] },
        {
          liste: [
            ["Whether it answers, and its name servers."],
            ["Its addresses, and the network they belong to."],
            [
              "The operator of that network (a company or a public body), its ultimate parent company and the country of each one’s headquarters.",
            ],
            [
              "Whether a content delivery network (CDN) stands in front of the site, serving it from servers of its own.",
            ],
            ["Overall figures, and the changes confirmed day after day."],
          ],
        },
        { paragraphe: ["It does not show:"] },
        {
          liste: [
            ["Where the servers physically are."],
            ["Where users’ data is stored."],
            ["The state’s internal systems."],
            ["Whether a site complies with the law."],
            ["Which cloud service a site uses, or whether it is SecNumCloud-qualified: the DNS does not show it."],
            ["The origin host of a site placed behind a CDN. It is marked “not observable”."],
          ],
        },
        {
          paragraphe: [
            "The site’s question, “Who hosts the French state?”, is meant in the everyday sense: who serves its sites to visitors. When a CDN stands in front of a site, the CDN is what serves it. The origin host, behind it, cannot be observed from outside. So Sovermap writes “delivered by”, not “hosted by”.",
          ],
        },
        {
          paragraphe: [
            "A dependency is not a fault. Sovermap never judges whether a choice is lawful, because the rules depend on how sensitive the data is, and it does not see that data. The ",
            { lien: "What is at stake", vers: "/en/pourquoi-ca-compte" },
            " page quotes the laws.",
          ],
        },
        {
          paragraphe: [
            "Blue means one thing only: the reference headquarters is outside the European Union. The colour is always repeated in words.",
          ],
        },
      ],
    },
    {
      titre: "What is measured",
      blocs: [
        {
          paragraphe: [
            "Sovermap starts from the official list of public-sector domain names, published by the French administration. Other open sources add to it. Internal or technical names (interministerial network, pre-production, acceptance testing, tools) are neither measured nor displayed.",
          ],
        },
        {
          paragraphe: [
            "In the figure, each registered domain counts only once, by its web name: ",
            { valeur: "www." },
            " if it answers, otherwise the domain itself.",
          ],
        },
        { paragraphe: ["The figure on the home page covers French government sites. They come in three groups:"] },
        {
          liste: [
            ["The domains under ", { valeur: ".gouv.fr" }, "."],
            ["Those of the state’s offices and bodies listed by DILA’s Référentiel and by SIG’s Observatoire."],
            [
              "Those of state agencies and of public higher education institutions (list of the Ministry of Higher Education).",
            ],
          ],
        },
        {
          paragraphe: [
            "Their number for the day is on the ",
            { lien: "Data quality", vers: "/en/qualite" },
            " page. Not all of them have a site that answers, name servers of their own, or email: each figure therefore says how many domains it covers. The figure limited to the domains under ",
            { valeur: ".gouv.fr" },
            " is published next to the one on the home page.",
          ],
        },
      ],
    },
    {
      titre: "The chain of layers",
      blocs: [
        {
          paragraphe: [
            "The measurement follows a chain, from a site’s name to the country of a headquarters. Each step is a layer.",
          ],
        },
        {
          liste: [
            ["The domain."],
            ["Its name servers, which answer for it in the DNS."],
            ["Its addresses, and the chain of its aliases. An alias is a name that points to another name."],
            ["The network that announces each address, established by two independent sources."],
            [
              "The operator of that network, a company or a public body. The address registry names its holder. A second source is needed to confirm the link: a business register, a page where the company itself says who it is, or the addresses it publishes.",
            ],
            [
              "Its ultimate parent company, at the very top of the chain of ownership. It is looked up with GLEIF, which manages the global identifiers of companies (LEI), then in an official register or the group’s annual report.",
            ],
            [
              "The country of each one’s headquarters. A site depends on a headquarters outside the European Union if the company that serves it, or its ultimate parent company, is based there. Its category follows the farther of the two: that is the reference headquarters.",
            ],
            [
              "SecNumCloud: does the company have at least one qualified offering? This does not mean that the site uses it.",
            ],
            [
              "The CDN in front of the site. It is recognised by an alias, by its official list of addresses or by its network. Its operator is the company named in its documents. Here too, it takes a second source to confirm.",
            ],
            ["The domain’s email. It does not count in the figure on the home page."],
          ],
        },
      ],
    },
    {
      titre: "The levels of proof",
      blocs: [
        {
          termes: true,
          liste: [
            ["Confirmed: for each layer, at least two independent sources agree."],
            ["Independent: two sources that come neither from the same issuer nor from the same database."],
            ["Probable: only one source says it, and no other says the opposite."],
            [
              "Undetermined: the sources are missing or contradict each other. The disagreement is shown, and so is the reason, when the collection knows it. The share of “undetermined” is published every day.",
            ],
            [
              "Parent company not found: the company that serves the site is known, but a search has not found its parent company.",
            ],
            ["Does not answer: a name, a name server or a mail server gave no answer that day."],
          ],
        },
        {
          paragraphe: [
            "A resolver is a server that looks up answers in the DNS. Every day, all French government domains are measured a second time by a European control resolver, Quad9. The others take turns, once every 33 days. Between two turns, another public resolver, Cloudflare, can give a second opinion. The measurement of a name is “confirmed” when both resolvers see the same companies. When the answer already comes from Quad9 (the fallback, below), the name has no such second opinion that day.",
          ],
        },
        {
          paragraphe: [
            "To say who owns a company, the company and its group count as one source only. At least one other must come from outside: an authority’s decision, another group’s accounts, or an official register that itself establishes the ownership. What the company declares to that register does not count. Nor do audited accounts: the auditor gives an opinion on the accounts as a whole, not on this link.",
          ],
        },
        {
          paragraphe: [
            "When the parent company is not found, Sovermap shows the company’s country, and the date of the search if it is known. The site is then counted apart, and not mixed with the “undetermined”. One exception: if the company itself is headquartered outside the European Union, the site is counted as outside the EU. But the company is placed in no country, even if its headquarters is known: its parent company could be elsewhere.",
          ],
        },
        {
          paragraphe: [
            "What does not answer is never “undetermined”. A web name that does not answer is counted apart, outside the total on which the home page’s figure is based. A server that does not answer is left out of its layer’s result. If none of a domain’s servers answered, the domain is counted apart in that layer.",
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
              "On a day when a list or the method changes, the log keeps only the changes of operator that we are sure of. The website, its name servers or its email must have changed both network and company, and the new answer must have been seen two days running.",
            ],
            [
              "If more than 2% of the measured domains change result from one day to the next, nothing is published. The previous day’s data stays on display.",
            ],
            ["Control domains, whose behaviour is known, are checked at each collection."],
            ["If more than 2% of the domains fail and the control resolver does not confirm it, nothing is published."],
          ],
        },
        {
          paragraphe: [
            "The collection has its own resolver. When it does not answer for a domain, the collection asks Quad9 the same questions before counting a failure. This is the fallback. Quad9’s answer is kept, along with its path: “quad9” on the site’s profile and in the open data, instead of “knot-local”, the collection’s own resolver. But when Quad9 answers that the name does not exist, its answer is never kept, because that is how it blocks some domains.",
          ],
        },
        {
          paragraphe: [
            "This fallback is limited. Quad9 is asked about at most 800 of these domains in each half of the collection. The fallback also stops for ten minutes when ten domains in a row get no answer. Beyond that, a failing domain is counted as failed at once. If 15% of the last 1,000 domains measured still fail after this fallback, the collection pauses for ten minutes. The third time in a row, or the first time after three pauses in one day, it stops. Its measurements are then not published.",
          ],
        },
        {
          paragraphe: [
            "The measurement is polite: its rate is limited, and it sends no request to the measured sites. When Sovermap downloads its sources, it says who it is. The aim is never to exceed 10 queries per second to any one server. A version of the collection is accepted only if, when tested, it keeps within a slightly wider limit. No server then gets more than 15 queries in one second, and at most one second goes above 10 (or 0.1% of the seconds, if that is more).",
          ],
        },
        {
          paragraphe: [
            "Some days go beyond that limit. Every day, the collection’s overruns are published in the open data, then examined. They include the queries that the resolver sends of its own accord, for its DNSSEC validation for example.",
          ],
        },
      ],
    },
    {
      titre: "Redoing a measurement by hand",
      blocs: [
        { paragraphe: ["A single command gives a site’s address:"] },
        {
          liste: [
            ["On Windows: ", { valeur: "Resolve-DnsName -Name www.impots.gouv.fr -Server 9.9.9.9" }],
            ["On macOS or Linux: ", { valeur: "dig www.impots.gouv.fr @9.9.9.9" }],
          ],
        },
        {
          paragraphe: [
            "In expert mode, each hosting profile gives the three commands of its domain: the website, the name servers and email.",
          ],
        },
      ],
    },
    {
      blocs: [{ paragraphe: ["Version of the method: 0.7."] }],
    },
  ],
  sources: [
    [
      "The detailed method, in ",
      { lien: "Sovermap’s public repository", vers: `${DEPOT}/blob/main/docs/methode.md`, langue: "fr" },
      " (in French).",
    ],
  ],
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
            "). You can reach the publisher at ",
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
            "One exception comes from its host, Vercel: a visitor mistaken for a bot may be shown a challenge. If the visitor passes it, Vercel keeps a technical security cookie in that browser, a “challenge session”. According to the documentation of Vercel’s firewall, it is valid for one hour and tied to that browser. Sovermap does not read this cookie.",
          ],
        },
        {
          paragraphe: [
            `The rule that applies is Article 82 of the loi Informatique et Libertés (the French Data Protection Act). It exempts from consent what is strictly necessary for an online communication service expressly requested by the user. The CNIL, the French data protection authority, gives examples on its page “Cookies et traceurs${NBSP}: que dit la loi${NBSP}?”. They include the trackers that ensure the security of an authentication mechanism, `,
            { citation: "for example by limiting robotic or unexpected access attempts" },
            // The CNIL's words are French: the page keeps its French title, and the quotation says it is translated.
            " (our translation).",
          ],
        },
      ],
    },
    {
      titre: "The host’s technical logs",
      blocs: [
        {
          paragraphe: [
            "Like any host, Vercel Inc. records, for each request, the visitor’s IP address, browser and time. These logs serve to run and protect the site. The publisher is responsible for them. Vercel acts on the publisher’s behalf, as a processor within the meaning of the GDPR.",
          ],
        },
        {
          paragraphe: [
            "Vercel’s terms also allow it to use the data its service generates, its logs included. It may do so during and after the contract, “for any business purposes in its sole discretion”. It may disclose them only in aggregate or de-identified form. These terms say that it processes personal data as a controller or as a processor, as applicable.",
          ],
        },
        {
          paragraphe: [
            "Its privacy notice applies to what it processes as a controller. Among the information it receives from its customers, the notice lists the IP address of visitors to their sites. It excludes what Vercel processes on a customer’s behalf: that customer’s own notice then applies. For this site, that is this page.",
          ],
        },
        {
          termes: true,
          liste: [
            [
              "Legal basis: the publisher’s legitimate interest in running and protecting the site (GDPR, Article 6(1)(f)).",
            ],
            [
              "Retention: according to Vercel’s documentation, updated on 28 August 2026, its dashboard shows one hour of runtime logs for this site. Neither its terms, nor its privacy notice, nor its data processing addendum gives a period for keeping these logs. That addendum, updated on 17 March 2026, says it applies to the Pro and Enterprise plans.",
            ],
            [
              "Transfer: Vercel Inc. has its headquarters in the United States (440 N Barranca Avenue #4133, Covina, CA 91723). Its privacy notice states that it complies with the EU-U.S. Data Privacy Framework, the subject of the European Commission’s adequacy decision (EU) 2023/1795. The General Court of the EU upheld this decision. An appeal against its judgment has been brought before the Court of Justice (case C-703/25 P). US law (18 U.S.C. § 2713, CLOUD Act) may require Vercel Inc. to disclose data it holds, even outside the United States.",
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
              "A GitHub issue is public: anyone can read it. Do not write any personal data in it. The privacy statement of GitHub, Inc. applies to it, and says that GitHub complies with the EU-U.S. Data Privacy Framework. Issues are used to correct the site (legitimate interest, GDPR, Article 6(1)(f)). They stay public until they are deleted. You can ask for their deletion at ",
              { valeur: CONTACT },
              ".",
            ],
            [
              "Messages written to ",
              { valeur: CONTACT },
              " or to ",
              { valeur: CONTACT_SECURITE },
              " go through Cloudflare, Inc., which routes the email. It forwards them to the publisher’s mailbox, with an email provider established in the United States. They are used only to handle the request: a correction, a flaw. The legal basis is the publisher’s legitimate interest in keeping the site accurate and secure (GDPR, Article 6(1)(f)). These messages are kept for one year at most. Cloudflare and this provider state that they comply with the EU-U.S. Data Privacy Framework.",
            ],
            [
              "The site’s replies go out from ",
              { valeur: CONTACT },
              " through Brevo SAS, a company established in Paris. It sends them on the publisher’s behalf, as a processor within the meaning of the GDPR: the recipient’s address and the message pass through it. Its terms say that it hosts the data with OVH, in France, and with Google Cloud, in the European Union. They also say that it uses Cloudflare, as a content delivery network and firewall. That transfer relies, they say, on the EU-U.S. framework and on standard contractual clauses. They give no period for keeping the sending logs.",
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
            "The data measured concerns organisations and companies, not people. A few fields may contain personal data: in the DNS, an administrator’s email address (SOA record), and in the address registries, the contacts. They are never kept.",
          ],
        },
      ],
    },
    {
      titre: "Your rights",
      blocs: [
        {
          paragraphe: [
            "You can request access to your data, its rectification, its erasure or the restriction of its processing. You can also object to that processing. These rights come from the GDPR (Articles 15 to 21). To use them, write to ",
            { valeur: CONTACT },
            ". You can also lodge a complaint with the CNIL (GDPR, Article 77).",
          ],
        },
      ],
    },
  ],
  sources: [
    [
      "Regulation (EU) 2016/679 (GDPR): Articles 6, 13, 15 to 21, 28 and 77, and Chapter V. Implementing Decision (EU) 2023/1795.",
    ],
    [
      "Loi n° 78-17, Article 82 (cookies and trackers). The CNIL’s guidelines, délibération n° 2020-091 du 17 septembre 2020.",
    ],
    [
      "Vercel: its terms (updated on 19 October 2026, § 4, § 11.1 and § 11.4) and its privacy policy (“Privacy Notice”, updated on 1 June 2026).",
    ],
    [
      "Vercel: its data processing addendum (updated on 17 March 2026) and its documentation of logs (updated on 28 August 2026).",
    ],
    [
      "Cloudflare’s privacy policy (effective 4 November 2025) and GitHub’s privacy statement (effective 27 April 2026).",
    ],
    [
      "Notice of appeal C-703/25 P, Official Journal of the European Union, C/2025/6610 of 22 December 2025 (against the General Court’s judgment T-553/23 of 3 September 2025).",
    ],
    [
      "Brevo: its legal notice, its privacy policy and its general terms and conditions (version of 1 October 2025). These terms include its data processing agreement and the list of its sub-processors.",
    ],
  ],
  // 30/11/2026: as the French: what Vercel's documents say of the logs. 01/12/2026: as the
  // French: the publisher named on the legal notice, Brevo. 03/12/2026: the firewall's settings and the plan's
  // budget leave the page.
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
            "The register is in ",
            { lien: "Sovermap’s public repository", vers: `${DEPOT}/blob/main/docs/sources.md`, langue: "fr" },
            " (in French). Each entry describes one source: its producer, its address and what Sovermap takes from it. It quotes the licence or the terms word for word. It also gives the source’s limits, its attribution, its robots.txt file and the decision taken.",
          ],
        },
        {
          paragraphe: [
            "A new source, or a change of decision, enters the register first, before any use. The robots.txt file tells robots what a site allows them to read. It is read before any other request to that site. Sovermap never gets around an anti-bot protection: a file closed to bots is never downloaded by a program.",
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
              "Retained for checks only: it serves to verify, never to classify on its own. Nothing from it is republished.",
            ],
            ["Set aside, sometimes for now: it is not used. Its entry says why, and what it would take to reopen it."],
            ["Pending: it requires a contact address or another step before any use."],
          ],
        },
      ],
    },
    {
      titre: "The day’s sources and the attributions",
      blocs: [
        {
          paragraphe: [
            "The page ",
            { lien: "Open data", vers: "/en/donnees#sources-du-jour" },
            " gives the date of each download, then the attributions that the licences require.",
          ],
        },
      ],
    },
    ...SECTIONS_CREDITS,
  ],
  sources: [["Sovermap’s register of sources, and the licences of the site’s dependencies and fonts."]],
  revision: REVISION,
});

/**
 * The legal notice, as the French one: the publisher and
 * director of the publication, a private individual publishing as a non-professional, named here and on the French
 * page only (the name comes from the server's environment, lib/editeur-nom.ts, never from the repository); their
 * address and telephone private (LCEN, article 1-1, II), their identity held by the host; the host, the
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
              `${nom === null ? "Their name, address and telephone number are not published" : "Their address and telephone number are not published"}. This is allowed by Article 1-1, II, of the loi pour la confiance dans l’économie numérique (the French law on confidence in the digital economy). It applies to a person who publishes a site in a non-professional capacity. There is one condition: that person must have given their host their personal identification details. The publisher’s (surname, first names, home address and telephone number) have been given to the host, Vercel. They are recorded in the account that hosts the site.`,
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
              `${HEBERGEUR.nom}, ${HEBERGEUR.adresseAnglaise}. Telephone: ${HEBERGEUR.telephone}. This is the number Vercel publishes on its copyright policy page.`,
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
              ", or to the host, which forwards it to the director without delay. It must be made within three months of the message in question being put online. The reply is published within three days of its receipt, following that message or accessible from it. The ",
              { lien: "Report an error", vers: "/en/corrections" },
              " page says how to make the request.",
            ],
          },
        ],
      },
    ],
    sources: [
      [
        "Loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique, Article 1-1 (I, II and III), version in force, on Légifrance.",
      ],
      ["Décret n° 2007-1527 du 24 octobre 2007 (online right of reply)."],
      [
        "Vercel: its privacy policy (updated on 1 June 2026), its terms (updated on 19 October 2026) and its copyright policy page (vercel.com/legal/dmca-policy).",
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
          "The next questions count every French government site that answers, a larger number. The ",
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
          " also counts name servers and email, for all public bodies, so its totals are larger. It lists these operators. Each operator’s page lists its domains.",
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
          ". Every measured domain has its own page, its hosting profile: in English for French government sites, in French only for the others. It says which operator serves the site, who owns that operator, and where both have their headquarters. Each fact comes with its source and, where it applies, its date or its level of proof. A site that is not on the open lists Sovermap uses has no profile.",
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
          "What it means for a site therefore depends on the data its operator holds. Sovermap does not see that data, so it cannot say whether a site is affected. The ",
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
          "There is no single definition, and Sovermap adopts none. Most often, the term means a cloud whose provider is subject to European or French law only. The idea is that no foreign law could require it to hand over data.",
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
          "Anyone can repeat the measurement by hand: the ",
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
    ["Sovermap’s published data, as of ", { donnee: "jour" }, " (", { lien: "Open data", vers: "/en/donnees" }, ")."],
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
            "Copy the reference from the day’s data file, word for word (it is in French, whatever the language of your text):",
          ],
        },
        { liste: [[{ donnee: "reference" }]] },
        {
          paragraphe: [
            "It gives the source, the date of the published data and the licence, as the Licence Ouverte 2.0 asks. Your text must not suggest that Sovermap, or the producers of its sources, endorse your work. The files themselves are on the page ",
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
            "A page: its title, “Sovermap”, the date of the data it shows and its address. At the foot of each hosting profile, and of each page of a ministry, an operator or a country, “Cite this page” gives that form ready-made.",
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
            "Sovermap gives the countries where the operator and its parent company are headquartered, never where the servers are. Write “served by a company or a body headquartered in that country”, not “hosted in that country”.",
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
      "The day’s data file, ",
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
