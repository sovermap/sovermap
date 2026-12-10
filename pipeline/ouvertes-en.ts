// The English words of the open data's Table Schema (F.15 of chantier 4): the descriptions stay in French in
// `description`, and each field and each resource carries its English translation in `description_en`. One entry for
// every field of pipeline/ouvertes.ts: a test refuses a field without its English description.

export const DESCRIPTIONS_EN: Record<"domains" | "operators" | "ministries" | "countries", Record<string, string>> = {
  domains: {
    domain: "The registered domain.",
    state_scope: "True if the domain is in the “State” scope.",
    state_reasons: "The reasons why it entered the “State” scope, separated by “;” (gouv.fr, dila, sig, mesr).",
    web_name: "The web name measured for the domain (www. if it answers, otherwise the domain).",
    web_status:
      "The state of the web name's measurement: ok (it answers with addresses), nxdomain (the name does not exist), nodata (it exists, without an address) or echec (no sure answer after the retries).",
    roles:
      "For each known operator of the web name, in the order of the following fields, hosted_by or delivered_by (delivered by a CDN), separated by “;”; empty when no operator is established.",
    operators:
      "The keys of the known operators that serve the web name, companies or public bodies, separated by “;” (see sovermap-operators): a CDN first, then the hosts.",
    operator_names: "Their names, in the same order, separated by “;”.",
    operator_countries:
      "The countries of their headquarters (ISO 3166-1 alpha-2 codes), in the same order, separated by “;”.",
    parents:
      "The keys of their ultimate parent companies, in the same order, separated by “;”; an empty element when it is not established.",
    parent_countries:
      "The countries of the headquarters of these parent companies, in the same order, separated by “;”; an empty element when the parent company is not established.",
    retained_countries:
      "The countries of their retained headquarters (for each one, the farther of its own headquarters and its ultimate parent company's: decision of ARRÊT 2, method 0.3), in the same order, separated by “;”; an empty element when it is not established (parent company unknown).",
    unknown_networks: "The number of networks (AS) of the web name whose operator is not in Sovermap's referentials.",
    category:
      "The category of the web layer, by the rule of the figure (D1 as modified by C2-4, method 0.3): the farthest among the retained headquarters of its operators (for each one, the farther of its own headquarters and its ultimate parent company's): france, eu_outside_france (European Union outside France), europe_outside_eu, outside_europe or undetermined.",
    outside_eu:
      "True if at least one operator of the web layer has its headquarters, or its ultimate parent company has its own, outside the European Union (rule C2-4, method 0.3); empty if it is not determined.",
    level: "The level of confidence: confirmed (two sources per layer), probable (one source) or undetermined.",
    undetermined_reason:
      "Why the category of the web layer is undetermined (method 0.4): parent_not_found (the company is known, its parent company was searched for and not found), operator_unknown (a network is linked to no company), addresses_incomplete, no_address, resolvers_disagree or too_few_sources; empty when it is determined or when the web name does not answer.",
    cdn: "The delivery network placed in front of the site, if there is one.",
    nameservers_category: "The same category, for the domain's name servers.",
    mail_category: "The same category, for the domain's mail.",
    ministries:
      "The identifiers of the ministries or services of the DILA's Référentiel that link the domain, separated by “;”.",
    last_change: "The day of the last change of its page on the site.",
    web_resolution_path:
      "The path by which the answer of the web name arrived: knot-local (the collection's own resolver, which queries the authoritative servers itself) or quad9 (the public resolver Quad9, queried when the first one failed for this domain, instead of stopping the collection). An answer from quad9 has no second producer that day: the level “confirmed” only comes to it from an earlier agreement.",
    zone_resolution_path:
      "The path by which the answers of the domain's zone (name servers, SOA, CAA, mail, SPF record) arrived: knot-local or quad9 (see web_resolution_path). The addresses of the name and mail servers and the expansion of the SPF record are always measured by the collection's resolver.",
    network_level:
      "The level of the web name's network layer (schema 4): confirmed (a second routing source agrees with the first for all its addresses), probable (a single source) or undetermined (the two contradict each other, or neither knows the address). The weakest level of its networks; empty if the web name has no network, or if its record was published before schema 4. It is the part of the level of confidence (level) that comes from this layer, except behind a CDN, where this layer plays no part in it; it makes it possible to replay a past day.",
  },
  operators: {
    operator: "The key of the operator, a company or a public body, in Sovermap's referentials.",
    name: "The name of the operator.",
    country: "The country of its headquarters (ISO 3166-1 alpha-2 code).",
    parent: "The key of its ultimate parent company; empty if it is not established.",
    parent_country: "The country of the headquarters of the ultimate parent company.",
    retained_country:
      "The country of its retained headquarters: the farther of its own and its ultimate parent company's (decision of ARRÊT 2); empty when it is not established (parent company unknown).",
    category: "The category of its retained headquarters (see sovermap-domains, field category).",
    chain:
      "The keys of the companies above it, from its direct parent to its ultimate parent company, separated by “;”.",
    domains: "The number of domains whose web name it serves that day.",
    state_domains: "Of which those in the “State” scope.",
  },
  ministries: {
    ministry: "The identifier of the ministry or service in the DILA's Référentiel.",
    name: "The name of the ministry or service.",
    domains: "The number of domains linked to it.",
    answering: "Of which those whose web name answers that day: the following three shares are counted among them.",
    outside_eu_confirmed: "Of which served from outside the EU, “confirmed”.",
    outside_eu_probable: "Of which served from outside the EU, “probable”.",
    undetermined:
      "Of which “undetermined”, whatever the reason (the headline figure counts apart those whose company is known and whose parent company was not found).",
  },
  countries: {
    country:
      "The country of an established retained headquarters (ISO 3166-1 alpha-2 code; see sovermap-operators, field retained_country).",
    domains:
      "The number of domains whose web name is served by at least one operator whose retained headquarters, established, is in this country (the farther of its own and its ultimate parent company's) (name servers and mail are not counted here).",
    state_domains: "Of which those in the “State” scope.",
  },
};

/** The resources' descriptions, in English. */
export const RESSOURCES_EN: Record<keyof typeof DESCRIPTIONS_EN, string> = {
  domains: "Each registered domain measured that day, layer by layer.",
  operators: "Each operator of Sovermap's referentials, company or public body, with its domains of the day.",
  ministries: "Each ministry or service that links domains, with its shares of the day.",
  countries: "Each country of a retained headquarters, with its domains of the day.",
};

/** The reasons of an undetermined verdict, as the open data writes them (English words). */
export const RAISONS_OUVERTES: Record<string, string> = {
  "mere-non-trouvee": "parent_not_found",
  "exploitant-inconnu": "operator_unknown",
  "adresse-incomplete": "addresses_incomplete",
  "hotes-muets": "all_hosts_silent",
  "sans-adresse": "no_address",
  desaccord: "resolvers_disagree",
  "sources-insuffisantes": "too_few_sources",
};
