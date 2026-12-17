// Writes lib/i18n/empreintes-fr.json: the fingerprints of the French texts, as they are once the English has been read
// against them (chantier 8, H.5). It runs the fingerprint test with the switch that makes it write the file, so that the
// fingerprints come from the same code as the test's (no other transpiler).
//   npm run i18n:empreintes
import { spawnSync } from "node:child_process";

const r = spawnSync("npx", ["vitest", "run", "tests/i18n-empreintes.test.ts"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, I18N_ECRIRE: "1" },
});
process.exit(r.status ?? 1);
