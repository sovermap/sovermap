// What the globe keeps for the next page (lib/etat-page.ts): its view, and for the history entry a small image of itself.
// Everything is checked here, wherever it comes from, because the fragment of an address can be written by anyone (a link
// made up by a third party): the view must be a real view, and an image is taken from the history entry only, never from
// the fragment, and only as a PNG or a JPEG of a reasonable size (never an SVG, which may carry script or a page's look).
import type { Origine } from "@/lib/etat-page";
import type { Etat } from "./commun";

export type Reprise = Etat & { image: string | null };

/** The longest data address of an image taken: a 640-pixel PNG of the globe is far below it. */
export const IMAGE_MAX = 400_000;
const PREFIXES = ["data:image/png;base64,", "data:image/jpeg;base64,"] as const;
/** The first bytes of a PNG and of a JPEG. */
const MAGIQUES: Record<string, readonly number[]> = {
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/jpeg": [0xff, 0xd8, 0xff],
};

/** An image given back by the history, or null: a PNG or a JPEG data address, in base64, not too large. */
export function imageValide(v: unknown): string | null {
  if (typeof v !== "string" || v.length > IMAGE_MAX) return null;
  const prefixe = PREFIXES.find((p) => v.startsWith(p));
  if (prefixe === undefined) return null;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(v.slice(prefixe.length)) ? v : null;
}

/**
 * The image of the previous page as an address the page can show without trusting any string: the base64 of a PNG or a JPEG
 * decoded, its first bytes checked (the magic numbers of the two formats), and a `blob:` address made of those bytes and
 * of the type the checks found, never the text that came in. Null for anything else. The address is the caller's to free
 * (`URL.revokeObjectURL`).
 */
export function urlDeImage(valide: string): string | null {
  if (valide.length > IMAGE_MAX) return null;
  const prefixe = PREFIXES.find((p) => valide.startsWith(p));
  if (prefixe === undefined) return null;
  let binaire: string;
  try {
    binaire = atob(valide.slice(prefixe.length));
  } catch {
    return null;
  }
  const octets = Uint8Array.from(binaire, (c) => c.charCodeAt(0));
  const type = [...Object.entries(MAGIQUES)].find(([, magiques]) => magiques.every((m, i) => octets[i] === m))?.[0];
  // The type the bytes show must be the one the prefix said: a JPEG under a PNG's name is nothing.
  if (type === undefined || prefixe !== `data:${type};base64,`) return null;
  return URL.createObjectURL(new Blob([octets], { type }));
}

/**
 * The view to come back to, or null (the globe then starts from its resting view): a latitude within ±90, a longitude within
 * ±180 and a zoom within the real range of this globe, all numbers. The image comes from the history only.
 */
export function validerReprise(v: unknown, origine: Origine, zoomMax: number): Reprise | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const { lat, lon, zoom } = o;
  if (typeof lat !== "number" || typeof lon !== "number" || typeof zoom !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(zoom)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || zoom < 1 - 1e-9 || zoom > zoomMax + 1e-6) return null;
  return { lat, lon, zoom, image: origine === "histoire" ? imageValide(o["image"]) : null };
}

/** A longitude brought back into ±180 (the globe's keeps turning past them). */
export const longitudeRamenee = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) - 180;
