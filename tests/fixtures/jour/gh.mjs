#!/usr/bin/env node
// A stand-in for `gh`, for the test of the « jour » step of collecte.yml (tests/collecte-jour.test.ts): it answers from
// the scenario file named by SCENARIO, and emulates only the calls the step makes. A call it does not know is an error.
import { readFileSync } from "node:fs";

const scenario = JSON.parse(readFileSync(process.env["SCENARIO"] ?? "", "utf8"));
const args = process.argv.slice(2);
const valeur = (nom) => {
  const i = args.indexOf(nom);
  return i < 0 ? undefined : args[i + 1];
};
const inconnu = () => {
  console.error(`appel inconnu : ${args.join(" ")}`);
  process.exit(9);
};

if (args[0] === "api") {
  if (!String(args[1]).includes("contents/etat.json")) inconnu();
  else if (scenario.publie === null) {
    console.error("gh: Not Found (HTTP 404)");
    process.exit(1);
  } else console.log(Buffer.from(JSON.stringify({ date: scenario.publie })).toString("base64"));
} else if (args[0] === "cache" && args[1] === "list") {
  const prefixe = valeur("--key") ?? "";
  const jq = valeur("--jq") ?? "";
  // `--limit` cuts the list as the real one does (30 by default): a prefix shared with past days would push the day's marks out.
  const liste = scenario.caches.filter((c) => c.key.startsWith(prefixe)).slice(0, Number(valeur("--limit") ?? "30"));
  const env = process.env;
  // Without `--jq`, the raw list (« --json key,createdAt »): the step « depart » of the job « alerter » reads it.
  if (jq === "") console.log(JSON.stringify(liste));
  else if (jq === "length") console.log(String(liste.length));
  else if (jq === ".") console.log(JSON.stringify(liste));
  else if (jq.startsWith('map(select(.key | contains("-moitie2-") | not))'))
    console.log(JSON.stringify(liste.filter((c) => !c.key.includes("-moitie2-"))));
  else if (jq.startsWith("map(select(.key == env.CLE)) | length"))
    console.log(String(liste.filter((c) => c.key === env["CLE"]).length));
  else if (jq.startsWith('map(select(.key | contains("-" + env.SHA + "-")))')) {
    const gardees = liste
      .filter((c) => c.key.includes(`-${env["SHA"]}-`))
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    console.log(gardees.length === 0 ? "" : gardees[gardees.length - 1].key);
  } else {
    console.error(`filtre jq inconnu : ${jq}`);
    process.exit(9);
  }
} else if (args[0] === "run" && args[1] === "list") {
  // The runs of the collection, as the scenario gives them (« gh run list --json createdAt,event »).
  console.log(JSON.stringify(scenario.executions ?? []));
} else inconnu();
