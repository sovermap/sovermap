// The Radiographies that the control of the production reads (scripts/probe-production.ts), one for each way the routing
// has of answering (lib/vues.ts): tests/a-l-index.test.ts holds each of them to its way, so that a list written again
// never turns the control red.

/** A site of the State under « .gouv.fr »: prepared at build in both languages. */
export const FICHE_PREPAREE = "impots.gouv.fr";

/** A site that people look for, under another name: prepared in French, rendered on demand in English. */
export const FICHE_PREPAREE_EN_FRANCAIS = "senat.fr";

/** Any other domain: rendered on demand in both languages. */
export const FICHE_A_LA_DEMANDE = "gouvernement.fr";
