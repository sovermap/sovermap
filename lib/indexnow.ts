// The site's IndexNow key (https://www.indexnow.org; brief of chantier 3, H.5). It is public by design: the search
// engines read it in /<key>.txt (public/), to check that the changed addresses they receive come from the site itself.
// The file answers 404 behind a closed door (lib/porte.ts), like any other address. Pure, with no import.

export const CLE_INDEXNOW = "mr3p3wlqwea454p89iybbdx8wdsb0ufc";

/** The address of the key file, from the site's root. */
export const CHEMIN_CLE_INDEXNOW = `/${CLE_INDEXNOW}.txt`;
