// A gzip file the collection downloaded is opened with a ceiling on what it may become: a source that is taken over, or
// a corrupted file, cannot fill the memory of the runner (a bomb of a few megabytes opens into gigabytes). The ceiling is
// the largest text a JavaScript string can hold, so a larger file could not be read anyway.
import { gunzipSync } from "node:zlib";

export const TAILLE_MAX_DECOMPRESSE = 450 * 1024 * 1024;

/** The content of a gzip file, refused (a RangeError) when it opens beyond the ceiling. */
export const gunzipBorne = (corps: Buffer, maximum: number = TAILLE_MAX_DECOMPRESSE): Buffer =>
  gunzipSync(corps, { maxOutputLength: maximum });
