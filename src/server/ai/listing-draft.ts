/*
  AI listing drafts (plan §11). Pure module: no Next.js or Supabase imports, so it
  is unit-tested directly. The route handler in app/api/ai/listing-draft does the
  auth, rate limit and logging around it.

  Guardrails:
  - Only the listing's food facts are sent. No address, contact or person data.
  - The model writes prose only. Quantities, times, allergens and storage are shown
    elsewhere on the listing, so the draft must not restate them; allergens are
    appended deterministically from the donor's own selection.
  - Output is validated; anything that reads like a safety certification, contains
    contact details or invents numbers is rejected, and the donor writes it by hand.
*/
import { z } from "zod";

export const listingFactsSchema = z.object({
  title: z.string().trim().min(3).max(120),
  category: z.enum(["prepared-meals", "bakery", "produce", "dairy", "packaged", "beverages"]),
  quantity: z.coerce.number().positive().max(100000),
  unit: z.enum(["kg", "servings", "packs", "liters", "pieces"]),
  storage: z.enum(["room-temp", "chilled", "frozen", "hot-holding"]),
  allergens: z.array(z.string().trim().min(1).max(30)).max(12),
  donorNotes: z.string().trim().max(300).default(""),
});
export type ListingFacts = z.infer<typeof listingFactsSchema>;

export type DraftResult =
  | { ok: true; description: string }
  | { ok: false; reason: "provider_error" | "timeout" | "rate_limited_by_provider" | "invalid_output" | "unsupported_claim" };

const STORAGE_WORDS = { "room-temp": "room temperature", chilled: "chilled", frozen: "frozen", "hot-holding": "hot holding" } as const;

export const SYSTEM_PROMPT = [
  "You write short, factual descriptions for surplus-food donation listings on SharePlate, a food rescue platform in the Philippines.",
  "Write 2 to 3 plain sentences (at most 400 characters) describing what the food is and how it is packed, using ONLY the facts given.",
  "Do not state quantities, numbers, times, dates, prices, addresses, phone numbers or allergens: those are shown separately.",
  "Never claim the food is safe, fresh-guaranteed, inspected, certified, organic, halal, kosher or allergen-free.",
  "Do not invent ingredients or details that are not in the facts.",
  'Reply with JSON only, exactly: {"description": "..."}',
].join(" ");

export function buildUserMessage(f: ListingFacts): string {
  return JSON.stringify({
    title: f.title,
    category: f.category,
    storage: STORAGE_WORDS[f.storage],
    donor_notes: f.donorNotes || undefined,
  });
}

const UNSUPPORTED = /\b(safe(ly)?( to eat)?|food[- ]?safe|guarantee[ds]?|inspected|certified|approved by|fda|organic|halal|kosher|allergen[- ]?free|no allergens|gluten[- ]?free|sterile|hygienic)\b/i;
const CONTACT = /(https?:\/\/|www\.|@[a-z0-9-]+\.[a-z]|\+?\d[\d\s-]{6,}\d)/i;

const outputSchema = z.object({ description: z.string().trim().min(15).max(450) });

/** Validate the model's text and turn it into the final description. */
export function parseDraft(text: string, facts: ListingFacts): DraftResult {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return { ok: false, reason: "invalid_output" };
  let json: unknown;
  try { json = JSON.parse(match[0]); } catch { return { ok: false, reason: "invalid_output" }; }
  const parsed = outputSchema.safeParse(json);
  if (!parsed.success) return { ok: false, reason: "invalid_output" };

  const d = parsed.data.description.replace(/\s+/g, " ");
  if (UNSUPPORTED.test(d) || CONTACT.test(d)) return { ok: false, reason: "unsupported_claim" };
  if (/\d/.test(d)) return { ok: false, reason: "unsupported_claim" }; // numbers come from the form, not the model

  const allergenLine = facts.allergens.length ? ` Contains: ${facts.allergens.join(", ")}.` : "";
  return { ok: true, description: d + allergenLine };
}

export interface ProviderOptions {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Calls the Google Gemini API from the server. The key never reaches the browser. */
export async function generateListingDraft(facts: ListingFacts, opts: ProviderOptions): Promise<DraftResult> {
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000);
  try {
    const model = encodeURIComponent(opts.model);
    const res = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": opts.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: buildUserMessage(facts) }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 300,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              description: { type: "STRING" },
            },
            required: ["description"],
          },
        },
      }),
    });

    if (res.status === 429) return { ok: false, reason: "rate_limited_by_provider" };
    if (!res.ok) return { ok: false, reason: "provider_error" };

    const body = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = (body.candidates ?? [])
      .flatMap((candidate) => candidate.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("");

    return parseDraft(text, facts);
  } catch (e) {
    return { ok: false, reason: (e as Error)?.name === "AbortError" ? "timeout" : "provider_error" };
  } finally {
    clearTimeout(timer);
  }
}
