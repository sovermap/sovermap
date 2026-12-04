#!/usr/bin/env node
// A stand-in for `date -u`, for the test of the « jour » step of collecte.yml (tests/collecte-jour.test.ts): a clock that
// stands still at MAINTENANT (an ISO instant), for `+%F`, `+%s`, `+%H%M`, `+%Y-%m-%dT%H:%M:%SZ`, and `-d <instant> +%s`. Any other use is an error.
const args = process.argv.slice(2);
const maintenant = new Date(process.env["MAINTENANT"] ?? "");
const deux = (n) => String(n).padStart(2, "0");
const d = args.indexOf("-d");
if (d >= 0 && args[d + 1] !== undefined && args.includes("+%s"))
  console.log(String(Math.floor(Date.parse(args[d + 1]) / 1000)));
else if (args.includes("+%s")) console.log(String(Math.floor(maintenant.getTime() / 1000)));
else if (args.includes("+%Y-%m-%dT%H:%M:%SZ")) console.log(maintenant.toISOString().slice(0, 19) + "Z");
else if (args.includes("+%F")) console.log(maintenant.toISOString().slice(0, 10));
else if (args.includes("+%H%M")) console.log(deux(maintenant.getUTCHours()) + deux(maintenant.getUTCMinutes()));
else {
  console.error(`date : appel inconnu : ${args.join(" ")}`);
  process.exit(9);
}
