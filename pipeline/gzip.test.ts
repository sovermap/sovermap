// The ceiling of a downloaded gzip file (pipeline/gzip.ts): made-up data only.
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { gunzipBorne } from "./gzip";

describe("the ceiling of a downloaded gzip file", () => {
  it("opens a file that stays under it, and refuses one that opens beyond it", () => {
    const petit = gzipSync(Buffer.from("de la donnée ordinaire"));
    expect(gunzipBorne(petit).toString("utf8")).toBe("de la donnée ordinaire");
    // A small file that opens into a large one: ten kilobytes of zeros, a ceiling of a thousand bytes.
    const bombe = gzipSync(Buffer.alloc(10_000));
    expect(bombe.length).toBeLessThan(200);
    expect(() => gunzipBorne(bombe, 1_000)).toThrow(RangeError);
    expect(gunzipBorne(bombe, 10_000)).toHaveLength(10_000);
  });
});
