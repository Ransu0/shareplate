import { describe, expect, it, vi } from "vitest";
import { buildUserMessage, generateListingDraft, parseDraft, type ListingFacts } from "@/server/ai/listing-draft";

const facts: ListingFacts = {
  title: "Pandesal & Cheese Rolls",
  category: "bakery",
  quantity: 20,
  unit: "packs",
  storage: "room-temp",
  allergens: ["wheat", "milk"],
  donorNotes: "",
};

const good = "Pandesal and cheese rolls are packed in paper bags and ready for collection.";

const geminiReply = (text: string, status = 200) =>
  vi.fn(async () =>
    new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text }] } }],
      }),
      { status },
    ),
  );

describe("buildUserMessage", () => {
  it("sends only food facts, never quantities or contact details", () => {
    const msg = JSON.parse(buildUserMessage(facts));
    expect(Object.keys(msg).sort()).toEqual(["category", "storage", "title"]);
  });
});

describe("parseDraft", () => {
  it("accepts a normal description and appends donor allergens", () => {
    expect(parseDraft(JSON.stringify({ description: good }), facts)).toEqual({
      ok: true,
      description: `${good} Contains: wheat, milk.`,
    });
  });

  it("accepts a concise but useful description", () => {
    const d = "Sealed bread packs are ready for pickup.";
    expect(parseDraft(JSON.stringify({ description: d }), { ...facts, allergens: [] })).toEqual({
      ok: true,
      description: d,
    });
  });

  it("finds JSON even when surrounding text is present", () => {
    expect(parseDraft(`Here you go:\n{"description": "${good}"}`, facts).ok).toBe(true);
  });

  it("rejects malformed or unusably short output", () => {
    expect(parseDraft("not json", facts)).toEqual({ ok: false, reason: "invalid_output" });
    expect(parseDraft('{"description": "Bread."}', facts)).toEqual({ ok: false, reason: "invalid_output" });
    expect(parseDraft('{"text": "wrong key"}', facts)).toEqual({ ok: false, reason: "invalid_output" });
  });

  it.each([
    "Freshly baked pandesal that is safe to eat and ready for your kitchen today.",
    "Certified halal bread rolls packed in paper bags, ready for collection.",
    "Allergen-free bread rolls, packed in paper bags and ready for collection.",
    "Pandesal rolls packed in paper bags. Call 0917 123 4567 to arrange pickup.",
    "Pandesal rolls packed in paper bags. See www.example.com for details.",
    "There are 25 packs of pandesal rolls packed in paper bags for collection.",
  ])("rejects unsupported claims, contact details and invented numbers: %s", (d) => {
    expect(parseDraft(JSON.stringify({ description: d }), facts)).toEqual({
      ok: false,
      reason: "unsupported_claim",
    });
  });
});

describe("generateListingDraft", () => {
  const opts = { apiKey: "test-key", model: "gemini-test-model" };

  it("calls Gemini server-side with the API key in a header", async () => {
    const fetchImpl = geminiReply(JSON.stringify({ description: good }));
    const res = await generateListingDraft(facts, { ...opts, fetchImpl });
    expect(res.ok).toBe(true);

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent",
    );
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");

    const body = JSON.parse(init.body as string);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema.required).toEqual(["description"]);
  });

  it("maps provider rate limits and errors", async () => {
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: geminiReply("", 429) }))
      .toEqual({ ok: false, reason: "rate_limited_by_provider" });

    expect(await generateListingDraft(facts, { ...opts, fetchImpl: geminiReply("", 500) }))
      .toEqual({ ok: false, reason: "provider_error" });

    const throwing = vi.fn(async () => { throw new TypeError("network down"); });
    expect(await generateListingDraft(facts, { ...opts, fetchImpl: throwing }))
      .toEqual({ ok: false, reason: "provider_error" });
  });

  it("times out instead of hanging", async () => {
    const hang = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
      );
    }));

    expect(await generateListingDraft(facts, {
      ...opts,
      fetchImpl: hang as unknown as typeof fetch,
      timeoutMs: 20,
    })).toEqual({ ok: false, reason: "timeout" });
  });

  it("rejects unsafe provider content", async () => {
    const unsafe = JSON.stringify({
      description: "Safe, inspected and certified bread rolls are ready for collection.",
    });

    expect(await generateListingDraft(facts, { ...opts, fetchImpl: geminiReply(unsafe) }))
      .toEqual({ ok: false, reason: "unsupported_claim" });
  });
});
