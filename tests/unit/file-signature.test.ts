import { describe, expect, it } from "vitest";
import { DOCUMENT_TYPES, PHOTO_TYPES, checkFile, detectFileType } from "@/lib/file-signature";

const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)].slice(0, 16));
const ascii = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe("detectFileType", () => {
  it("recognises JPEG, PNG, WebP and PDF by content", () => {
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(detectFileType(ascii("RIFF\x10\x00\x00\x00WEBPVP8 "))).toBe("image/webp");
    expect(detectFileType(ascii("%PDF-1.7\n%....."))).toBe("application/pdf");
  });

  it("rejects look-alikes and other formats", () => {
    expect(detectFileType(ascii("RIFF\x10\x00\x00\x00WAVEfmt "))).toBeNull(); // audio, not WebP
    expect(detectFileType(ascii("<html><script>"))).toBeNull();
    expect(detectFileType(ascii("GIF89a"))).toBeNull();
    expect(detectFileType(bytes(0x4d, 0x5a))).toBeNull(); // Windows executable
    expect(detectFileType(new Uint8Array())).toBeNull();
  });
});

describe("checkFile", () => {
  const png = new Blob([bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)]);
  it("accepts an allowed type within the size limit", async () => {
    await expect(checkFile(png, PHOTO_TYPES, 5_000_000)).resolves.toEqual({ ok: true, type: "image/png" });
  });
  it("rejects a renamed file whatever its MIME type claims", async () => {
    const fake = new Blob([ascii("<svg onload=alert(1)>")], { type: "image/png" });
    await expect(checkFile(fake, PHOTO_TYPES, 5_000_000)).resolves.toMatchObject({ ok: false });
  });
  it("rejects a PDF where only photos are allowed, and accepts it for documents", async () => {
    const pdf = new Blob([ascii("%PDF-1.4 hello world")]);
    await expect(checkFile(pdf, PHOTO_TYPES, 5_000_000)).resolves.toMatchObject({ ok: false });
    await expect(checkFile(pdf, DOCUMENT_TYPES, 5_000_000)).resolves.toMatchObject({ ok: true });
  });
  it("rejects files over the limit and empty files", async () => {
    await expect(checkFile(png, PHOTO_TYPES, 4)).resolves.toMatchObject({ ok: false });
    await expect(checkFile(new Blob([]), PHOTO_TYPES, 10)).resolves.toMatchObject({ ok: false });
  });
});
