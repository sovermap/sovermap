// The tables' versions are what tells a day of new rules from a day like the others: the collection compares them with the
// day before (pipeline/cli/collecter.ts, `regles`), then holds back from the journal every change that comes from the tables
// (pipeline/publication.ts, bilan). A table that classifies differently under the same version would fill the journal with
// changes that no site made. So what each table decides is written here, with its version, as a fingerprint: its titles, notes
// and reading dates are left out. When a line is red: raise the table's version if the published state already carries it
// (etat.json, versions.regles), then copy the line the test prints.
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import type { ReferentielCdn } from "@/pipeline/cdn";
import { chaineDepuisSociete, niveauSources, type ReferentielAs, type ReferentielSocietes } from "@/pipeline/societes";
import as from "@/referentiels/as-societes.json";
import cdn from "@/referentiels/cdn.json";
import plateformes from "@/referentiels/plateformes-tierces.json";
import societes from "@/referentiels/societes.json";

const table = societes as unknown as ReferentielSocietes;

const empreinte = (version: string, lignes: readonly unknown[]): string =>
  `${version} ${createHash("sha256")
    .update(
      lignes
        .map((l) => JSON.stringify(l))
        .sort()
        .join("\n"),
    )
    .digest("hex")
    .slice(0, 12)}`;

it("never lets a table classify differently under the same version", () => {
  expect({
    societes: empreinte(
      table.version,
      Object.keys(table.societes).map((cle) => {
        const { societe, mere, categorie, niveau, niveauSociete } = chaineDepuisSociete(cle, table);
        return [cle, societe?.pays, mere?.cle, categorie, niveau, niveauSociete];
      }),
    ),
    as: empreinte(
      as.version,
      Object.entries((as as unknown as ReferentielAs).as).map(([n, l]) => [n, l.societe, niveauSources(l.sources)]),
    ),
    cdn: empreinte(
      cdn.version,
      (cdn as unknown as ReferentielCdn).fournisseurs.map((f) => [
        f.id,
        f.societe,
        niveauSources(f.sources_societe ?? []),
        f.suffixes.map((s) => s.suffixe),
        f.as.map((a) => [a.numero, a.suffit_seul]),
        f.listes_plages?.map((l) => l.url),
      ]),
    ),
    plateformes: empreinte(plateformes.version, plateformes.domaines),
  }).toEqual({
    societes: "0.24 738c8e9811fc",
    as: "0.16 af5e2e381f8c",
    cdn: "0.4 f2c54ca1f340",
    plateformes: "2026-11-22 a42a91f14d08",
  });
});
