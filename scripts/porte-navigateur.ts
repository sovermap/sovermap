// npm run porte:navigateur
// Prints the script that asks the production door's list in a browser tab of the site (scripts/lib/porte-navigateur.ts).
// Use: open the site (production or a preview) in Edge, run this script in the tab with Claude in Chrome's JavaScript
// tool, and read its result: green only when `checkpoint` is null and both `ecarts` (the door's list) and `pareFeu`
// (the requests that the firewall's permanent rule must refuse; one problem each where it does not apply) are empty.
import { scriptNavigateur } from "./lib/porte-navigateur";

process.stdout.write(`${scriptNavigateur()}\n`);
