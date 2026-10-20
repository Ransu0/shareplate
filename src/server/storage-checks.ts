import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DOCUMENT_TYPES, PHOTO_TYPES, SIGNATURE_BYTES, detectFileType, type DetectedType } from "@/lib/file-signature";
import type { Database } from "@/types/database";

/*
  Uploads go straight from the browser to Storage, so the server checks them
  afterwards: it reads each file's first bytes back and confirms the content is
  really an allowed type. Files that fail are removed before anything links to them.
  Bucket-level size and MIME limits (migration 0002) still apply as a first line.
*/
const RULES: Record<"donation-images" | "verification-documents", { allowed: DetectedType[]; maxBytes: number }> = {
  "donation-images": { allowed: PHOTO_TYPES, maxBytes: 5 * 1024 * 1024 },
  "verification-documents": { allowed: DOCUMENT_TYPES, maxBytes: 10 * 1024 * 1024 },
};

/** Total size from "Content-Range: bytes 0-15/12345", or Content-Length on a full response. */
function totalSize(res: Response): number | null {
  const range = res.headers.get("content-range");
  const m = range?.match(/\/(\d+)$/);
  if (m) return Number(m[1]);
  const len = res.headers.get("content-length");
  return res.status === 200 && len ? Number(len) : null;
}

export async function verifyUploadedFiles(
  supabase: SupabaseClient<Database>,
  bucket: keyof typeof RULES,
  paths: string[]
): Promise<{ good: string[]; rejected: string[] }> {
  const rule = RULES[bucket];
  const good: string[] = [];
  const rejected: string[] = [];

  for (const path of paths) {
    let url: string | undefined;
    if (bucket === "donation-images") {
      url = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    } else {
      url = (await supabase.storage.from(bucket).createSignedUrl(path, 60)).data?.signedUrl;
    }
    if (!url) { rejected.push(path); continue; }

    try {
      const res = await fetch(url, { headers: { Range: `bytes=0-${SIGNATURE_BYTES - 1}` }, cache: "no-store" });
      if (!res.ok) { rejected.push(path); continue; }
      const size = totalSize(res);
      const head = new Uint8Array(await res.arrayBuffer()).slice(0, SIGNATURE_BYTES);
      const type = detectFileType(head);
      if (!type || !rule.allowed.includes(type) || (size !== null && size > rule.maxBytes)) rejected.push(path);
      else good.push(path);
    } catch {
      rejected.push(path);
    }
  }

  if (rejected.length) {
    // Best effort: storage policies only let the uploader (or the listing's donor) delete.
    const { error } = await supabase.storage.from(bucket).remove(rejected);
    if (error) console.error("[uploads] could not remove rejected files", error.message);
  }
  return { good, rejected };
}
