// The commit of the build, frozen into the server's code (next.config.ts), else read now (tests, tools). Apart from lib/site.ts,
// which the components of the browser read too: with it there, the site's files would change their names, and be loaded
// again by every visitor, at each deployment.
import { servedVersion } from "./site";

export const VERSION: string = process.env.SOVERMAP_VERSION ?? servedVersion();
