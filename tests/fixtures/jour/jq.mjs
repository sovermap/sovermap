#!/usr/bin/env node
// A stand-in for `jq`, for the three filters of the « jour » step of collecte.yml (tests/collecte-jour.test.ts).
import { readFileSync } from "node:fs";

const filtre = process.argv.slice(2).filter((a) => a !== "-r")[0];
const entree = JSON.parse(readFileSync(0, "utf8"));
if (filtre === '.date // ""') console.log(entree.date ?? "");
else if (filtre === "length") console.log(String(entree.length));
else if (filtre === 'map(.createdAt) | max // ""') {
  const dates = entree.map((x) => x.createdAt);
  console.log(dates.length === 0 ? "" : dates.reduce((a, b) => (a > b ? a : b)));
} else {
  console.error(`filtre jq inconnu : ${filtre}`);
  process.exit(9);
}
