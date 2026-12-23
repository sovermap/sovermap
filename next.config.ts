import type { NextConfig } from "next";
import { redirections } from "./lib/anciennes-adresses";
import { enTetesDeCache } from "./lib/cache";
import { enTetesHorsIndex } from "./lib/hors-index";
import { reecritures } from "./lib/porte";
import { securityHeaders } from "./lib/security/headers";
import { indexingOpen, origineDuSite, revisionDonnees, servedVersion, sitePublic } from "./lib/site";
import { redirectionsInternes, reecrituresDeVues, reecrituresPreparees } from "./lib/vues";

const nextConfig: NextConfig = {
  // The commit of the build, frozen into the code when it is built (lib/site.ts): a page rendered on demand by Vercel
  // has neither GITHUB_SHA nor, for a deployment by the CLI, VERCEL_GIT_COMMIT_SHA.
  // With it, the commit of the data the pages were prepared from ("" outside the deployment's workflow), and the origin
  // of the site, which the components that the browser draws write in their absolute addresses.
  env: {
    SOVERMAP_VERSION: servedVersion(),
    SOVERMAP_REVISION: revisionDonnees(),
    SOVERMAP_ORIGINE: origineDuSite(),
  },
  poweredByHeader: false,
  // No source map is ever served in production (cahier §6).
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  // No image goes through the optimizer (the site draws its images in code and serves its few files as they are).
  // Switched off, so that Vercel's image service never answers before the production door (lib/porte.ts).
  images: { unoptimized: true },
  experimental: {
    // Every build starts cold: a restored build cache once served a stale stylesheet
    // (specs/001-sovermap/pieges-connus.md).
    turbopackFileSystemCacheForBuild: false,
    // Two root layouts, one per language (app/(fr)/, app/(en)/en/): an address no route serves, the closed door's
    // target included (lib/porte.ts), gets app/global-not-found.tsx, a whole document of its own (not-found.md).
    globalNotFound: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          development: process.env.NODE_ENV !== "production",
          indexing: indexingOpen(),
          open: sitePublic(),
        }),
      },
      // The pages that name the publisher, out of the indexes by a header too, once indexing opens (lib/hors-index.ts).
      ...enTetesHorsIndex(indexingOpen()),
      // The pages computed on demand, kept by Vercel's CDN behind an open door (lib/cache.ts; D.4).
      ...enTetesDeCache(),
    ];
  },
  // The pages merged into another, and the internal addresses of the views and of the pages prepared at build, which
  // lead to their public address: a permanent redirect each, behind an open door only (lib/vues.ts).
  async redirects() {
    return [...redirections(), ...redirectionsInternes()];
  },
  // The production door (lib/porte.ts): while SITE_PUBLIC is not exactly « open », only the waiting page answers.
  // Then the views of the record pages that depend on the query, which are not prepared at build, and the addresses that
  // go to a page prepared at build for part of the values of its route (lib/vues.ts).
  async rewrites() {
    return {
      beforeFiles: [...reecritures(), ...reecrituresDeVues(), ...reecrituresPreparees()],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
