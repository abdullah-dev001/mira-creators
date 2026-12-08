import { describe, expect, it } from "vitest";
import { drivePreviewUrl, isDriveUrl, sanitizeFileName, sniffMime } from "./files";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

describe("sniffMime", () => {
  it("reads the real type from the first bytes", () => {
    expect(sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffMime(bytes(...ascii("%PDF-1.7")))).toBe("application/pdf");
    expect(sniffMime(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")))).toBe("image/webp");
  });
  it("refuses videos and anything else, whatever the name says", () => {
    expect(sniffMime(bytes(0, 0, 0, 0x18, ...ascii("ftypmp42")))).toBeNull();
    expect(sniffMime(bytes(...ascii("<svg")))).toBeNull();
    expect(sniffMime(bytes(...ascii("<html>")))).toBeNull();
  });
});

describe("sanitizeFileName", () => {
  it("keeps only safe characters", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\x\\Reel <v2>.png")).toBe("Reel v2.png");
    expect(sanitizeFileName("Café déjà.jpg")).toBe("Cafe deja.jpg");
    expect(sanitizeFileName("...")).toBe("file");
    expect(sanitizeFileName("a".repeat(300) + ".pdf")).toHaveLength(120);
  });
});

describe("Drive links", () => {
  it("accepts only https Drive / Docs links", () => {
    expect(isDriveUrl("https://drive.google.com/file/d/abc_123/view?usp=sharing")).toBe(true);
    expect(isDriveUrl("https://docs.google.com/document/d/abc/edit")).toBe(true);
    expect(isDriveUrl("http://drive.google.com/file/d/abc/view")).toBe(false);
    expect(isDriveUrl("https://drive.google.com.evil.io/file/d/abc")).toBe(false);
    expect(isDriveUrl("https://evil.io/?u=https://drive.google.com/")).toBe(false);
    expect(isDriveUrl("https://www.youtube.com/watch?v=x")).toBe(false);
    expect(isDriveUrl('https://drive.google.com/x"><script>')).toBe(false);
    expect(isDriveUrl("javascript:alert(1)//drive.google.com")).toBe(false);
  });
  it("builds the preview embed", () => {
    expect(drivePreviewUrl("https://drive.google.com/file/d/abc_123/view?usp=sharing")).toBe(
      "https://drive.google.com/file/d/abc_123/preview",
    );
    expect(drivePreviewUrl("https://drive.google.com/open?id=xyz")).toBe(
      "https://drive.google.com/file/d/xyz/preview",
    );
    expect(drivePreviewUrl("https://docs.google.com/document/d/abc/edit")).toBeNull();
  });
});
