/*
  File-type detection from the first bytes of a file ("magic numbers").
  A filename or the browser's MIME type can be anything; these bytes are what
  the file actually is (plan §10: don't trust a filename or MIME type alone).
*/
export type DetectedType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

/** How many leading bytes detection needs. */
export const SIGNATURE_BYTES = 16;

const startsWith = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);

export function detectFileType(bytes: Uint8Array): DetectedType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // "RIFF" <4-byte size> "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  // "%PDF-"
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

export const PHOTO_TYPES: DetectedType[] = ["image/jpeg", "image/png", "image/webp"];
export const DOCUMENT_TYPES: DetectedType[] = ["application/pdf", "image/jpeg", "image/png"];

/** Browser helper: read a File's first bytes and check them against allowed types. */
export async function checkFile(file: Blob, allowed: DetectedType[], maxBytes: number): Promise<{ ok: true; type: DetectedType } | { ok: false; reason: string }> {
  if (file.size > maxBytes) return { ok: false, reason: `is larger than ${Math.round(maxBytes / 1024 / 1024)} MB` };
  if (file.size === 0) return { ok: false, reason: "is empty" };
  const head = new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer());
  const type = detectFileType(head);
  if (!type || !allowed.includes(type)) return { ok: false, reason: "isn't a supported file type" };
  return { ok: true, type };
}
