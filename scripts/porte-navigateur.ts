// npm run porte:navigateur [-- --arriere-plan]
// Prints the script that asks the production door's list in a browser tab of the site (scripts/lib/porte-navigateur.ts).
// Use: open the site (production or a preview) in Edge, run this script in the tab with Claude in Chrome's JavaScript
// tool, and read its result: green only when `checkpoint` is null and both `ecarts` (the door's list) and `pareFeu`
// (the requests that the firewall's permanent rule must refuse; one problem each where it does not apply) are empty.
// « --arriere-plan »: the script runs in the background of the tab (the list lasts about a minute, longer than the
// tool waits) and leaves its result in window.__porte, read afterwards with « JSON.stringify(window.__porte) ».
import { enArrierePlan, scriptNavigateur } from "./lib/porte-navigateur";

const script = scriptNavigateur();
process.stdout.write(`${process.argv.includes("--arriere-plan") ? enArrierePlan(script) : script}\n`);
