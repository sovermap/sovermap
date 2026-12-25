// What the globe keeps from one page to the next: a view and a small image, checked wherever they come from.
import { resolveObjectURL } from "node:buffer";
import { afterAll, describe, expect, it } from "vitest";
import { IMAGE_MAX, imageValide, longitudeRamenee, urlDeImage, validerReprise } from "../components/globe/reprise";
import { coderFragment, decoderFragment } from "../lib/etat-page";

describe("the image of the previous page becomes a blob: address, never a string that came in", () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const png = (octets: Buffer) => `data:image/png;base64,${octets.toString("base64")}`;
  const jpeg = (octets: Buffer) => `data:image/jpeg;base64,${octets.toString("base64")}`;
  const adresses: string[] = [];
  const garder = (a: string | null) => {
    if (a !== null) adresses.push(a);
    return a;
  };
  afterAll(() => {
    for (const a of adresses) URL.revokeObjectURL(a);
  });

  it("makes a blob: address of the bytes of a PNG and of a JPEG, with the type the bytes show", async () => {
    const a = garder(urlDeImage(png(PNG)));
    expect(a).toMatch(/^blob:/);
    const blob = resolveObjectURL(a as string);
    expect(blob?.type).toBe("image/png");
    expect(Buffer.from((await blob?.arrayBuffer()) ?? new ArrayBuffer(0)).equals(PNG)).toBe(true);
    const b = garder(urlDeImage(jpeg(JPEG)));
    expect(b).toMatch(/^blob:/);
    expect(resolveObjectURL(b as string)?.type).toBe("image/jpeg");
    // Nothing of the text that came in is in the address.
    expect(a).not.toContain("image/");
    expect(a).not.toContain(PNG.toString("base64"));
  });

  it("refuses bytes that are not the image the address says: a JPEG under the name of a PNG, a PNG under that of a JPEG, anything else", () => {
    expect(urlDeImage(png(JPEG))).toBeNull();
    expect(urlDeImage(jpeg(PNG))).toBeNull();
    expect(urlDeImage(png(Buffer.from("<svg onload=alert(1)></svg>")))).toBeNull();
    expect(urlDeImage(jpeg(Buffer.from("<html><script>alert(1)</script>")))).toBeNull();
    expect(urlDeImage(png(Buffer.alloc(0)))).toBeNull();
  });

  it("refuses what is not base64, what is not a data address of those two types, and what is too long", () => {
    expect(urlDeImage("data:image/png;base64,@@@@")).toBeNull();
    expect(urlDeImage("data:image/png;base64,iVBOR")).toBeNull();
    expect(urlDeImage("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBeNull();
    expect(urlDeImage("https://exemple.test/x.png")).toBeNull();
    expect(urlDeImage("javascript:alert(1)")).toBeNull();
    expect(urlDeImage("")).toBeNull();
    expect(urlDeImage(`data:image/png;base64,${"A".repeat(IMAGE_MAX)}`)).toBeNull();
  });
});

describe("what the globe takes back from the previous page (checked, wherever it comes from)", () => {
  const PNG =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==";
  const vue = { lat: 34, lon: -51.3, zoom: 1.8 };

  it("takes a real view, and its image from the history only", () => {
    expect(validerReprise({ ...vue, image: PNG }, "histoire", 2.4)).toEqual({ ...vue, image: PNG });
    expect(
      validerReprise({ ...vue, image: "data:image/jpeg;base64,/9j/4AAQSkZJRg==" }, "histoire", 2.4)?.image,
    ).toContain("image/jpeg");
  });

  it("never takes an image from a fragment: the view is kept, the image is not", () => {
    const reprise = validerReprise({ ...vue, image: PNG }, "fragment", 2.4);
    expect(reprise).toEqual({ ...vue, image: null });
    // And a fragment that carries an image is too long to be read at all.
    const fragment = coderFragment({ globe: { ...vue, image: `data:image/png;base64,${"A".repeat(3000)}` } });
    expect(decoderFragment(fragment)).toBeNull();
  });

  it("refuses an image that is not a PNG or a JPEG in base64: an SVG, a page, a script, another kind", () => {
    expect(imageValide("data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+")).toBeNull();
    expect(imageValide("data:image/svg+xml;utf8,<svg onload=alert(1)>")).toBeNull();
    expect(imageValide("data:text/html;base64,PHNjcmlwdD4=")).toBeNull();
    expect(imageValide("data:image/webp;base64,UklGRg==")).toBeNull();
    expect(imageValide('data:image/png;base64,AAAA"><script>alert(1)</script>')).toBeNull();
    expect(imageValide("https://exemple.example/image.png")).toBeNull();
    expect(imageValide("javascript:alert(1)")).toBeNull();
    expect(imageValide(42)).toBeNull();
    expect(validerReprise({ ...vue, image: "data:image/svg+xml;base64,PHN2Zz4=" }, "histoire", 2.4)).toEqual({
      ...vue,
      image: null,
    });
  });

  it("refuses an image that is too large", () => {
    expect(imageValide(`data:image/png;base64,${"A".repeat(IMAGE_MAX)}`)).toBeNull();
    expect(imageValide(`data:image/png;base64,${"A".repeat(1000)}`)).not.toBeNull();
  });

  it("ignores a view that is not one: latitude, longitude and zoom out of their bounds, or not numbers", () => {
    expect(validerReprise({ ...vue, lat: 91 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lat: -90.5 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lon: 181 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lon: -1e9 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: 0.5 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: 2.5 }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: 1e6 }, "fragment", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lat: "12" }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, lon: Number.NaN }, "histoire", 2.4)).toBeNull();
    expect(validerReprise({ ...vue, zoom: Number.POSITIVE_INFINITY }, "histoire", 2.4)).toBeNull();
    expect(validerReprise(null, "histoire", 2.4)).toBeNull();
    expect(validerReprise([1, 2, 3], "histoire", 2.4)).toBeNull();
    expect(validerReprise("globe", "fragment", 2.4)).toBeNull();
  });

  it("a longitude that went round the globe is brought back into the bounds the check holds", () => {
    expect(longitudeRamenee(190)).toBeCloseTo(-170, 9);
    expect(longitudeRamenee(-541)).toBeCloseTo(179, 9);
    expect(longitudeRamenee(12.5)).toBeCloseTo(12.5, 9);
  });
});
